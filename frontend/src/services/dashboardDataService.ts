import {
  AIDecision,
  AgentStatus,
  Candle,
  PaperOrder,
  PaperPortfolioSummary,
  PaperPosition,
  Quote,
  RiskStatus,
  TechnicalSummary,
  WorkstationDashboardSummary,
  WorkstationNotification,
  WorkstationSystemHealth,
} from '../types';
import { api, ApiError, AuthExpiredError } from './api';
import { AuthSessionState } from './authSession';
import {
  SAMPLE_10_AGENTS,
  SAMPLE_AI_DECISION,
  SAMPLE_PAPER_ORDERS,
  SAMPLE_PAPER_PORTFOLIO,
  SAMPLE_PAPER_POSITIONS,
  SAMPLE_QUOTE,
  SAMPLE_RISK_STATUS,
  SAMPLE_SYSTEM_HEALTH,
} from './mockData';

export type SyncConnectionState = 'CONNECTED' | 'RECONNECTING' | 'OFFLINE_DEMO' | 'PAUSED' | 'ERROR';

export interface SynchronizedDashboardSnapshot {
  snapshotTimestamp: string;
  timeframe: string;
  dataProvenance: string;
  isSimulated: boolean;
  connectionState: SyncConnectionState;
  reconnectAttempt: number;
  isLoading: boolean;
  lastError: string | null;
  workstationSummary: WorkstationDashboardSummary | null;
  systemHealth: WorkstationSystemHealth;
  quote: Quote;
  candles: Candle[];
  technical: TechnicalSummary | null;
  paperPortfolio: PaperPortfolioSummary;
  paperPositions: PaperPosition[];
  paperOrders: PaperOrder[];
  agents: AgentStatus[];
  decisions: AIDecision[];
  riskStatus: RiskStatus;
  notifications: WorkstationNotification[];
}

type SnapshotListener = (snapshot: SynchronizedDashboardSnapshot) => void;
type AuthExpiredListener = (reason: string) => void;

const POLL_INTERVAL_MS = 10000;
const BASE_BACKOFF_MS = 5000;
const MAX_BACKOFF_MS = 30000;
const SYNC_CHANNEL_NAME = 'nextrade_dashboard_sync_v1';

const buildOfflineSampleSnapshot = (
  timeframe: string,
  connectionState: SyncConnectionState,
  reconnectAttempt = 0,
  lastError: string | null = null
): SynchronizedDashboardSnapshot => {
  const nowIso = new Date().toISOString();
  const wave = Math.sin(Date.now() / 18000) * 14.0;
  const spotPrice = Number((24150 + wave).toFixed(2));
  const changePoints = Number((42.5 + wave).toFixed(2));
  const changePct = Number(((changePoints / 24107.5) * 100).toFixed(2));

  const nowSec = Math.floor(Date.now() / 1000);
  const tfSec = timeframe === '1m' ? 60 : timeframe === '5m' ? 300 : timeframe === '1h' ? 3600 : 900;
  const candles: Candle[] = Array.from({ length: 40 }, (_, i) => {
    const ts = new Date((nowSec - (39 - i) * tfSec) * 1000).toISOString();
    const o = Number((24115 + Math.sin((i + nowSec / 10) / 4) * 12).toFixed(2));
    const c = Number((o + Math.cos(i * 0.7) * 7).toFixed(2));
    return {
      timestamp: ts,
      open: o,
      high: Number((Math.max(o, c) + 5.5).toFixed(2)),
      low: Number((Math.min(o, c) - 5.0).toFixed(2)),
      close: i === 39 ? spotPrice : c,
      volume: 12000 + i * 160,
    };
  });

  return {
    snapshotTimestamp: nowIso,
    timeframe,
    dataProvenance: 'ILLUSTRATIVE_SAMPLE_DATA',
    isSimulated: true,
    connectionState,
    reconnectAttempt,
    isLoading: false,
    lastError,
    workstationSummary: {
      spot_price: spotPrice,
      spot_change: changePoints,
      spot_pct_change: changePct,
      market_session_status: 'SIMULATION',
      upstox_auth_state: 'NOT AUTHENTICATED',
      provider_status: 'SIMULATED_EDUCATIONAL',
      connection_state: connectionState,
      data_source: 'ILLUSTRATIVE_SAMPLE_DATA',
      data_freshness_status: 'SIMULATED',
      last_updated_timestamp: nowIso,
    } as WorkstationDashboardSummary,
    systemHealth: {
      ...SAMPLE_SYSTEM_HEALTH,
      timestamp: nowIso,
    },
    quote: {
      ...SAMPLE_QUOTE,
      current_price: spotPrice,
      change_points: changePoints,
      change_pct: changePct,
    },
    candles,
    technical: {
      symbol: 'NIFTY',
      timeframe,
      rsi_14: Number((56.2 + Math.sin(Date.now() / 22000) * 2.5).toFixed(2)),
      macd_signal: 'NEUTRAL_BULLISH',
      ema_20: Number((spotPrice - 14).toFixed(2)),
      ema_50: Number((spotPrice - 36).toFixed(2)),
      trend: 'RANGE_TO_BULLISH',
    } as unknown as TechnicalSummary,
    paperPortfolio: {
      ...SAMPLE_PAPER_PORTFOLIO,
    },
    paperPositions: SAMPLE_PAPER_POSITIONS,
    paperOrders: SAMPLE_PAPER_ORDERS,
    agents: SAMPLE_10_AGENTS,
    decisions: [SAMPLE_AI_DECISION],
    riskStatus: SAMPLE_RISK_STATUS as unknown as RiskStatus,
    notifications: [
      {
        id: 'sim_offline_notif',
        title: 'Read-Only Educational Simulation',
        message: 'Displaying ILLUSTRATIVE_SAMPLE_DATA. No live broker or market feed connected.',
        severity: 'INFO',
        is_read: false,
        timestamp: nowIso,
      } as unknown as WorkstationNotification,
    ],
  };
};

class DashboardDataService {
  private listeners = new Set<SnapshotListener>();
  private authExpiredListeners = new Set<AuthExpiredListener>();
  private snapshot: SynchronizedDashboardSnapshot = buildOfflineSampleSnapshot('15m', 'OFFLINE_DEMO');
  private inFlightPromise: Promise<void> | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private activeSession: AuthSessionState | null = null;
  private timeframe = '15m';
  private running = false;
  private reconnectAttempt = 0;
  private rateLimitedUntil = 0;
  private channel: BroadcastChannel | null = null;
  private visibilityBound = false;
  private readonly tabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          const msg = event.data;
          if (msg?.type === 'SNAPSHOT_SYNC' && msg.payload) {
            this.snapshot = msg.payload;
            this.emit();
          } else if (msg?.type === 'SESSION_LOGOUT') {
            if (msg.senderTabId && msg.senderTabId === this.tabId) return;
            this.stop();
            this.authExpiredListeners.forEach((cb) => cb('Signed out from another tab.'));
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  public getSnapshot(): SynchronizedDashboardSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onAuthExpired(listener: AuthExpiredListener): () => void {
    this.authExpiredListeners.add(listener);
    return () => {
      this.authExpiredListeners.delete(listener);
    };
  }

  public broadcastLogout(): void {
    try {
      this.channel?.postMessage({ type: 'SESSION_LOGOUT', senderTabId: this.tabId });
    } catch {
      // Ignore broadcast errors
    }
  }

  public start(session: AuthSessionState, timeframe = '15m'): void {
    this.activeSession = session;
    this.timeframe = timeframe;
    this.running = true;
    this.reconnectAttempt = 0;
    this.bindVisibilityListener();
    this.refreshNow();
  }

  public setTimeframe(timeframe: string): void {
    if (this.timeframe === timeframe) return;
    this.timeframe = timeframe;
    if (this.running) {
      this.refreshNow();
    }
  }

  public stop(): void {
    this.running = false;
    this.activeSession = null;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    this.unbindVisibilityListener();
  }

  public async refreshNow(): Promise<void> {
    if (!this.running || !this.activeSession) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      this.updateMeta({ connectionState: 'PAUSED' });
      return;
    }

    // Prevent overlapping duplicate requests
    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    this.updateMeta({ isLoading: true });
    this.inFlightPromise = this.executeFetch()
      .finally(() => {
        this.inFlightPromise = null;
        this.scheduleNextPoll();
      });

    return this.inFlightPromise;
  }

  private async executeFetch(): Promise<void> {
    if (!this.activeSession) return;

    if (this.activeSession.mode === 'read_only_demo') {
      this.reconnectAttempt = 0;
      this.snapshot = buildOfflineSampleSnapshot(this.timeframe, 'OFFLINE_DEMO', 0, null);
      this.emit();
      this.broadcastSnapshot();
      return;
    }

    try {
      const data = await api.getDashboardSnapshot(this.timeframe);
      this.reconnectAttempt = 0;
      this.snapshot = {
        snapshotTimestamp: data.snapshot_timestamp || new Date().toISOString(),
        timeframe: data.timeframe || this.timeframe,
        dataProvenance: data.data_provenance || 'ILLUSTRATIVE_SAMPLE_DATA',
        isSimulated: Boolean(data.is_simulated ?? true),
        connectionState: 'CONNECTED',
        reconnectAttempt: 0,
        isLoading: false,
        lastError: null,
        workstationSummary: data.workstation_summary || null,
        systemHealth: data.system_health || SAMPLE_SYSTEM_HEALTH,
        quote: data.quote || SAMPLE_QUOTE,
        candles: Array.isArray(data.candles) ? data.candles : [],
        technical: data.technical || null,
        paperPortfolio: data.paper_portfolio || SAMPLE_PAPER_PORTFOLIO,
        paperPositions: Array.isArray(data.paper_positions) ? data.paper_positions : SAMPLE_PAPER_POSITIONS,
        paperOrders: Array.isArray(data.paper_orders) ? data.paper_orders : SAMPLE_PAPER_ORDERS,
        agents: Array.isArray(data.agents) ? data.agents : SAMPLE_10_AGENTS,
        decisions: Array.isArray(data.decisions) ? data.decisions : [SAMPLE_AI_DECISION],
        riskStatus: data.risk_status || (SAMPLE_RISK_STATUS as unknown as RiskStatus),
        notifications: Array.isArray(data.notifications) ? data.notifications : [],
      };
      this.emit();
      this.broadcastSnapshot();
    } catch (err: any) {
      if (err instanceof AuthExpiredError) {
        this.stop();
        this.authExpiredListeners.forEach((cb) => cb(err.message || 'Your session expired or was revoked. Please sign in again.'));
        return;
      }

      this.reconnectAttempt += 1;
      const errMsg = err?.message || 'Network connection lost. Reconnecting...';
      if (err instanceof ApiError && err.status === 429) {
        this.rateLimitedUntil = Date.now() + 30000;
      }

      // Deduplicate identical consecutive error emissions to avoid UI notification flicker
      const isSameError = this.snapshot.lastError === errMsg && this.snapshot.connectionState === 'RECONNECTING';
      this.snapshot = {
        ...this.snapshot,
        connectionState: 'RECONNECTING',
        reconnectAttempt: this.reconnectAttempt,
        isLoading: false,
        lastError: errMsg,
      };
      if (!isSameError || this.reconnectAttempt === 1) {
        this.emit();
      } else {
        this.emit();
      }
    }
  }

  private scheduleNextPoll(): void {
    if (!this.running) return;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }

    const now = Date.now();
    if (this.rateLimitedUntil > now) {
      this.pollTimer = setTimeout(() => {
        this.refreshNow();
      }, this.rateLimitedUntil - now);
      return;
    }

    const delay =
      this.reconnectAttempt > 0
        ? Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, this.reconnectAttempt - 1))
        : POLL_INTERVAL_MS;

    this.pollTimer = setTimeout(() => {
      this.refreshNow();
    }, delay);
  }

  private handleVisibilityChange = (): void => {
    if (!this.running) return;
    if (document.visibilityState === 'hidden') {
      if (this.pollTimer) {
        clearTimeout(this.pollTimer);
        this.pollTimer = null;
      }
      this.updateMeta({ connectionState: 'PAUSED' });
    } else {
      this.refreshNow();
    }
  };

  private bindVisibilityListener(): void {
    if (typeof document !== 'undefined' && !this.visibilityBound) {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = true;
    }
  }

  private unbindVisibilityListener(): void {
    if (typeof document !== 'undefined' && this.visibilityBound) {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = false;
    }
  }

  private updateMeta(patch: Partial<SynchronizedDashboardSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.emit();
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener(this.snapshot));
  }

  private broadcastSnapshot(): void {
    try {
      this.channel?.postMessage({ type: 'SNAPSHOT_SYNC', payload: this.snapshot });
    } catch {
      // Ignore broadcast errors
    }
  }
}

export const dashboardDataService = new DashboardDataService();
