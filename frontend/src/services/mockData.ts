/**
 * NEXTRADE AI — Phase 37 Standalone Read-Only Educational Mock Data Provider.
 * Provides strictly labeled illustrative sample data for zero-backend Vercel deployments.
 * All values are synthetic and illustrative; zero broker connections or live market feeds.
 */

import {
  Quote, Candle, TechnicalSummary, AIDecision, NewsArticle,
  AgentStatus, AgentLog, Order, Position, RiskStatus,
  WorkstationDashboardSummary, WorkstationSystemHealth, WorkstationNotification,
  PaperPortfolioSummary, PaperPosition, PaperOrder, PortfolioRiskStatus
} from '../types';

export const IS_READONLY_SHOWCASE = true;

// 1. Illustrative ₹25,000 Capital Baseline
export const SAMPLE_PAPER_PORTFOLIO: PaperPortfolioSummary = {
  portfolio_name: 'NIFTY_OPTIONS_EDUCATIONAL_DEMO',
  initial_capital: 25000.0,
  current_cash: 23450.0,
  used_margin: 1550.0,
  total_portfolio_value: 25682.5,
  realized_pnl: 480.0,
  unrealized_pnl: 202.5,
  total_charges: 42.5,
  total_slippage: 7.5,
  net_pnl: 682.5,
  peak_portfolio_value: 25750.0,
  max_drawdown_pct: 0.85,
  open_positions_count: 1,
  closed_trades_count: 3,
  verified_trades_count: 0,
  data_provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
  unverified_data_warning: true,
  win_rate_pct: 66.7,
  trading_mode: 'READ_ONLY_EDUCATIONAL_DEMO',
  broker_execution_locked: true,
  timestamp: new Date().toISOString(),
};

// 2. Sample NIFTY 50 Options Active Position
export const SAMPLE_PAPER_POSITIONS: PaperPosition[] = [
  {
    position_id: 'POS_DEMO_24200CE',
    trade_id: 'TRD_DEMO_01',
    strategy_name: 'BULL_CALL_SPREAD',
    underlying_symbol: 'NIFTY',
    expiry_date: '2026-12-31',
    lots: 1,
    lot_size: 75,
    total_quantity: 75,
    entry_premium: 142.50,
    current_premium: 145.20,
    margin_allocated: 1550.0,
    stop_loss_value: -50.0, // Configured 0.2% stop-loss
    target_value: 15000.0,
    max_loss: 10687.50,
    max_profit: 4312.50,
    realized_pnl: 0.0,
    unrealized_pnl: 202.50,
    net_pnl_after_charges: 160.00,
    total_charges: 42.50,
    total_slippage: 7.50,
    status: 'OPEN',
    legs: [],
    opened_at: new Date().toISOString(),
    last_valuation_at: new Date().toISOString(),
  }
];

// 3. Sample Order History
export const SAMPLE_PAPER_ORDERS: PaperOrder[] = [
  {
    order_id: 'ORD_DEMO_101',
    trade_id: 'TRD_DEMO_01',
    strategy_name: 'BULL_CALL_SPREAD',
    trading_symbol: 'NIFTY26DEC24200CE',
    instrument_key: 'NSE_FO|NIFTY26DEC24200CE',
    strike_price: 24200.0,
    option_type: 'CE',
    expiry_date: '2026-12-31',
    side: 'BUY',
    order_type: 'MARKET',
    quantity: 75,
    lot_size: 75,
    requested_price: 142.50,
    filled_price: 142.50,
    slippage: 0.10,
    charges: 21.25,
    status: 'FILLED',
    is_paper: true,
    created_at: new Date().toISOString(),
    filled_at: new Date().toISOString(),
  }
];

// 4. 10-Agent Swarm Sample Statuses
export const SAMPLE_10_AGENTS: AgentStatus[] = [
  { agent_id: 'agent_1', agent_name: 'market_scanner', display_name: 'Market Scanner', role: 'Real-time NIFTY 50 breakout, OI surge, and intraday regime detector', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 12 },
  { agent_id: 'agent_2', agent_name: 'technical_analyst', display_name: 'Technical Analyst', role: 'Multi-timeframe EMA, RSI, MACD, and Supertrend pattern synthesizer', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 18 },
  { agent_id: 'agent_3', agent_name: 'news_analyst', display_name: 'News Analyst', role: 'Macroeconomic, RBI policy, earnings, and domestic financial news classifier', status: 'ACTIVE', is_enabled: true, tasks_completed: 310, error_count: 0, duration_ms: 45 },
  { agent_id: 'agent_4', agent_name: 'social_sentiment', display_name: 'Social Sentiment', role: 'Retail chatter velocity monitor and anti-manipulation spoofing filter', status: 'ACTIVE', is_enabled: true, tasks_completed: 310, error_count: 0, duration_ms: 28 },
  { agent_id: 'agent_5', agent_name: 'strategy_agent', display_name: 'Strategy Engine', role: 'NIFTY 50 options playbook rules evaluator (Iron Condor, Spreads, Straddles)', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 15 },
  { agent_id: 'agent_6', agent_name: 'risk_manager', display_name: 'Risk Gatekeeper (Phase 13)', role: 'Deterministic risk veto: Max Daily Loss, Drawdowns, and Consecutive Losses', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 8 },
  { agent_id: 'agent_7', agent_name: 'execution_router', display_name: 'Execution Router', role: 'Simulated options order router with realistic STT, slippage, and fee modeling', status: 'ACTIVE', is_enabled: true, tasks_completed: 85, error_count: 0, duration_ms: 10 },
  { agent_id: 'agent_8', agent_name: 'portfolio_manager', display_name: 'Portfolio Manager', role: 'Real-time mark-to-market valuations, Greeks exposure, and capital utilization', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 14 },
  { agent_id: 'agent_9', agent_name: 'explainability_agent', display_name: 'Explainability Agent', role: 'Natural language human-readable rationale generator and uncertainty quantifier', status: 'ACTIVE', is_enabled: true, tasks_completed: 450, error_count: 0, duration_ms: 32 },
  { agent_id: 'agent_10', agent_name: 'supervisor_dag', display_name: 'DAG Supervisor', role: 'Master orchestrator synthesizing all 9 sub-agents into final consensus signal', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 5 }
];

// 5. Consensus AIDecision Sample
export const SAMPLE_AI_DECISION: AIDecision = {
  symbol: 'NIFTY',
  action: 'HOLD',
  strategy: 'CAPITAL_PRESERVATION_CHOPPY_REGIME',
  signal_score: 0.22,
  confidence: 0.82,
  suggested_entry: 24150.0,
  stop_loss: 24100.0,
  target_price: 24350.0,
  risk_reward_ratio: 4.0,
  position_size_recommendation: 75,
  reasoning_summary: 'Illustrative demonstration: NIFTY 50 consolidation regime. ADX=18.4 signals absence of directional trend. Strategy engine holds positions under protective dynamic trailing stop.',
  created_at: new Date().toISOString(),
};

// 6. Phase 13 Risk Status Sample
export const SAMPLE_RISK_STATUS: PortfolioRiskStatus = {
  risk_state: 'NORMAL' as any,
  is_circuit_breaker_active: false,
  current_capital: 25000.0,
  used_margin: 1550.0,
  capital_utilization_pct: 6.2,
  open_positions_count: 1,
  max_open_positions: 3,
  total_open_risk: 1550.0,
  daily_loss: {
    realized_loss: 0.0,
    unrealized_loss: 0.0,
    total_daily_loss: 0.0,
    max_daily_loss_limit: 500.0,
    loss_limit_utilization_pct: 0.0,
    is_breached: false,
  } as any,
  daily_drawdown_pct: 0.0,
  overall_drawdown_pct: 0.85,
  greeks: {
    portfolio_delta: 0.42,
    portfolio_gamma: 0.002,
    portfolio_theta: -14.2,
    portfolio_vega: 8.6,
  } as any,
  concentration: {
    max_single_strategy_pct: 100.0,
    is_concentrated: false,
  } as any,
  active_warnings: [],
  updated_at: new Date().toISOString(),
};

// 7. Workstation Health Sample
export const SAMPLE_SYSTEM_HEALTH: WorkstationSystemHealth = {
  timestamp: new Date().toISOString(),
  overall_health: 'OPTIMAL (STANDALONE DEMO)',
  subsystems: [],
  live_trading_locked: true,
  real_broker_routing_isolated: true,
  active_background_tasks: 0,
  active_threads: 1,
  memory_usage_mb: 45.2,
  cpu_usage_pct: 1.2,
  uptime_seconds: 3600,
};

// 8. Sample Quote
export const SAMPLE_QUOTE: Quote = {
  symbol: 'NIFTY 50',
  name: 'NIFTY 50 INDEX',
  exchange: 'NSE',
  sector: 'INDICES',
  current_price: 24150.0,
  change_pct: 0.21,
  change_points: 50.0,
  high: 24220.0,
  low: 24080.0,
  open: 24120.0,
  previous_close: 24100.0,
  volume: 12450000,
  is_demo_data: true,
  provider: 'ILLUSTRATIVE_SAMPLE_DATA',
  last_updated: new Date().toISOString(),
};
