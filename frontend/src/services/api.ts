import {
  Quote, IndexData, MarketBreadth, Candle, TechnicalSummary,
  NewsArticle, SocialPost, SocialSentimentSummary, AgentStatus, AgentLog,
  AIDecision, PortfolioSummary, Position, Order, RiskStatus, BacktestResult,
  WatchlistItem, StrategyCandidate, StrategyResearchSummary,
  PaperOrder, PaperPosition, PaperPortfolioSummary, PaperTradeRecord,
  PaperAuditEvent, PaperSchedulerStatus, PaperCycleResult,
  PortfolioRiskStatus, RiskConfig, RiskEvent,
  HistoricalDataCoverage, HistoricalDataValidationResult,
  BacktestRunRequest, BacktestRunSummary, BacktestRunDetail,
  WalkForwardRequest, WalkForwardResult,
  WorkstationDashboardSummary, MultiAgentIntelligencePanel,
  WorkstationSystemHealth, WorkstationNotification
} from '../types';

// Dynamic backend API URL configuration with cloud deployment support
const resolveApiBaseUrl = (): string => {
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  // If running in browser and not on standard local ports, use relative origin
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return `${window.location.origin}/api/v1`;
  }
  return 'http://127.0.0.1:8000/api/v1';
};

const BASE_URL = resolveApiBaseUrl();
const AUTH_TOKEN_KEY = 'nextrade_auth_token';

// In-memory / localStorage token management
export const getAuthToken = (): string | null => {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch (_) {
    return null;
  }
};

export const setAuthToken = (token: string): void => {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch (_) {}
};

export const clearAuthToken = (): void => {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (_) {}
};

// Automatic session handshake for local development
export const initializeAuthSession = async (): Promise<string | null> => {
  let existing = getAuthToken();
  if (existing) return existing;

  try {
    const res = await fetch(`${BASE_URL}/auth/session`);
    if (res.ok) {
      const data = await res.json();
      if (data.token) {
        setAuthToken(data.token);
        return data.token;
      }
    }
  } catch (_) {}
  return null;
};

export class AuthExpiredError extends Error {
  constructor(message = 'Your session expired or was revoked. Please sign in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly retryable: boolean;

  constructor(status: number, message: string, retryable = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryable = retryable;
  }
}

const DEFAULT_API_TIMEOUT_MS = 8000;

async function fetchJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const token = getAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options?.headers as Record<string, string> || {}),
  };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), DEFAULT_API_TIMEOUT_MS) : null;

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: options?.signal || controller?.signal,
    });

    if (!response.ok) {
      let errorDetail = '';
      try {
        const err = await response.json();
        errorDetail = err.detail || err.message || '';
      } catch (_) {}

      if (response.status === 401) {
        throw new AuthExpiredError(errorDetail || 'Your session expired or was revoked. Please sign in again.');
      }
      if (response.status === 403) {
        throw new ApiError(403, errorDetail || 'Access denied. You do not have permission for this action.', false);
      }
      if (response.status === 429) {
        throw new ApiError(429, 'Rate limit reached. Waiting before next refresh.', true);
      }
      if (response.status >= 500) {
        throw new ApiError(
          response.status,
          'Educational backend service is temporarily unavailable. Using cached sample data.',
          true
        );
      }
      throw new ApiError(response.status, errorDetail || `Request failed (HTTP ${response.status}).`, false);
    }

    return response.json();
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new ApiError(408, 'Request timed out while contacting the backend.', true);
    }
    if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
      throw new ApiError(0, 'Unable to reach backend server. Using read-only sample fallback.', true);
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export const api = {
  // Authentication & Session
  getAuthStatus: () => fetchJson<any>('/auth/status'),
  verifyToken: (token: string) => fetchJson<any>('/auth/verify', {
    method: 'POST',
    body: JSON.stringify({ token }),
  }),
  login: (payload: { identifier: string; password: string }) => fetchJson<any>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  register: (payload: { username: string; email: string; password: string }) => fetchJson<any>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getCurrentUser: () => fetchJson<any>('/auth/me'),
  logoutServer: () => fetchJson<any>('/auth/logout', { method: 'POST' }),
  initializeAuthSession,
  getDashboardSnapshot: (timeframe = '15m') =>
    fetchJson<any>(`/dashboard/snapshot?timeframe=${encodeURIComponent(timeframe)}`),

  // Market Data
  getIndices: () => fetchJson<IndexData[]>('/market/indices'),
  getMarketBreadth: () => fetchJson<MarketBreadth>('/market/breadth'),
  getMarketStatus: () => fetchJson<any>('/market/status'),
  getMarketHealth: () => fetchJson<any>('/market/health'),
  getUpstoxAuthStatus: () => fetchJson<any>('/market/auth/upstox/status'),
  switchMarketProvider: (providerId: string) => fetchJson<any>(`/market/provider/switch/${providerId}`, { method: 'POST' }),
  getInstruments: () => fetchJson<any[]>('/market/instruments'),
  getQuote: (symbol: string) => fetchJson<Quote>(`/market/quote/${symbol}`),
  getCandles: (symbol: string, timeframe = '15m', count = 100) =>
    fetchJson<Candle[]>(`/market/candles/${symbol}?timeframe=${timeframe}&count=${count}`),
  getWatchlist: () => fetchJson<WatchlistItem[]>('/market/watchlist'),
  addToWatchlist: (payload: { symbol: string; name?: string; is_favorite?: boolean }) =>
    fetchJson<any>('/market/watchlist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeFromWatchlist: (symbol: string) =>
    fetchJson<any>(`/market/watchlist/${symbol}`, { method: 'DELETE' }),
  toggleWatchlistFavorite: (symbol: string) =>
    fetchJson<any>(`/market/watchlist/${symbol}/favorite`, { method: 'PUT' }),

  // Technical Analysis
  getTechnicalSummary: (symbol: string, timeframe = '15m') =>
    fetchJson<TechnicalSummary>(`/technical/summary/${symbol}?timeframe=${timeframe}`),

  // News & Social Intelligence
  getNewsFeed: (params?: number | {
    limit?: number;
    offset?: number;
    category?: string;
    symbol?: string;
    sentiment?: string;
    event_type?: string;
    is_official_only?: boolean;
    source?: string;
  }) => {
    const q = new URLSearchParams();
    if (typeof params === 'number') {
      q.set('limit', String(params));
    } else if (params) {
      if (params.limit) q.set('limit', String(params.limit));
      if (params.offset) q.set('offset', String(params.offset));
      if (params.category && params.category !== 'ALL') q.set('category', params.category);
      if (params.symbol && params.symbol !== 'ALL') q.set('symbol', params.symbol);
      if (params.sentiment && params.sentiment !== 'ALL') q.set('sentiment', params.sentiment);
      if (params.event_type && params.event_type !== 'ALL') q.set('event_type', params.event_type);
      if (params.is_official_only) q.set('is_official_only', 'true');
      if (params.source && params.source !== 'ALL') q.set('source', params.source);
    }
    return fetchJson<NewsArticle[]>(`/news/feed?${q.toString()}`);
  },
  getMarketEvents: (limit = 20, symbol?: string) => {
    const q = new URLSearchParams();
    q.set('limit', String(limit));
    if (symbol && symbol !== 'ALL') q.set('symbol', symbol);
    return fetchJson<any[]>(`/news/events?${q.toString()}`);
  },
  getNewsSentimentSummary: (symbol: string) => fetchJson<any>(`/news/summary/${symbol}`),
  getNewsHealth: () => fetchJson<any>('/news/health'),
  syncNews: () => fetchJson<any>('/news/sync', { method: 'POST' }),
  getSocialFeed: (limit = 15) => fetchJson<SocialPost[]>(`/sentiment/social/feed?limit=${limit}`),
  getSymbolSentiment: (symbol: string) => fetchJson<SocialSentimentSummary>(`/sentiment/social/${symbol}`),
  analyzeText: (text: string) => fetchJson<any>('/sentiment/analyze-text', {
    method: 'POST',
    body: JSON.stringify({ text }),
  }),

  // AI Multi-Agent Swarm
  getAgentsStatus: () => fetchJson<AgentStatus[]>('/agents/status'),
  getAgentsLogs: () => fetchJson<AgentLog[]>('/agents/logs'),
  triggerMarketScan: () => fetchJson<any>('/agents/scan', { method: 'POST' }),
  toggleAgent: (agentId: string, enable: boolean) =>
    fetchJson<any>(`/agents/toggle/${agentId}?enable=${enable}`, { method: 'POST' }),

  // AI Decision Engine
  generateDecision: (symbol: string, autoExecute = false) =>
    fetchJson<AIDecision>(`/decision/generate/${symbol}?auto_execute=${autoExecute}`),
  getLatestDecisions: () => fetchJson<AIDecision[]>('/decision/latest'),

  // Paper Trading & Portfolio
  getPortfolio: () => fetchJson<PortfolioSummary>('/trading/portfolio'),
  getPositions: () => fetchJson<Position[]>('/trading/positions'),
  getOrders: () => fetchJson<Order[]>('/trading/orders'),
  getJournal: () => fetchJson<any[]>('/trading/journal'),
  placeOrder: (order: {
    symbol: string;
    side: 'BUY' | 'SELL';
    order_type?: string;
    quantity: number;
    price?: number;
    stop_loss?: number;
    take_profit?: number;
    strategy?: string;
  }) => fetchJson<Order>('/trading/order', {
    method: 'POST',
    body: JSON.stringify(order),
  }),
  closePosition: (symbol: string) =>
    fetchJson<any>(`/trading/position/${symbol}/close`, { method: 'POST' }),

  // Risk Management
  getRiskStatus: () => fetchJson<RiskStatus>('/risk/status'),
  getRiskConfig: () => fetchJson<any>('/risk/config'),
  updateRiskConfig: (config: any) => fetchJson<any>('/risk/config', {
    method: 'PUT',
    body: JSON.stringify(config),
  }),
  toggleKillSwitch: (active: boolean, reason: string) =>
    fetchJson<any>('/risk/kill-switch', {
      method: 'POST',
      body: JSON.stringify({ active, reason, confirmation_phrase: 'CONFIRM_STOP' }),
    }),
  getRiskViolations: () => fetchJson<any[]>('/risk/violations'),

  // Backtesting
  runBacktest: (payload: {
    strategy_name: string;
    symbol: string;
    timeframe?: string;
    days_back?: number;
    initial_capital?: number;
    stop_loss_pct?: number;
    target_pct?: number;
  }) => fetchJson<BacktestResult>('/backtesting/run', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getBacktestHistory: () => fetchJson<BacktestResult[]>('/backtesting/history'),

  // Providers & Gate
  getProviders: () => fetchJson<any[]>('/providers'),
  switchProvider: (providerId: string) => fetchJson<any>(`/providers/switch/${providerId}`, { method: 'POST' }),
  getLiveGateStatus: () => fetchJson<any>('/providers/live-gate'),
  unlockLiveGate: (token: string, broker: string) =>
    fetchJson<any>('/providers/live-gate/unlock', {
      method: 'POST',
      body: JSON.stringify({ confirmation_token: token, broker }),
    }),
  lockLiveGate: () => fetchJson<any>('/providers/live-gate/lock', { method: 'POST' }),

  // NIFTY 50 Options Chain
  getNiftyExpiries: () => fetchJson<string[]>('/options/expiries'),
  getNiftyOptionChain: (expiryDate?: string) =>
    fetchJson<any>(`/options/chain${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getNiftyContract: (tradingSymbol: string) =>
    fetchJson<any>(`/options/contract/${encodeURIComponent(tradingSymbol)}`),
  getNiftyHistoricalSnapshots: (expiryDate: string, limit: number = 50) =>
    fetchJson<any[]>(`/options/snapshots?expiry_date=${expiryDate}&limit=${limit}`),
  getNiftySnapshotById: (snapshotId: string) =>
    fetchJson<any>(`/options/snapshots/${snapshotId}`),
  getNiftyArchiverStatus: () => fetchJson<any>('/options/archiver/status'),
  toggleNiftyArchiver: (action: 'start' | 'stop') =>
    fetchJson<any>('/options/archiver/toggle', {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  getNiftyOptionsHealth: () => fetchJson<any>('/options/health'),

  // NIFTY 50 Options Intelligence (Phase 10)
  getOptionsIntelligenceSummary: (expiryDate?: string, strikeRange: number = 10) =>
    fetchJson<any>(`/options/intelligence/summary?strike_range=${strikeRange}${expiryDate ? `&expiry_date=${expiryDate}` : ''}`),
  getOptionsOIAnalysis: (expiryDate?: string) =>
    fetchJson<any>(`/options/intelligence/oi${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsPCRAnalysis: (expiryDate?: string, strikeRange?: number) =>
    fetchJson<any>(`/options/intelligence/pcr?${strikeRange ? `strike_range=${strikeRange}&` : ''}${expiryDate ? `expiry_date=${expiryDate}` : ''}`),
  getOptionsIVAnalysis: (expiryDate?: string) =>
    fetchJson<any>(`/options/intelligence/iv${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsGreeksAnalysis: (expiryDate?: string) =>
    fetchJson<any>(`/options/intelligence/greeks${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsMaxPainAnalysis: (expiryDate?: string) =>
    fetchJson<any>(`/options/intelligence/max-pain${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsLiquidityAnalysis: (expiryDate?: string) =>
    fetchJson<any>(`/options/intelligence/liquidity${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsMarketContext: (expiryDate?: string) =>
    fetchJson<any>(`/options/intelligence/context${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),

  // NIFTY 50 Options Strategy Research (Phase 11)
  analyzeOptionsStrategies: (payload?: any) =>
    fetchJson<StrategyResearchSummary>('/options/strategies/analyze', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  getOptionsStrategyCandidates: (expiryDate?: string) =>
    fetchJson<StrategyCandidate[]>(`/options/strategies/candidates${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsStrategyHistory: (limit: number = 20) =>
    fetchJson<StrategyCandidate[]>(`/options/strategies/history?limit=${limit}`),
  getOptionsStrategyById: (strategyId: string) =>
    fetchJson<StrategyCandidate>(`/options/strategies/${strategyId}`),

  // NIFTY 50 Options Paper Trading (Phase 12)
  getPaperTradingStatus: () => fetchJson<PaperSchedulerStatus>('/options/paper/status'),
  startPaperTrading: () => fetchJson<any>('/options/paper/start', { method: 'POST' }),
  stopPaperTrading: () => fetchJson<any>('/options/paper/stop', { method: 'POST' }),
  triggerPaperKillSwitch: (payload?: { close_open_positions?: boolean; reason?: string }) =>
    fetchJson<any>('/options/paper/kill-switch', {
      method: 'POST',
      body: JSON.stringify(payload || { confirmation: 'EMERGENCY_KILL_SWITCH_ACTIVATE' }),
    }),
  deactivatePaperKillSwitch: () => fetchJson<any>('/options/paper/kill-switch/deactivate', { method: 'POST' }),
  triggerPaperCycle: (payload?: { force_cycle?: boolean; expiry_date?: string }) =>
    fetchJson<PaperCycleResult>('/options/paper/cycle', {
      method: 'POST',
      body: JSON.stringify(payload || { force_cycle: true }),
    }),
  updatePaperSchedulerSettings: (payload: any) =>
    fetchJson<any>('/options/paper/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPaperPortfolio: () => fetchJson<PaperPortfolioSummary>('/options/paper/portfolio'),
  getPaperPositions: (status: 'OPEN' | 'CLOSED' | 'ALL' = 'OPEN') =>
    fetchJson<PaperPosition[]>(`/options/paper/positions?status=${status}`),
  getPaperOrders: (limit: number = 50) => fetchJson<PaperOrder[]>(`/options/paper/orders?limit=${limit}`),
  getPaperTrades: (limit: number = 50) => fetchJson<PaperTradeRecord[]>(`/options/paper/trades?limit=${limit}`),
  getPaperPnL: () => fetchJson<any>('/options/paper/pnl'),
  getPaperProvenanceAudit: () => fetchJson<any>('/options/paper/provenance-audit'),
  getPaperDecisions: (limit: number = 50, eventType?: string) =>
    fetchJson<PaperAuditEvent[]>(`/options/paper/decisions?limit=${limit}${eventType ? `&event_type=${eventType}` : ''}`),

  // NIFTY 50 Options Risk Management & Safety (Phase 13)
  getOptionsRiskStatus: () => fetchJson<PortfolioRiskStatus>('/options/paper/risk/status'),
  getOptionsRiskLimits: () => fetchJson<RiskConfig>('/options/paper/risk/limits'),
  updateOptionsRiskLimits: (updates: Partial<RiskConfig>) =>
    fetchJson<RiskConfig>('/options/paper/risk/limits', {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),
  getOptionsRiskExposure: () => fetchJson<any>('/options/paper/risk/exposure'),
  getOptionsRiskEvents: (limit: number = 50, eventType?: string, severity?: string) =>
    fetchJson<RiskEvent[]>(
      `/options/paper/risk/events?limit=${limit}${eventType ? `&event_type=${eventType}` : ''}${severity ? `&severity=${severity}` : ''}`
    ),
  resetOptionsCircuitBreaker: (reason: string = 'Authorized manual operator reset') =>
    fetchJson<any>('/options/paper/risk/reset-circuit-breaker', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Advanced Paper Trading Intelligence & Execution (Phase 14)
  getPhase14Dashboard: () =>
    fetchJson<any>('/options/paper/intelligence/dashboard'),
  getMarketRegime: (expiryDate?: string) =>
    fetchJson<any>(`/options/paper/intelligence/regime${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getOptionsAnalytics: (expiryDate?: string) =>
    fetchJson<any>(`/options/paper/intelligence/analytics${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getStrategyIntelligence: (expiryDate?: string) =>
    fetchJson<any>(`/options/paper/intelligence/strategies${expiryDate ? `?expiry_date=${expiryDate}` : ''}`),
  getIntelligentPositions: () =>
    fetchJson<any>('/options/paper/intelligence/positions'),
  getAdaptiveExits: () =>
    fetchJson<any>('/options/paper/intelligence/exits'),
  getPerformanceIntelligence: (period: string = 'CUMULATIVE') =>
    fetchJson<any>(`/options/paper/intelligence/performance?period=${period}`),
  triggerIntelligenceCycle: (expiryDate?: string) =>
    fetchJson<any>('/options/paper/intelligence/run-cycle', {
      method: 'POST',
      body: JSON.stringify({ expiry_date: expiryDate }),
    }),

  // Historical Backtesting, Strategy Validation & Walk-Forward (Phase 15)
  getHistoricalDataCoverage: () =>
    fetchJson<HistoricalDataCoverage>('/options/backtest/data-coverage'),
  validateHistoricalData: (startDate: string, endDate: string) =>
    fetchJson<HistoricalDataValidationResult>(`/options/backtest/validate-data?start_date=${startDate}&end_date=${endDate}`, {
      method: 'POST',
    }),
  runOptionsBacktest: (request: BacktestRunRequest) =>
    fetchJson<BacktestRunDetail>('/options/backtest/run', {
      method: 'POST',
      body: JSON.stringify(request),
    }),
  listBacktestRuns: (limit: number = 20) =>
    fetchJson<BacktestRunSummary[]>(`/options/backtest/runs?limit=${limit}`),
  getBacktestRunDetails: (runId: string) =>
    fetchJson<BacktestRunDetail>(`/options/backtest/runs/${runId}`),
  runWalkForwardValidation: (request: WalkForwardRequest) =>
    fetchJson<WalkForwardResult>('/options/backtest/walk-forward', {
      method: 'POST',
      body: JSON.stringify(request),
    }),

  // Unified Trading Workstation (Phase 16)
  getWorkstationDashboard: () =>
    fetchJson<WorkstationDashboardSummary>('/workstation/dashboard'),
  getWorkstationAgents: () =>
    fetchJson<MultiAgentIntelligencePanel>('/workstation/agents'),
  getWorkstationHealth: () =>
    fetchJson<WorkstationSystemHealth>('/workstation/health'),
  getWorkstationNotifications: (category?: string, severity?: string, unreadOnly: boolean = false, limit: number = 50) => {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (severity) params.append('severity', severity);
    if (unreadOnly) params.append('unread_only', 'true');
    params.append('limit', limit.toString());
    return fetchJson<WorkstationNotification[]>(`/workstation/notifications?${params.toString()}`);
  },
  markWorkstationNotificationRead: (notificationId: string) =>
    fetchJson<{ status: string; is_read: boolean }>(`/workstation/notifications/${notificationId}/read`, {
      method: 'POST',
    }),
  markAllWorkstationNotificationsRead: () =>
    fetchJson<{ status: string; marked_read_count: number }>('/workstation/notifications/read-all', {
      method: 'POST',
    }),
  triggerWorkstationKillSwitch: (reason: string = 'User initiated emergency kill switch') =>
    fetchJson<any>('/workstation/emergency/kill-switch', {
      method: 'POST',
      body: JSON.stringify({ reason, admin_confirmation: true }),
    }),
  emergencyCloseWorkstationPositions: (reason: string = 'Emergency close requested') =>
    fetchJson<any>('/workstation/emergency/close-positions', {
      method: 'POST',
      body: JSON.stringify({ reason, admin_confirmation: true }),
    }),
  resetWorkstationCircuitBreaker: () =>
    fetchJson<any>('/workstation/emergency/reset-circuit-breaker', {
      method: 'POST',
    }),

  // Phase 61.1 Unified Paper Simulation Ledger (PostgreSQL, Auth-Scoped)
  getPaperLedgerAccount: () => fetchJson<any>('/paper-ledger/account'),
  submitPaperLedgerOrder: (
    payload: {
      symbol: string;
      side: 'BUY' | 'SELL';
      orderType: 'MARKET' | 'LIMIT';
      quantity: number;
      marketPrice: number;
      limitPrice?: number;
      idempotencyKey?: string;
    },
    idempotencyKey?: string
  ) =>
    fetchJson<any>('/paper-ledger/orders', {
      method: 'POST',
      headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify({ ...payload, idempotencyKey: payload.idempotencyKey || idempotencyKey }),
    }),
  cancelPaperLedgerOrder: (orderUid: string) =>
    fetchJson<any>(`/paper-ledger/orders/${encodeURIComponent(orderUid)}/cancel`, {
      method: 'POST',
    }),
  resetPaperLedger: () =>
    fetchJson<any>('/paper-ledger/reset', {
      method: 'POST',
    }),

  // Phase 61.2 Real News & Global Events Intelligence Engine
  getNewsIntelCategories: () => fetchJson<any>('/news-intel/categories'),
  getNewsIntelFeed: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && v !== 'ALL') qs.set(k, String(v));
      });
    }
    const q = qs.toString();
    return fetchJson<any>(`/news-intel/feed${q ? `?${q}` : ''}`);
  },
  getNewsIntelEvents: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && v !== 'ALL') qs.set(k, String(v));
      });
    }
    const q = qs.toString();
    return fetchJson<any>(`/news-intel/events${q ? `?${q}` : ''}`);
  },
  getNewsIntelSocial: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && v !== 'ALL') qs.set(k, String(v));
      });
    }
    const q = qs.toString();
    return fetchJson<any>(`/news-intel/social${q ? `?${q}` : ''}`);
  },
  getNewsIntelProviders: () => fetchJson<any>('/news-intel/providers'),
  triggerNewsIntelCollect: () =>
    fetchJson<any>('/news-intel/collect', {
      method: 'POST',
    }),
  getNewsIntelPreferences: () => fetchJson<any>('/news-intel/preferences'),
  saveNewsIntelPreferences: (payload: {
    preferredCategories?: string[];
    preferredRegions?: string[];
    preferredPublishers?: string[];
    savedClusterIds?: string[];
  }) =>
    fetchJson<any>('/news-intel/preferences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Phase 61.3.1 Unified Research Data & Notifications Persistence Engine
  listResearchDatasets: (limit = 30, offset = 0) =>
    fetchJson<any>(`/research-store/datasets?limit=${limit}&offset=${offset}`),
  createResearchDataset: (payload: any) =>
    fetchJson<any>('/research-store/datasets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listResearchBacktests: (limit = 30, offset = 0) =>
    fetchJson<any>(`/research-store/backtests?limit=${limit}&offset=${offset}`),
  saveResearchBacktest: (payload: any) =>
    fetchJson<any>('/research-store/backtests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteResearchBacktest: (runUid: string) =>
    fetchJson<any>(`/research-store/backtests/${encodeURIComponent(runUid)}/delete`, {
      method: 'POST',
    }),
  listResearchDataQuality: (limit = 30, offset = 0) =>
    fetchJson<any>(`/research-store/data-quality?limit=${limit}&offset=${offset}`),
  saveResearchDataQuality: (payload: any) =>
    fetchJson<any>('/research-store/data-quality', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listResearchReports: (limit = 30, offset = 0) =>
    fetchJson<any>(`/research-store/reports?limit=${limit}&offset=${offset}`),
  saveResearchReport: (payload: any) =>
    fetchJson<any>('/research-store/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listAssistantConversations: (limit = 25, offset = 0) =>
    fetchJson<any>(`/research-store/conversations?limit=${limit}&offset=${offset}`),
  createAssistantConversation: (payload: any) =>
    fetchJson<any>('/research-store/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  appendAssistantMessage: (conversationUid: string, payload: any) =>
    fetchJson<any>(`/research-store/conversations/${encodeURIComponent(conversationUid)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listUserNotifications: (limit = 50, offset = 0) =>
    fetchJson<any>(`/research-store/notifications?limit=${limit}&offset=${offset}`),
  createUserNotification: (payload: any) =>
    fetchJson<any>('/research-store/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  markUserNotificationsRead: (notifUid?: string) =>
    fetchJson<any>(
      `/research-store/notifications/read${notifUid ? `?notif_uid=${encodeURIComponent(notifUid)}` : ''}`,
      { method: 'POST' }
    ),
  getUserNotificationPreferences: () =>
    fetchJson<any>('/research-store/notifications/preferences'),
  saveUserNotificationPreferences: (payload: any) =>
    fetchJson<any>('/research-store/notifications/preferences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
