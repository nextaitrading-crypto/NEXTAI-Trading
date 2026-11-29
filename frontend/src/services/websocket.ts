/**
 * Institutional Market Data WebSocket Service for NEXTRADE AI.
 * Handles automatic reconnect with exponential backoff, ping/pong heartbeats,
 * deduplication, and connection state management.
 */

import { getAuthToken } from './api';

export type StreamStatus =
  | 'CONNECTING'
  | 'LIVE'
  | 'RECONNECTING'
  | 'DISCONNECTED'
  | 'STALE'
  | 'DEMO'
  | 'NOT CONFIGURED';

export interface MarketTickPayload {
  type: string;
  timestamp: string;
  indices?: any[];
  sample_quotes?: any[];
  breadth?: any;
  market_status?: any;
  provider_health?: any;
  freshness?: {
    status_badge: string;
    status_detail: string;
    is_market_open: boolean;
    market_session: string;
    reconnect_attempts: number;
    total_ticks_received: number;
    rejected_ticks_count: number;
  };
  quality?: any;
  is_demo_data?: boolean;
  feed_badge?: string;
}

type TickListener = (payload: MarketTickPayload) => void;
type StatusListener = (status: StreamStatus, detail?: string) => void;

class MarketWebSocketService {
  private socket: WebSocket | null = null;
  private isExplicitlyClosed = false;
  private reconnectAttempts = 0;
  private reconnectTimer: any = null;
  private heartbeatTimer: any = null;
  private currentStatus: StreamStatus = 'DISCONNECTED';
  private statusDetail = '';
  private baseBackoff = 1000;
  private maxBackoff = 15000;

  private tickListeners: Set<TickListener> = new Set();
  private statusListeners: Set<StatusListener> = new Set();

  private lastSeenTimestamps: Map<string, string> = new Map();

  private getWebSocketUrl(): string {
    const customWs = (import.meta as any).env?.VITE_WS_BASE_URL;
    const token = getAuthToken();
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    if (customWs) {
      const base = customWs.replace(/\/+$/, '');
      return `${base}${base.includes('?') ? '&' : '?'}${query ? query.slice(1) : ''}`;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname || '127.0.0.1';
    // If running in Vite dev server (port 5173), point to backend on 8000
    // In production behind reverse proxy, standard ports 80/443 do not require port in WS URL
    let portPart = '';
    if (window.location.port === '5173') {
      portPart = ':8000';
    } else if (window.location.port && window.location.port !== '80' && window.location.port !== '443') {
      portPart = `:${window.location.port}`;
    }

    return `${protocol}//${host}${portPart}/ws${query}`;
  }

  public connect(): void {
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.isExplicitlyClosed = false;
    this.updateStatus(this.reconnectAttempts > 0 ? 'RECONNECTING' : 'CONNECTING', 'Establishing stream connection...');

    const wsUrl = this.getWebSocketUrl();

    try {
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.updateStatus('CONNECTING', 'Connected to backend gateway, awaiting feed provenance...');
      };

      this.socket.onmessage = (event: MessageEvent) => {
        try {
          const payload: MarketTickPayload = JSON.parse(event.data);

          if (payload.type === 'MARKET_TICK') {
            this.handleMarketTick(payload);
          } else if (payload.type === 'PONG') {
            // Heartbeat ACK received
          }
        } catch (e) {
          console.warn('MarketWS: Error parsing message', e);
        }
      };

      this.socket.onerror = (err) => {
        console.warn('MarketWS: WebSocket encountered error', err);
      };

      this.socket.onclose = () => {
        this.stopHeartbeat();
        this.socket = null;

        if (!this.isExplicitlyClosed) {
          this.updateStatus('DISCONNECTED', 'Stream disconnected. Scheduling reconnection...');
          this.scheduleReconnect();
        } else {
          this.updateStatus('DISCONNECTED', 'Stream closed cleanly.');
        }
      };
    } catch (e) {
      this.updateStatus('DISCONNECTED', 'Failed to initialize WebSocket client.');
      this.scheduleReconnect();
    }
  }

  private handleMarketTick(payload: MarketTickPayload): void {
    // 1. Evaluate Provenance Status
    const badge = payload.feed_badge;
    const isDemo = payload.is_demo_data;
    const freshness = payload.freshness;

    let computedStatus: StreamStatus = 'DISCONNECTED';

    if (isDemo || badge === 'DEMO') {
      computedStatus = 'DEMO';
    } else if (badge === 'LIVE') {
      computedStatus = 'LIVE';
    } else if (badge === 'NOT_CONFIGURED') {
      computedStatus = 'NOT CONFIGURED';
    } else if (badge === 'STALE') {
      computedStatus = 'STALE';
    } else if (badge === 'DISCONNECTED') {
      computedStatus = 'DISCONNECTED';
    } else if (badge === 'CONNECTING') {
      computedStatus = 'CONNECTING';
    } else {
      computedStatus = 'NOT CONFIGURED';
    }

    this.updateStatus(computedStatus, freshness?.status_detail || '');

    // 2. Duplicate timestamp filter for batch ticks
    if (payload.timestamp) {
      if (this.lastSeenTimestamps.get('global_tick') === payload.timestamp) {
        return; // Skip duplicate broadcast
      }
      this.lastSeenTimestamps.set('global_tick', payload.timestamp);
    }

    // 3. Notify subscribers
    for (const listener of this.tickListeners) {
      try {
        listener(payload);
      } catch (e) {
        console.error('MarketWS: Listener callback error', e);
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.isExplicitlyClosed || this.reconnectTimer) return;

    this.reconnectAttempts++;
    const delay = Math.min(this.maxBackoff, this.baseBackoff * Math.pow(1.5, this.reconnectAttempts - 1));
    this.updateStatus('RECONNECTING', `Reconnecting in ${Math.round(delay / 1000)}s (Attempt #${this.reconnectAttempts})...`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        try {
          this.socket.send(JSON.stringify({ action: 'ping' }));
        } catch (_) {}
      }
    }, 20000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private updateStatus(status: StreamStatus, detail: string = ''): void {
    this.currentStatus = status;
    this.statusDetail = detail;
    for (const listener of this.statusListeners) {
      try {
        listener(status, detail);
      } catch (e) {
        console.error('MarketWS: Status listener error', e);
      }
    }
  }

  public subscribeSymbols(symbols: string[]): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(JSON.stringify({ action: 'subscribe', symbols }));
      } catch (_) {}
    }
  }

  public unsubscribeSymbols(symbols: string[]): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(JSON.stringify({ action: 'unsubscribe', symbols }));
      } catch (_) {}
    }
  }

  public addTickListener(listener: TickListener): () => void {
    this.tickListeners.add(listener);
    return () => this.tickListeners.delete(listener);
  }

  public addStatusListener(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    // Immediately deliver current state
    listener(this.currentStatus, this.statusDetail);
    return () => this.statusListeners.delete(listener);
  }

  public getStatus(): { status: StreamStatus; detail: string } {
    return { status: this.currentStatus, detail: this.statusDetail };
  }

  public disconnect(): void {
    this.isExplicitlyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
    if (this.socket) {
      try {
        this.socket.close();
      } catch (_) {}
      this.socket = null;
    }
    this.updateStatus('DISCONNECTED', 'Client disconnected.');
  }
}

export const marketWsService = new MarketWebSocketService();
