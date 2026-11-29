export interface WatchlistItem {
  id: number;
  symbol: string;
  name: string;
  sector?: string;
  current_price: number;
  change_pct: number;
  volume?: number;
  is_favorite: boolean;
  added_at?: string;
}

export interface Quote {
  symbol: string;
  name: string;
  exchange: string;
  sector: string;
  current_price: number;
  change_pct: number;
  change_points: number;
  high: number;
  low: number;
  open: number;
  previous_close: number;
  volume: number;
  is_demo_data: boolean;
  provider: string;
  last_updated: string;
}

export interface IndexData {
  symbol: string;
  name: string;
  value: number;
  change_pct: number;
  change_points: number;
  high: number;
  low: number;
  trend: string;
  is_demo_data: boolean;
  last_updated: string;
}

export interface MarketBreadth {
  advances: number;
  declines: number;
  unchanged: number;
  advance_decline_ratio: number;
  market_trend: string;
  market_volatility_vix: number;
  exchange_status: string;
  provider: string;
  is_demo_data: boolean;
  timestamp: string;
}

export interface Candle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalSummary {
  symbol: string;
  timeframe: string;
  current_price: number;
  trend_classification: string;
  momentum_classification: string;
  volatility_classification: string;
  volume_classification: string;
  signal_strength: number;
  overall_signal: string;
  indicators: Record<string, number>;
  market_structure?: any;
  volume_profile?: any;
  explanation: string;
  data_quality: string;
  timestamp: string;
}

export interface NewsArticle {
  id: number;
  news_id?: string;
  title: string;
  summary: string;
  source: string;
  url?: string;
  thumbnail_url?: string;
  category: string;
  impact_level: string;
  sentiment_score: number;
  sentiment_label: string;
  sentiment_confidence?: number;
  sentiment_explanation?: string;
  relevant_phrases?: string[];
  event_type?: string;
  event_confidence?: number;
  is_official_announcement?: boolean;
  affected_symbols: string;
  affected_sector?: string;
  urgency: string;
  ai_summary?: string;
  published_at: string;
  retrieved_at?: string;
}

export interface MarketEvent {
  id: number;
  news_id: string;
  event_type: string;
  event_confidence: number;
  headline: string;
  affected_symbols: string[];
  source: string;
  is_official: boolean;
  published_at: string;
  url?: string;
}

export interface NewsSentimentSummary {
  symbol: string;
  total_articles: number;
  sentiment_distribution: {
    POSITIVE: number;
    NEGATIVE: number;
    NEUTRAL: number;
    MIXED: number;
    UNCERTAIN: number;
  };
  average_sentiment_score: number;
  overall_sentiment_label: string;
  average_confidence: number;
}

export interface SocialPost {
  id: number;
  platform: string;
  author: string;
  content: string;
  symbol: string;
  sentiment_score: number;
  sentiment_label: string;
  spam_score: number;
  is_bot_activity: boolean;
  engagement_count: number;
  created_at: string;
}

export interface SocialSentimentSummary {
  symbol: string;
  overall_sentiment_score: number;
  sentiment_label: string;
  mention_volume: number;
  mention_velocity: number;
  bullish_pct: number;
  bearish_pct: number;
  spam_probability_pct: number;
  bot_activity_flag: boolean;
  confidence: number;
  timestamp: string;
}

export interface AgentStatus {
  agent_id: string;
  agent_name: string;
  display_name: string;
  role: string;
  status: string;
  is_enabled: boolean;
  last_run_at?: string;
  duration_ms: number;
  tasks_completed: number;
  error_count: number;
  last_error?: string;
  current_task?: string;
}

export interface AgentLog {
  agent_name: string;
  level: string;
  message: string;
  details?: any;
  timestamp: string;
}

export interface AIDecision {
  symbol: string;
  action: 'BUY' | 'SELL' | 'HOLD' | 'NO_TRADE';
  strategy: string;
  signal_score: number;
  confidence: number;
  suggested_entry: number;
  stop_loss: number;
  target_price: number;
  risk_reward_ratio: number;
  position_size_recommendation: number;
  technical_evidence?: any;
  news_evidence?: any;
  social_evidence?: any;
  contradictory_evidence?: string[];
  risk_validation?: any;
  reasoning_summary: string;
  created_at: string;
  expires_at?: string;
}

export interface PortfolioSummary {
  currency: string;
  initial_capital: number;
  portfolio_value: number;
  cash_balance: number;
  unrealized_pnl: number;
  realized_pnl: number;
  total_pnl: number;
  total_pnl_pct: number;
  today_pnl: number;
  today_pnl_pct: number;
  open_positions_count: number;
  exposure_pct: number;
  drawdown_pct: number;
  win_rate_pct: number;
  risk_utilization_pct: number;
  is_paper_trading: boolean;
}

export interface Position {
  id: number;
  symbol: string;
  side: 'LONG' | 'SHORT';
  quantity: number;
  average_price: number;
  current_price: number;
  stop_loss?: number;
  take_profit?: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  status: string;
  opened_at: string;
}

export interface Order {
  order_id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  order_type: 'MARKET' | 'LIMIT';
  quantity: number;
  price: number;
  stop_loss?: number;
  take_profit?: number;
  status: 'PENDING' | 'FILLED' | 'REJECTED' | 'CANCELLED';
  filled_price?: number;
  filled_quantity?: number;
  slippage?: number;
  brokerage_and_taxes?: number;
  rejection_reason?: string;
  created_at: string;
}

export interface RiskStatus {
  kill_switch_active: boolean;
  is_trading_allowed: boolean;
  daily_realized_loss: number;
  daily_loss_limit: number;
  daily_loss_pct: number;
  current_open_positions: number;
  max_open_positions: number;
  portfolio_drawdown_pct: number;
  max_drawdown_limit_pct: number;
  sector_exposures: Record<string, number>;
  violations_today: number;
  system_status: 'HEALTHY' | 'WARNING' | 'CRITICAL_HALT';
  timestamp: string;
}

export interface BacktestResult {
  backtest_id: string;
  strategy_name: string;
  symbol: string;
  timeframe: string;
  start_date: string;
  end_date: string;
  initial_capital: number;
  final_equity: number;
  total_return_pct: number;
  cagr_pct: number;
  max_drawdown_pct: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  win_rate_pct: number;
  profit_factor: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  avg_win_pct: number;
  avg_loss_pct: number;
  equity_curve: Array<{ time: string; equity: number; drawdown: number }>;
  trade_list: Array<any>;
  disclaimer: string;
}

// -------------------------------------------------------------------------
// NIFTY 50 Options Chain Data Types
// -------------------------------------------------------------------------

export interface OptionGreeks {
  iv?: number;
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
  pop?: number;
}

export interface OptionMarketData {
  instrument_key: string;
  trading_symbol: string;
  strike_price: number;
  option_type: 'CE' | 'PE';
  expiry_date: string;
  ltp?: number;
  previous_close?: number;
  change?: number;
  p_change?: number;
  volume: number;
  open_interest: number;
  change_in_oi: number;
  p_change_in_oi: number;
  bid_price?: number;
  bid_qty: number;
  ask_price?: number;
  ask_qty: number;
  greeks?: OptionGreeks;
  moneyness: 'ITM' | 'ATM' | 'OTM';
  lot_size: number;
  is_valid: boolean;
  missing_fields: string[];
}

export interface OptionStrikeRow {
  strike_price: number;
  call_options?: OptionMarketData;
  put_options?: OptionMarketData;
  is_atm: boolean;
  distance_from_spot: number;
}

export interface NiftyOptionChainSnapshot {
  snapshot_id: string;
  timestamp: string;
  expiry_date: string;
  underlying_symbol: string;
  underlying_spot_price: number;
  atm_strike: number;
  strikes: OptionStrikeRow[];
  total_call_oi: number;
  total_put_oi: number;
  total_call_volume: number;
  total_put_volume: number;
  pcr_oi: number;
  pcr_volume: number;
  max_pain_strike?: number;
  data_quality: string;
  provider: string;
  is_complete: boolean;
  missing_fields: string[];
}

export interface NiftyOptionContract {
  instrument_key: string;
  trading_symbol: string;
  underlying_symbol: string;
  strike_price: number;
  option_type: 'CE' | 'PE';
  expiry_date: string;
  lot_size: number;
  tick_size: number;
  exchange: string;
  is_active: boolean;
}

export interface ArchiverStatus {
  is_running: boolean;
  snapshot_interval_seconds: number;
  total_snapshots_recorded: number;
  last_snapshot_timestamp?: string;
  last_snapshot_id?: string;
  data_quality: string;
  storage_path: string;
}

// -------------------------------------------------------------------------
// NIFTY 50 Options Intelligence Types (Phase 10)
// -------------------------------------------------------------------------

export interface OIShiftItem {
  strike_price: number;
  option_type: 'CE' | 'PE';
  change_in_oi: number;
  pct_change_in_oi: number;
  current_oi: number;
  ltp?: number;
  activity_type: string;
}

export interface OIAnalysisResult {
  total_call_oi: number;
  total_put_oi: number;
  highest_call_oi_strike: number;
  second_highest_call_oi_strike?: number;
  highest_put_oi_strike: number;
  second_highest_put_oi_strike?: number;
  call_writing_strikes: OIShiftItem[];
  call_unwinding_strikes: OIShiftItem[];
  put_writing_strikes: OIShiftItem[];
  put_unwinding_strikes: OIShiftItem[];
  net_oi_bias: string;
  observed_changes: Record<string, any>;
  interpretation: string;
  data_provenance: string;
}

export interface PCRAnalysisResult {
  pcr_oi: number;
  pcr_volume: number;
  pcr_trend: string;
  total_put_oi: number;
  total_call_oi: number;
  total_put_volume: number;
  total_call_volume: number;
  strike_range_used: string;
  expiry_date: string;
  disclaimer: string;
}

export interface IVAnalysisResult {
  atm_iv?: number;
  atm_strike: number;
  skew_bias: string;
  iv_percentile?: number;
  iv_rank?: number;
  historical_sample_size: number;
  volatility_regime: string;
  expected_move_points: number;
  expected_range_lower: number;
  expected_range_upper: number;
  calculation_note: string;
}

export interface GreeksAnalysisResult {
  total_chain_delta: number;
  total_chain_gamma: number;
  total_chain_theta: number;
  total_chain_vega: number;
  atm_call_delta?: number;
  atm_put_delta?: number;
  atm_theta_decay_per_lot?: number;
  gamma_risk_classification: string;
  missing_greeks_count: number;
  data_completeness: boolean;
  explanation: string;
}

export interface MaxPainAnalysisResult {
  max_pain_strike: number;
  distance_from_spot: number;
  distance_pct: number;
  support_wall_strike: number;
  resistance_wall_strike: number;
  major_range_low: number;
  major_range_high: number;
  pinning_probability: string;
  explanation: string;
}

export interface LiquidityAnalysisResult {
  overall_liquidity_score: number;
  average_bid_ask_spread_pct: number;
  slippage_risk: string;
  liquid_tradable_strikes: number[];
  illiquid_strikes: number[];
  atm_spread_points?: number;
  tradeability_flag: boolean;
}

export interface NiftyMarketContext {
  underlying_symbol: string;
  spot_price: number;
  expiry_date: string;
  dte_days: number;
  spot_technical_trend: string;
  options_oi_stance: string;
  pcr_stance: string;
  iv_regime: string;
  macro_news_sentiment: string;
  composite_market_bias: string;
  confidence_score: number;
  trading_allowed: boolean;
  rationale: string;
}

export interface NiftyOptionsIntelligenceSummary {
  timestamp: string;
  expiry_date: string;
  spot_price: number;
  atm_strike: number;
  oi_analysis: OIAnalysisResult;
  pcr_analysis: PCRAnalysisResult;
  iv_analysis: IVAnalysisResult;
  greeks_analysis: GreeksAnalysisResult;
  max_pain_analysis: MaxPainAnalysisResult;
  liquidity_analysis: LiquidityAnalysisResult;
  market_context: NiftyMarketContext;
  data_quality: string;
}

// ==========================================
// NIFTY Options Strategy Engine (Phase 11)
// ==========================================

export interface StrategyLeg {
  leg_id: string;
  action: 'BUY' | 'SELL';
  strike_price: number;
  option_type: 'CE' | 'PE';
  expiry_date: string;
  instrument_key: string;
  trading_symbol: string;
  entry_price: number;
  lot_size: number;
}

export interface PayoffPoint {
  price: number;
  profit: number;
}

export interface StrategyCandidate {
  strategy_id: string;
  strategy_name: string;
  status: string;
  underlying_symbol: string;
  spot_price: number;
  expiry_date: string;
  market_regime: string;
  legs: StrategyLeg[];
  net_premium: number;
  max_profit: number;
  max_loss: number;
  risk_reward_ratio: number;
  breakeven_1: number;
  breakeven_2?: number | null;
  estimated_margin: number;
  estimated_costs: number;
  net_payoff_after_costs: number;
  strategy_score: number;
  payoff_curve: PayoffPoint[];
  explanation: string;
  rejection_reason?: string | null;
  created_at: string;
}

export interface StrategyResearchSummary {
  timestamp: string;
  expiry_date: string;
  spot_price: number;
  market_regime: string;
  recommended_strategy: StrategyCandidate;
  all_candidates: StrategyCandidate[];
  capital_preservation_mode: boolean;
  active_constraints: string[];
}

// ==========================================
// NIFTY Options Paper Trading (Phase 12)
// ==========================================

export interface PaperOrder {
  order_id: string;
  trade_id: string;
  strategy_name: string;
  trading_symbol: string;
  instrument_key: string;
  strike_price: number;
  option_type: string;
  expiry_date: string;
  side: string;
  order_type: string;
  quantity: number;
  lot_size: number;
  requested_price: number;
  filled_price?: number;
  slippage: number;
  charges: number;
  status: string;
  rejection_reason?: string;
  is_paper: boolean;
  created_at: string;
  filled_at?: string;
}

export interface PaperPositionLeg {
  leg_id: string;
  action: 'BUY' | 'SELL';
  strike_price: number;
  option_type: string;
  expiry_date: string;
  instrument_key: string;
  trading_symbol: string;
  entry_price: number;
  current_price: number;
  quantity: number;
  unrealized_pnl?: number;
}

export interface PaperPosition {
  position_id: string;
  trade_id: string;
  strategy_name: string;
  underlying_symbol: string;
  expiry_date: string;
  lots: number;
  lot_size: number;
  total_quantity: number;
  entry_premium: number;
  current_premium: number;
  margin_allocated: number;
  stop_loss_value?: number;
  target_value?: number;
  max_loss: number;
  max_profit: number;
  realized_pnl: number;
  unrealized_pnl: number;
  net_pnl_after_charges: number;
  total_charges: number;
  total_slippage: number;
  status: string;
  exit_reason?: string;
  legs: PaperPositionLeg[];
  opened_at: string;
  closed_at?: string;
  last_valuation_at: string;
}

export interface PaperPortfolioSummary {
  portfolio_name: string;
  initial_capital: number;
  current_cash: number;
  used_margin: number;
  total_portfolio_value: number;
  realized_pnl: number;
  unrealized_pnl: number;
  total_charges: number;
  total_slippage: number;
  net_pnl: number;
  peak_portfolio_value: number;
  max_drawdown_pct: number;
  open_positions_count: number;
  closed_trades_count: number;
  verified_trades_count?: number;
  data_provenance?: string;
  unverified_data_warning?: boolean;
  win_rate_pct: number;
  trading_mode: string;
  broker_execution_locked: boolean;
  timestamp: string;
}

export interface PaperTradeRecord {
  trade_id: string;
  strategy_name: string;
  underlying_symbol: string;
  expiry_date: string;
  entry_time: string;
  exit_time: string;
  entry_cost: number;
  exit_proceeds: number;
  gross_pnl: number;
  total_charges: number;
  net_pnl: number;
  exit_reason: string;
  ai_rationale?: string;
}

export interface PaperAuditEvent {
  id: number;
  event_type: string;
  action: string;
  message: string;
  payload?: any;
  severity: string;
  timestamp: string;
}

export interface PaperSchedulerStatus {
  is_running: boolean;
  kill_switch_active: boolean;
  mode: string;
  auto_entry_enabled: boolean;
  auto_exit_enabled: boolean;
  interval_seconds: number;
  allow_off_hours_simulation: boolean;
  last_run_at?: string;
  last_run_status?: string;
  total_cycles_run: number;
  last_error?: string;
  market_session_open: boolean;
  open_positions_count: number;
  current_cash: number;
  used_margin: number;
  total_portfolio_value: number;
  net_pnl: number;
  broker_execution_locked: boolean;
  trading_mode: string;
  timestamp: string;
}

export interface PaperCycleResult {
  cycle_id: string;
  timestamp: string;
  market_session_open: boolean;
  decision: string;
  strategy_evaluated?: string;
  strategy_score?: number;
  action_taken: string;
  trade_id?: string;
  rejection_reason?: string;
  open_positions_monitored: number;
  positions_exited: number;
  details?: any;
}

export type RiskState = "NORMAL" | "CAUTION" | "RESTRICTED" | "HALTED" | "KILL_SWITCH_ACTIVE" | "INSUFFICIENT_DATA";

export interface GreekMetrics {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface GreeksRiskSummary {
  portfolio_greeks: GreekMetrics;
  max_delta: number;
  max_gamma: number;
  max_vega: number;
  delta_utilization_pct: number;
  gamma_utilization_pct: number;
  vega_utilization_pct: number;
  near_expiry_gamma_risk: boolean;
  is_breached: boolean;
  warnings: string[];
}

export interface ConcentrationRiskSummary {
  strike_exposures_pct: Record<string, number>;
  expiry_exposures_pct: Record<string, number>;
  ce_capital_pct: number;
  pe_capital_pct: number;
  side_imbalance_ratio: number;
  is_breached: boolean;
  warnings: string[];
}

export interface DailyLossStatus {
  daily_realized_pnl: number;
  daily_unrealized_pnl: number;
  net_daily_pnl: number;
  max_daily_loss: number;
  loss_limit_consumption_pct: number;
  consecutive_losses: number;
  max_consecutive_losses: number;
  is_circuit_breaker_active: boolean;
  circuit_breaker_reason?: string;
}

export interface PortfolioRiskStatus {
  risk_state: RiskState;
  is_circuit_breaker_active: boolean;
  current_capital: number;
  used_margin: number;
  capital_utilization_pct: number;
  open_positions_count: number;
  max_open_positions: number;
  total_open_risk: number;
  daily_loss: DailyLossStatus;
  daily_drawdown_pct: number;
  overall_drawdown_pct: number;
  greeks: GreeksRiskSummary;
  concentration: ConcentrationRiskSummary;
  active_warnings: string[];
  updated_at: string;
}

export interface RiskConfig {
  id?: number;
  config_name?: string;
  max_daily_loss: number;
  max_loss_per_trade: number;
  max_daily_drawdown_pct: number;
  max_overall_drawdown_pct: number;
  max_open_positions: number;
  max_capital_utilization_pct: number;
  max_exposure_per_expiry_pct: number;
  max_exposure_per_strike_pct: number;
  max_consecutive_losses: number;
  max_delta_exposure: number;
  max_gamma_exposure: number;
  max_vega_exposure: number;
  max_bid_ask_spread_pct: number;
  min_bid_ask_qty: number;
  slippage_tolerance_pct: number;
  max_quote_age_seconds: number;
  min_dte_for_entry_hours: number;
  allow_entry_in_caution: boolean;
  caution_size_multiplier: number;
}

export interface RiskEvent {
  id: number;
  event_id: string;
  event_type: string;
  severity: string;
  risk_state: string;
  strategy_name?: string;
  trade_id?: string;
  failed_gate?: string;
  rule_name: string;
  description: string;
  metadata_json?: string;
  created_at: string;
}

// -------------------------------------------------------------------------
// Phase 14 Advanced Paper Trading Intelligence & Execution Types
// -------------------------------------------------------------------------

export interface MarketRegimeData {
  regime_id: string;
  timestamp: string;
  spot_price: number;
  regime_type: string;
  trend_strength: number;
  volatility_regime: string;
  volume_profile: string;
  atm_iv: number;
  pcr_ratio: number;
  regime_explanation: string;
  is_data_reliable: boolean;
}

export interface OptionsAnalyticsSummaryData {
  timestamp: string;
  underlying_price: number;
  atm_strike: number;
  days_to_expiry: number;
  pcr_oi: number;
  pcr_volume: number;
  max_pain: number;
  iv_skew: number;
  iv_smile_status: string;
  analyzed_contracts_count: number;
  unreliable_contracts_count: number;
  top_liquid_strikes: number[];
}

export interface StrategyLegDetailData {
  trading_symbol: string;
  strike_price: number;
  option_type: string;
  side: string;
  quantity: number;
  indicative_price: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface StrategyCandidateEvaluationData {
  evaluation_id: string;
  strategy_name: string;
  market_regime: string;
  suitability_score: number;
  is_eligible: boolean;
  estimated_max_profit: number;
  estimated_max_loss: number;
  risk_reward_ratio: number;
  breakeven_points: number[];
  selection_verdict: string;
  selection_reasons: string[];
  rejection_reasons: string[];
  legs: StrategyLegDetailData[];
}

export interface StrategyIntelligenceSummaryData {
  timestamp: string;
  cycle_id: string;
  market_regime: string;
  evaluated_strategies_count: number;
  selected_strategy?: StrategyCandidateEvaluationData;
  evaluated_candidates: StrategyCandidateEvaluationData[];
  no_trade_capital_preservation: boolean;
}

export interface TradeScoreBreakdownData {
  market_trend_score: number;
  liquidity_quality_score: number;
  volatility_fit_score: number;
  greeks_alignment_score: number;
  risk_reward_score: number;
}

export interface TradeScoreResultData {
  score_id: string;
  cycle_id: string;
  strategy_name: string;
  overall_score: number;
  breakdown: TradeScoreBreakdownData;
  passed_scoring_threshold: boolean;
  scoring_threshold: number;
  rejection_explanation?: string;
  ai_confidence_note: string;
}

export interface IntelligentPositionDetailData {
  position_id: string;
  trade_id: string;
  strategy_name: string;
  expiry_date: string;
  total_quantity: number;
  entry_premium: number;
  current_mark_price: number;
  unrealized_pnl: number;
  realized_pnl: number;
  net_pnl_after_charges: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  highest_unrealized_pnl: number;
  trailing_stop_active: boolean;
  trailing_stop_level?: number;
  stop_loss_value: number;
  target_value: number;
  status: string;
}

export interface AdaptiveExitDecisionData {
  decision_id: string;
  position_id: string;
  trade_id: string;
  strategy_name: string;
  should_exit: boolean;
  exit_trigger?: string;
  trigger_price: number;
  projected_exit_pnl: number;
  decision_rationale: string;
  market_data_quality: string;
  risk_override_applied: boolean;
}

export interface StrategyPerformanceDetailData {
  strategy_name: string;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate_pct: number;
  net_pnl: number;
  profit_factor: number;
}

export interface InstrumentPerformanceDetailData {
  option_type: string;
  total_legs: number;
  win_rate_pct: number;
  net_pnl: number;
}

export interface PerformanceIntelligenceReportData {
  snapshot_id: string;
  period_type: string;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate_pct: number;
  profit_factor: number;
  gross_profit: number;
  gross_loss: number;
  net_pnl: number;
  average_win: number;
  average_loss: number;
  win_loss_ratio: number;
  max_drawdown_pct: number;
  ce_breakdown: InstrumentPerformanceDetailData;
  pe_breakdown: InstrumentPerformanceDetailData;
  strategy_breakdowns: StrategyPerformanceDetailData[];
  report_summary: string;
  generated_at: string;
}

export interface Phase14MasterDashboardData {
  timestamp: string;
  market_regime: MarketRegimeData;
  options_analytics: OptionsAnalyticsSummaryData;
  strategy_intelligence: StrategyIntelligenceSummaryData;
  trade_scoring?: TradeScoreResultData;
  open_positions: IntelligentPositionDetailData[];
  recent_execution_events: any[];
  recent_exit_decisions: AdaptiveExitDecisionData[];
  performance_metrics: PerformanceIntelligenceReportData;
  phase13_risk_state: string;
  is_circuit_breaker_active: boolean;
}

// -------------------------------------------------------------------------
// NIFTY 50 Options Historical Backtesting Types (Phase 15)
// -------------------------------------------------------------------------

export interface HistoricalGapInterval {
  start_time: string;
  end_time: string;
  duration_minutes: number;
  gap_type: string;
  notes?: string;
}

export interface HistoricalDataCoverage {
  underlying_symbol: string;
  instrument_scope: string;
  available_start_date?: string;
  available_end_date?: string;
  total_snapshots: number;
  total_dates_available: number;
  unique_strikes_count: number;
  data_quality_score: number;
  data_quality_grade: string;
  has_greeks: boolean;
  lot_size_verified: number;
  missing_gaps_count: number;
  coverage_percentage: number;
  known_limitations: string[];
}

export interface HistoricalDataValidationResult {
  report_id: string;
  date_range_start: string;
  date_range_end: string;
  total_snapshots_evaluated: number;
  valid_snapshots_count: number;
  missing_snapshots_count: number;
  duplicate_snapshots_count: number;
  stale_quotes_count: number;
  unreliable_records_count: number;
  coverage_percentage: number;
  data_quality_grade: string;
  gap_intervals: HistoricalGapInterval[];
  findings: string[];
  is_sufficient_for_backtest: boolean;
}

export interface BacktestRunRequest {
  name: string;
  description?: string;
  start_date: string;
  end_date: string;
  initial_capital: number;
  lot_size: number;
  strategy_types: string[];
  slippage_model: string;
  base_slippage_pts: number;
  include_statutory_charges: boolean;
  simulated_latency_ms: number;
  enforce_phase13_risk: boolean;
  daily_loss_limit_pct: number;
  max_position_capital_pct: number;
  max_portfolio_delta: number;
}

export interface BacktestLegDetail {
  instrument_key: string;
  strike_price: number;
  option_type: string;
  expiry_date: string;
  side: string;
  entry_price: number;
  exit_price: number;
  quantity: number;
}

export interface BacktestTradeRecord {
  trade_id: string;
  run_id: string;
  strategy_type: string;
  underlying_symbol: string;
  entry_timestamp: string;
  exit_timestamp: string;
  holding_period_mins: number;
  legs: BacktestLegDetail[];
  lot_size: number;
  quantity_lots: number;
  entry_premium: number;
  exit_premium: number;
  gross_pnl: number;
  slippage: number;
  charges: number;
  net_pnl: number;
  exit_reason: string;
  is_win: boolean;
  risk_gates_passed: boolean;
  max_loss_breached: boolean;
  entry_spot?: number;
  exit_spot?: number;
  entry_regime?: string;
}

export interface BacktestEquityPoint {
  timestamp: string;
  equity: number;
  cash: number;
  drawdown_pct: number;
  drawdown_amount: number;
  peak_equity: number;
  open_positions_count: number;
}

export interface BacktestRunSummary {
  run_id: string;
  config_id: string;
  name: string;
  status: string;
  started_at: string;
  completed_at?: string;
  execution_duration_sec: number;
  initial_capital: number;
  final_capital: number;
  gross_pnl: number;
  net_pnl: number;
  total_charges: number;
  total_slippage_loss: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate_pct: number;
  profit_factor: number;
  average_win: number;
  average_loss: number;
  win_loss_ratio: number;
  max_drawdown_pct: number;
  max_drawdown_amount: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  avg_holding_period_mins: number;
  strategy_attribution: Record<string, any>;
  ce_vs_pe_attribution: Record<string, any>;
  expiry_attribution: Record<string, any>;
  regime_attribution: Record<string, any>;
  data_quality_score: number;
  snapshots_evaluated: number;
  data_warnings: string[];
}

export interface BacktestRunDetail {
  summary: BacktestRunSummary;
  trades: BacktestTradeRecord[];
  equity_curve: BacktestEquityPoint[];
}

export interface WalkForwardSplitResult {
  split_index: number;
  train_start: string;
  train_end: string;
  test_start: string;
  test_end: string;
  in_sample_trades: number;
  in_sample_win_rate: number;
  in_sample_profit_factor: number;
  in_sample_net_pnl: number;
  out_of_sample_trades: number;
  out_of_sample_win_rate: number;
  out_of_sample_profit_factor: number;
  out_of_sample_net_pnl: number;
  efficiency_ratio: number;
}

export interface WalkForwardRequest {
  name: string;
  strategy_type: string;
  start_date: string;
  end_date: string;
  in_sample_days: number;
  out_of_sample_days: number;
  step_days: number;
  initial_capital: number;
}

export interface WalkForwardResult {
  wf_id: string;
  name: string;
  strategy_type: string;
  total_splits: number;
  in_sample_win_rate: number;
  out_of_sample_win_rate: number;
  in_sample_profit_factor: number;
  out_of_sample_profit_factor: number;
  in_sample_net_pnl: number;
  out_of_sample_net_pnl: number;
  walk_forward_efficiency_ratio: number;
  is_robust: boolean;
  splits: WalkForwardSplitResult[];
  created_at: string;
}





// ==========================================
// NIFTY Options Workstation (Phase 16)
// ==========================================

export type WorkstationView =
  | 'overview'
  | 'option_chain'
  | 'market_intelligence'
  | 'strategy_research'
  | 'paper_trading'
  | 'risk_management'
  | 'historical_backtesting'
  | 'news_intelligence'
  | 'trade_journal'
  | 'system_health';

export interface WorkstationDashboardSummary {
  spot_price: number;
  spot_change: number;
  spot_pct_change: number;
  market_session_status: string;
  provider_name: string;
  provider_status: string;
  last_updated_timestamp: string;
  data_freshness_status: string;
  data_latency_seconds: number;
  upstox_auth_state?: string;
  connection_state?: string;
  data_source?: string;
  last_tick_timestamp?: string | null;
  data_freshness_seconds?: number | null;
  option_chain_timestamp?: string | null;
  valid_ce_contracts_count?: number;
  valid_pe_contracts_count?: number;
  current_expiry: string;
  atm_strike: number;
  pcr: number;
  max_pain: number;
  india_vix?: number | null;
  market_regime: string;
  volatility_regime: string;
  ai_trading_bias: string;
  ai_top_strategy?: string | null;
  paper_trading_status: string;
  active_paper_positions_count: number;
  available_paper_capital: number;
  used_margin: number;
  realized_pnl: number;
  unrealized_pnl: number;
  daily_drawdown_pct: number;
  risk_state: string;
  is_circuit_breaker_active: boolean;
  emergency_kill_switch_active: boolean;
  trading_universe: string;
  execution_mode: string;
  live_trading_enabled: boolean;
  generated_at: string;
}

export interface WorkstationAgentStatus {
  agent_id: string;
  agent_name: string;
  role: string;
  status: string;
  input_data_quality: string;
  last_execution_time: string;
  findings: string;
  confidence_pct: number;
  is_actionable: boolean;
  verdict: string;
  unavailable_reason?: string | null;
  metadata?: Record<string, any>;
}

export interface MultiAgentIntelligencePanel {
  timestamp: string;
  agents: WorkstationAgentStatus[];
  overall_consensus: string;
  overall_confidence_pct: number;
  risk_gate_override_active: boolean;
  risk_veto_applied: boolean;
  summary_verdict: string;
  recommended_action: string;
}

export interface WorkstationNotification {
  notification_id: string;
  timestamp: string;
  category: string;
  severity: string;
  title: string;
  message: string;
  source_subsystem: string;
  is_read: boolean;
  metadata?: Record<string, any>;
}

export interface WorkstationSubsystemStatus {
  subsystem_name: string;
  status: string;
  latency_ms: number;
  details: string;
  last_check_time: string;
}

export interface WorkstationSystemHealth {
  timestamp: string;
  overall_health: string;
  subsystems: WorkstationSubsystemStatus[];
  live_trading_locked: boolean;
  real_broker_routing_isolated: boolean;
  active_background_tasks: number;
  active_threads: number;
  memory_usage_mb: number;
  cpu_usage_pct: number;
  uptime_seconds: number;
}
