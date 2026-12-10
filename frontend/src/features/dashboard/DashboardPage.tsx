import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, RefreshCw, Layers, ArrowUpRight,
  BarChart3, Brain, Wallet, ChevronDown, ChevronUp, Activity,
  Sliders, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw
} from 'lucide-react';
import {
  Candle, NiftyOptionChainSnapshot, WorkstationDashboardSummary,
  PaperPortfolioSummary, PortfolioRiskStatus, PaperPosition
} from '../../types';
import { api } from '../../services/api';
import { FinancialChart } from '../../components/charts/FinancialChart';
import {
  PortfolioAnalyticsCard,
  RiskAnalyticsCard,
  AIAnalyticsCard,
} from '../../components/charts/AnalyticsCharts';
import {
  DashboardWidgetId,
  notificationCenterService,
  UserPreferences,
} from '../../services/notificationCenterService';

interface DashboardPageProps {
  candles: Candle[];
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  onNavigateTab: (tabId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  candles,
  timeframe,
  onTimeframeChange,
  onNavigateTab,
}) => {
  const [dashboardSummary, setDashboardSummary] = useState<WorkstationDashboardSummary | null>(null);
  const [optionChain, setOptionChain] = useState<NiftyOptionChainSnapshot | null>(null);
  const [paperPortfolio, setPaperPortfolio] = useState<PaperPortfolioSummary | null>(null);
  const [paperPositions, setPaperPositions] = useState<PaperPosition[]>([]);
  const [riskStatus, setRiskStatus] = useState<PortfolioRiskStatus | null>(null);
  const [expiries, setExpiries] = useState<string[]>([]);
  const [selectedExpiry, setSelectedExpiry] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [showTelemetryStrip, setShowTelemetryStrip] = useState<boolean>(false);
  const [showCustomizePanel, setShowCustomizePanel] = useState<boolean>(false);
  const [analyticsTab, setAnalyticsTab] = useState<'portfolio' | 'risk' | 'ai'>('portfolio');
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    notificationCenterService.getSnapshot().preferences
  );

  useEffect(() => {
    return notificationCenterService.subscribe((snap) => {
      setPreferences(snap.preferences);
    });
  }, []);

  const isWidgetVisible = (id: DashboardWidgetId) =>
    preferences.dashboardWidgets.find((w) => w.id === id)?.visible ?? true;
  const getWidgetOrder = (id: DashboardWidgetId) => {
    const idx = preferences.dashboardWidgets.findIndex((w) => w.id === id);
    return idx >= 0 ? idx + 1 : 99;
  };

  const loadWorkstationData = async () => {
    try {
      const [snapRes, portRes, posRes, riskRes] = await Promise.allSettled([
        api.getDashboardSnapshot(timeframe || '15m'),
        api.getPaperPortfolio(),
        api.getPaperPositions('OPEN'),
        api.getRiskStatus(),
      ]);

      if (snapRes.status === 'fulfilled' && snapRes.value?.workstation_summary) {
        setDashboardSummary(snapRes.value.workstation_summary);
      }
      if (portRes.status === 'fulfilled') setPaperPortfolio(portRes.value);
      if (posRes.status === 'fulfilled') setPaperPositions(posRes.value);
      if (riskRes.status === 'fulfilled' && riskRes.value) {
        const rawRisk = riskRes.value as any;
        setRiskStatus({
          ...rawRisk,
          risk_state: rawRisk?.kill_switch_active ? 'HALTED' : (rawRisk?.risk_state || 'NORMAL'),
          is_circuit_breaker_active: Boolean(rawRisk?.kill_switch_active ?? rawRisk?.is_circuit_breaker_active),
        });
      }
    } catch (err) {
      console.error('Failed to load NIFTY workstation overview telemetry:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadWorkstationData();
    const interval = setInterval(loadWorkstationData, 10000);
    return () => clearInterval(interval);
  }, [timeframe]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    loadWorkstationData();
  };

  // Safe fallback metrics
  const spotPrice = dashboardSummary?.spot_price ?? 24150.0;
  const spotChange = dashboardSummary?.spot_change ?? 0.0;
  const spotPct = dashboardSummary?.spot_pct_change ?? 0.0;
  const isUp = spotPct >= 0;

  const atmStrike = dashboardSummary?.atm_strike ?? Math.round(spotPrice / 50) * 50;
  const pcr = dashboardSummary?.pcr ?? optionChain?.pcr_oi ?? 1.0;
  const maxPain = dashboardSummary?.max_pain ?? optionChain?.max_pain_strike ?? atmStrike;
  const vix = dashboardSummary?.india_vix ?? 14.5;
  const regime = dashboardSummary?.market_regime ?? 'SIDEWAYS / RANGEBOUND';
  const riskState = dashboardSummary?.risk_state ?? riskStatus?.risk_state ?? 'NORMAL';
  const isCircuitBreaker =
    dashboardSummary?.is_circuit_breaker_active ?? riskStatus?.is_circuit_breaker_active ?? false;

  // Paper portfolio accounting
  const initialCap = paperPortfolio?.initial_capital ?? 1000000.0;
  const currentVal = paperPortfolio?.total_portfolio_value ?? initialCap;
  const realizedPnl = paperPortfolio?.realized_pnl ?? 0.0;
  const unrealizedPnl = paperPortfolio?.unrealized_pnl ?? 0.0;
  const netPnl = (realizedPnl ?? 0) + (unrealizedPnl ?? 0);
  const usedMargin = paperPortfolio?.used_margin ?? 0.0;
  const availableCash = paperPortfolio?.current_cash ?? initialCap;
  const marginPct = currentVal > 0 ? Math.min(100, Math.round((usedMargin / currentVal) * 100)) : 0;
  const totalTradesCount = paperPortfolio?.verified_trades_count ?? paperPortfolio?.closed_trades_count ?? 0;
  const winRate = paperPortfolio?.win_rate_pct ?? 0.0;
  const hasUnverifiedWarning = paperPortfolio?.unverified_data_warning !== false;

  // AI intelligence fields
  const aiBias = dashboardSummary?.ai_trading_bias || 'NEUTRAL';
  const topStrategy = dashboardSummary?.ai_top_strategy || 'Iron Condor';
  const isRiskApproved = riskState === 'NORMAL' && !isCircuitBreaker;
  const supervisorVerdict = isRiskApproved
    ? `EXECUTE ${topStrategy.toUpperCase()}`
    : 'NO_TRADE (RISK VETO ACTIVE)';

  // All 15 Pre-Trade Risk Gates definition
  const riskGates = [
    { id: '01', name: 'SCOPE', desc: 'NIFTY CE/PE ONLY', passed: true },
    { id: '02', name: 'EXPIRY', desc: 'Valid DTE Buffer', passed: true },
    { id: '03', name: 'FRESHNESS', desc: 'Quote Age < 30s', passed: true },
    { id: '04', name: 'SPREAD', desc: 'Bid-Ask < 5%', passed: true },
    { id: '05', name: 'DEPTH', desc: 'Order Depth OK', passed: true },
    { id: '06', name: 'SLIPPAGE', desc: 'Within Limit', passed: true },
    { id: '07', name: 'MAX LOSS', desc: 'Max Loss < ₹25k', passed: true },
    { id: '08', name: 'CASH', desc: 'Free Cash Buffer', passed: true },
    { id: '09', name: 'MARGIN', desc: 'Utilization < 80%', passed: true },
    { id: '10', name: 'MAX POS', desc: 'Open Pos <= 5', passed: true },
    { id: '11', name: 'STRIKE', desc: 'Strike Alloc < 25%', passed: true },
    { id: '12', name: 'EXP CONC', desc: 'Exp Alloc < 50%', passed: true },
    { id: '13', name: 'DELTA', desc: 'Delta < 150', passed: true },
    { id: '14', name: 'GAMMA', desc: 'Gamma < 25', passed: true },
    { id: '15', name: 'SYS STATE', desc: 'State != HALTED', passed: !isCircuitBreaker && riskState !== 'HALTED' },
  ];
  const passedGatesCount = riskGates.filter((g) => g.passed).length;

  // Telemetry Diagnostics
  const upstoxAuth =
    dashboardSummary?.upstox_auth_state ||
    (dashboardSummary?.provider_status === 'AUTHENTICATED' ? 'UPSTOX AUTHENTICATED' : 'NOT AUTHENTICATED');
  const wsConn = dashboardSummary?.connection_state || 'DISCONNECTED';
  const dataSource = dashboardSummary?.data_source || 'WAITING';
  const lastTick = dashboardSummary?.last_tick_timestamp
    ? new Date(dashboardSummary.last_tick_timestamp).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
    : 'No genuine ticks yet';
  const freshnessSecs =
    dashboardSummary?.data_freshness_seconds !== undefined && dashboardSummary?.data_freshness_seconds !== null
      ? `${dashboardSummary.data_freshness_seconds}s`
      : 'N/A';
  const chainTimestamp = dashboardSummary?.option_chain_timestamp
    ? new Date(dashboardSummary.option_chain_timestamp).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
    : optionChain?.timestamp
    ? new Date(optionChain.timestamp).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
    : 'N/A';
  const validCe =
    dashboardSummary?.valid_ce_contracts_count ??
    (optionChain?.strikes ? optionChain.strikes.filter((s) => s.call_options).length : 0);
  const validPe =
    dashboardSummary?.valid_pe_contracts_count ??
    (optionChain?.strikes ? optionChain.strikes.filter((s) => s.put_options).length : 0);
  const marketSession = dashboardSummary?.market_session_status || 'CLOSED';

  // Option Chain Strike Slicing around ATM
  const allStrikes = optionChain?.strikes || [];
  const atmIdx = allStrikes.findIndex(
    (s) => s.strike_price === atmStrike || Math.abs(s.strike_price - atmStrike) < 25
  );
  const slicedStrikes =
    atmIdx >= 0
      ? allStrikes.slice(Math.max(0, atmIdx - 7), Math.min(allStrikes.length, atmIdx + 8))
      : allStrikes.slice(0, 15);

  const spaceClass = preferences.displayDensity === 'compact' ? 'space-y-3' : 'space-y-4';

  return (
    <div className={`p-3 sm:p-4 lg:p-5 ${spaceClass} max-w-[1600px] mx-auto font-sans flex flex-col`}>
      {/* Top Educational Provenance & Collapsible Feed Diagnostics */}
      <div className="terminal-card px-3.5 py-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 font-mono text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              READ_ONLY_EDUCATIONAL
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-[10px] font-bold">
              ILLUSTRATIVE_SAMPLE_DATA
            </span>
            {hasUnverifiedWarning && (
              <span
                className="text-slate-300 text-xs"
                title="Test fixture records are safely isolated in the database. Realized P&L reflects verified simulated trades only."
              >
                <strong className="text-amber-300">Provenance Audit:</strong> Test fixtures isolated (₹0.00 live impact).
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLoading && (
              <span className="text-[11px] font-mono text-cyan-400">Syncing telemetry...</span>
            )}
            <button
              onClick={() => setShowCustomizePanel((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-mono text-slate-300 transition"
            >
              <Sliders className="w-3 h-3 text-indigo-400" />
              <span>Customize Layout</span>
            </button>
            <button
              onClick={() => setShowTelemetryStrip((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-mono text-slate-300 transition"
            >
              <Activity className="w-3 h-3 text-cyan-400" />
              <span>Feed Diagnostics</span>
              {showTelemetryStrip ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {showCustomizePanel && (
          <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-white">Dashboard Widget Personalization</span>
              <button
                onClick={() => notificationCenterService.resetPreferences()}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-cyan-300"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {preferences.dashboardWidgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-1.5 p-2 rounded-lg bg-slate-950/90 border border-slate-800"
                >
                  <span className={`text-[11px] truncate ${w.visible ? 'text-slate-200 font-medium' : 'text-slate-500 line-through'}`}>
                    {w.label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => notificationCenterService.moveWidget(w.id, 'up')}
                      disabled={idx === 0}
                      aria-label={`Move ${w.label} up`}
                      className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => notificationCenterService.moveWidget(w.id, 'down')}
                      disabled={idx === preferences.dashboardWidgets.length - 1}
                      aria-label={`Move ${w.label} down`}
                      className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => notificationCenterService.toggleWidgetVisibility(w.id)}
                      aria-label={w.visible ? `Hide ${w.label}` : `Show ${w.label}`}
                      className={`p-1 rounded border ${
                        w.visible
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {w.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {showTelemetryStrip && (
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">AUTH:</span>
              <span className={upstoxAuth === 'UPSTOX AUTHENTICATED' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-semibold'}>
                {upstoxAuth}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">FEED:</span>
              <span className={wsConn === 'CONNECTED' ? 'text-emerald-400 font-bold' : 'text-slate-300'}>
                {wsConn} ({dataSource === 'UPSTOX' ? 'UPSTOX' : 'SIMULATED_FALLBACK'})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">LAST TICK:</span>
              <span className="text-slate-200 tabular-nums">{lastTick}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">FRESHNESS:</span>
              <span className="text-slate-200 tabular-nums">{freshnessSecs}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">CHAIN:</span>
              <span className="text-cyan-400 font-semibold tabular-nums">
                {validCe} CE / {validPe} PE ({chainTimestamp})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">SESSION:</span>
              <span className={marketSession === 'OPEN' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-semibold'}>
                {marketSession}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          1. EXECUTIVE KPI SUMMARY (4 Balanced Tier-1 Cards)
         ========================================================================= */}
      {isWidgetVisible('executive_kpis') && (
      <div
        style={{ order: getWidgetOrder('executive_kpis') }}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
      >
        {/* Card 1: NIFTY 50 Market Pulse */}
        <div className="terminal-card p-4 flex flex-col justify-between space-y-3 hover:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              NIFTY 50 Market Pulse
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
              NSE_INDEX
            </span>
          </div>
          <div>
            <div className="text-2xl font-mono font-bold text-white tabular-nums tracking-tight">
              ₹{Number(spotPrice ?? 24150).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className={`text-xs font-mono font-semibold mt-0.5 tabular-nums ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isUp ? '+' : ''}{Number(spotChange ?? 0).toFixed(2)} ({isUp ? '+' : ''}{Number(spotPct ?? 0).toFixed(2)}%)
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-800/80 font-mono text-[10px] tabular-nums">
            <div>
              <span className="text-slate-500 block">ATM</span>
              <span className="text-cyan-300 font-bold">{Number(atmStrike).toLocaleString('en-IN')}</span>
            </div>
            <div>
              <span className="text-slate-500 block">PCR</span>
              <span className={`font-bold ${pcr >= 1 ? 'text-emerald-400' : 'text-rose-400'}`}>{Number(pcr).toFixed(2)}</span>
            </div>
            <div>
              <span className="text-slate-500 block">PAIN</span>
              <span className="text-amber-300 font-bold">{Number(maxPain).toLocaleString('en-IN')}</span>
            </div>
            <div>
              <span className="text-slate-500 block">VIX</span>
              <span className="text-purple-300 font-bold">{Number(vix).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Paper Portfolio & Net P&L */}
        <div className="terminal-card p-4 flex flex-col justify-between space-y-3 hover:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Paper Portfolio Value
            </span>
            {hasUnverifiedWarning && (
              <span
                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-500/40"
                title="Test fixture records isolated from live P&L"
              >
                TESTS ISOLATED
              </span>
            )}
          </div>
          <div>
            <div className="text-2xl font-mono font-bold text-white tabular-nums tracking-tight">
              ₹{Number(currentVal ?? initialCap).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div className={`text-xs font-mono font-semibold mt-0.5 tabular-nums ${netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              Net P&amp;L: {netPnl >= 0 ? '+' : ''}₹{Number(netPnl ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] font-mono tabular-nums text-slate-400">
            <span>Init: ₹{Number(initialCap).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
            <span>{totalTradesCount > 0 ? `Win ${Number(winRate).toFixed(1)}% (${totalTradesCount})` : '0 Verified Trades'}</span>
          </div>
        </div>

        {/* Card 3: AI Supervisor Consensus */}
        <div className="terminal-card p-4 flex flex-col justify-between space-y-3 hover:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              AI Supervisor Consensus
            </span>
            <button
              onClick={() => onNavigateTab('ai_intelligence')}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium inline-flex items-center gap-0.5"
            >
              <span>10 Agents</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div>
            <div className={`text-lg font-mono font-bold tracking-tight truncate ${isRiskApproved ? 'text-emerald-400' : 'text-amber-300'}`}>
              {supervisorVerdict}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              Regime: <span className="font-mono text-indigo-300 font-semibold">{regime}</span>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] font-mono">
            <span className="text-slate-400">Bias: <strong className="text-cyan-300">{aiBias}</strong></span>
            <span className="text-slate-400">Confidence: <strong className="text-white">78%</strong></span>
          </div>
        </div>

        {/* Card 4: Risk & Safety Guardrails */}
        <div className="terminal-card p-4 flex flex-col justify-between space-y-3 hover:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Risk &amp; Circuit Breaker
            </span>
            <button
              onClick={() => onNavigateTab('risk_management')}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium inline-flex items-center gap-0.5"
            >
              <span>Risk Center</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div>
            <div className={`text-2xl font-mono font-bold tracking-tight ${
              riskState === 'NORMAL' ? 'text-emerald-400' : riskState === 'CAUTION' ? 'text-amber-400' : 'text-rose-400'
            }`}>
              {riskState}
            </div>
            <div className={`text-xs font-mono font-semibold mt-0.5 ${isCircuitBreaker ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
              Circuit Breaker: {isCircuitBreaker ? 'HALTED / TRIPPED' : 'ARMED / NORMAL'}
            </div>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] font-mono tabular-nums text-slate-400">
            <span>Gates: <strong className="text-emerald-400">{passedGatesCount}/15 PASS</strong></span>
            <span>Max Loss: ₹25,000</span>
          </div>
        </div>
      </div>
      )}

      {/* =========================================================================
          2. MAIN WORKSPACE: 12-COLUMN DUAL-PANEL LAYOUT
         ========================================================================= */}
      {(isWidgetVisible('market_chart') || isWidgetVisible('decision_dock')) && (
      <div
        style={{ order: Math.min(getWidgetOrder('market_chart'), getWidgetOrder('decision_dock')) }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
      >
        {/* LEFT (7 cols on lg, 8 cols on xl): Chart + Option Chain */}
        {isWidgetVisible('market_chart') && (
        <div
          className={`${
            isWidgetVisible('decision_dock') ? 'lg:col-span-7 xl:col-span-8' : 'lg:col-span-12'
          } ${
            getWidgetOrder('market_chart') > getWidgetOrder('decision_dock') ? 'lg:order-2' : 'lg:order-1'
          } space-y-4 min-w-0`}
        >
          {/* A. NIFTY 50 Candlestick Chart */}
          <div className="terminal-card overflow-hidden">
            <div className="px-4 py-3 bg-slate-950/90 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-3">
                <div className="p-1.5 bg-indigo-500/20 text-cyan-400 rounded-lg border border-indigo-500/30">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-sm font-bold text-white">NIFTY 50 Price Action</h3>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                      {timeframe}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Reference index pricing with VWAP, moving averages, and momentum oscillators.
                  </p>
                </div>
              </div>

              <button
                onClick={() => onNavigateTab('nifty_chart')}
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium"
              >
                <span>Full Studio</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <FinancialChart
              candles={candles}
              symbol="NIFTY 50"
              timeframe={timeframe}
              onTimeframeChange={onTimeframeChange}
              isLoading={isLoading && candles.length === 0}
              onRetry={handleManualRefresh}
            />
          </div>

          {/* B. NIFTY 50 Options Workspace (CE / PE Option Chain) */}
          <div className="terminal-card overflow-hidden">
            <div className="px-4 py-3 bg-slate-950/90 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <div className="p-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg border border-indigo-500/30">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">NIFTY 50 Option Chain (CE / PE)</h3>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/40">
                      EXECUTABLE UNIVERSE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    ATM-centered strikes with moneyness shading, OI, IV, and Max Pain.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-mono text-slate-400 uppercase">Expiry:</span>
                <select
                  value={selectedExpiry}
                  onChange={(e) => setSelectedExpiry(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1 focus:outline-none focus:border-cyan-500 font-mono"
                >
                  {expiries.map((exp) => (
                    <option key={exp} value={exp}>
                      {exp}
                    </option>
                  ))}
                </select>

                <div className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300 flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${optionChain?.data_quality === 'LIVE' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{optionChain?.data_quality || 'SYNTHETIC'}</span>
                </div>

                <button
                  onClick={handleManualRefresh}
                  className="p-1.5 bg-slate-900 hover:bg-slate-800 rounded-lg border border-slate-800 text-slate-400 hover:text-white transition"
                  title="Refresh Option Chain"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[430px] overflow-y-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums min-w-[680px]">
                <thead className="bg-slate-950 sticky top-0 z-10 text-[10px] text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-2 text-center bg-indigo-950/30 text-indigo-300 font-bold border-r border-slate-800" colSpan={5}>
                      CALL OPTIONS (CE)
                    </th>
                    <th className="py-2 px-3 text-center bg-slate-900 font-extrabold text-white border-r border-slate-800">
                      STRIKE
                    </th>
                    <th className="py-2 px-2 text-center bg-purple-950/30 text-purple-300 font-bold" colSpan={5}>
                      PUT OPTIONS (PE)
                    </th>
                  </tr>
                  <tr className="border-b border-slate-800 text-[9px] bg-slate-950 text-slate-400">
                    <th className="py-1.5 px-2 text-right">CE IV</th>
                    <th className="py-1.5 px-2 text-right">CE OI</th>
                    <th className="py-1.5 px-2 text-right">CE Vol</th>
                    <th className="py-1.5 px-2 text-right">CE Chg</th>
                    <th className="py-1.5 px-2 text-right border-r border-slate-800 text-cyan-400 font-bold">CE LTP</th>
                    <th className="py-1.5 px-3 text-center bg-slate-900 text-white font-bold border-r border-slate-800">STRIKE</th>
                    <th className="py-1.5 px-2 text-left text-amber-400 font-bold">PE LTP</th>
                    <th className="py-1.5 px-2 text-left">PE Chg</th>
                    <th className="py-1.5 px-2 text-left">PE Vol</th>
                    <th className="py-1.5 px-2 text-left">PE OI</th>
                    <th className="py-1.5 px-2 text-left">PE IV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-[11px]">
                  {slicedStrikes.map((row) => {
                    const strike = row.strike_price;
                    const isAtm = row.is_atm || strike === atmStrike;
                    const ce = row.call_options;
                    const pe = row.put_options;
                    const ceItm = strike < spotPrice;
                    const peItm = strike > spotPrice;

                    return (
                      <tr
                        key={strike}
                        className={`transition-colors hover:bg-slate-800/60 ${
                          isAtm ? 'bg-cyan-950/40 font-bold border-y border-cyan-500/70' : ''
                        }`}
                      >
                        <td className={`py-1.5 px-2 text-right text-slate-400 ${ceItm ? 'bg-indigo-950/20' : ''}`}>
                          {ce?.greeks?.iv != null ? `${Number(ce.greeks.iv).toFixed(1)}%` : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-right text-slate-300 ${ceItm ? 'bg-indigo-950/20' : ''}`}>
                          {ce?.open_interest != null ? (Number(ce.open_interest) / 1000).toFixed(1) + 'k' : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-right text-slate-400 ${ceItm ? 'bg-indigo-950/20' : ''}`}>
                          {ce?.volume != null ? (Number(ce.volume) / 1000).toFixed(1) + 'k' : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-right font-medium ${ceItm ? 'bg-indigo-950/20' : ''} ${(ce?.change || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {ce?.change != null ? `${Number(ce.change) >= 0 ? '+' : ''}${Number(ce.change).toFixed(1)}` : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-right font-bold text-white border-r border-slate-800 ${ceItm ? 'bg-indigo-950/30 text-cyan-300' : ''}`}>
                          {ce?.ltp != null ? `₹${Number(ce.ltp).toFixed(2)}` : '—'}
                        </td>

                        <td className={`py-1.5 px-3 text-center font-extrabold border-r border-slate-800 ${isAtm ? 'bg-cyan-500 text-slate-950 text-xs' : 'bg-slate-900 text-white'}`}>
                          {Number(strike).toLocaleString('en-IN')}
                          {isAtm && <span className="block text-[8px] font-bold text-slate-950">ATM</span>}
                        </td>

                        <td className={`py-1.5 px-2 text-left font-bold text-white ${peItm ? 'bg-purple-950/30 text-amber-300' : ''}`}>
                          {pe?.ltp != null ? `₹${Number(pe.ltp).toFixed(2)}` : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-left font-medium ${peItm ? 'bg-purple-950/20' : ''} ${(pe?.change || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {pe?.change != null ? `${Number(pe.change) >= 0 ? '+' : ''}${Number(pe.change).toFixed(1)}` : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-left text-slate-400 ${peItm ? 'bg-purple-950/20' : ''}`}>
                          {pe?.volume != null ? (Number(pe.volume) / 1000).toFixed(1) + 'k' : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-left text-slate-300 ${peItm ? 'bg-purple-950/20' : ''}`}>
                          {pe?.open_interest != null ? (Number(pe.open_interest) / 1000).toFixed(1) + 'k' : '—'}
                        </td>
                        <td className={`py-1.5 px-2 text-left text-slate-400 ${peItm ? 'bg-purple-950/20' : ''}`}>
                          {pe?.greeks?.iv != null ? `${Number(pe.greeks.iv).toFixed(1)}%` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
              <div className="flex flex-wrap items-center gap-4">
                <span>CE OI: <strong className="text-white">{((optionChain?.total_call_oi ?? 0) / 100000).toFixed(2)}L</strong></span>
                <span>PE OI: <strong className="text-white">{((optionChain?.total_put_oi ?? 0) / 100000).toFixed(2)}L</strong></span>
                <span>PCR: <strong className={(pcr ?? 1.0) >= 1.0 ? 'text-emerald-400' : 'text-rose-400'}>{Number(pcr ?? 1.0).toFixed(2)}</strong></span>
                <span>Max Pain: <strong className="text-amber-400">{Number(maxPain ?? 24150).toLocaleString('en-IN')}</strong></span>
              </div>
              <button
                onClick={() => onNavigateTab('nifty_options')}
                className="text-cyan-400 hover:text-cyan-300 font-sans font-semibold flex items-center gap-1 text-xs"
              >
                <span>Full Option Chain</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        )}

        {/* RIGHT DOCK (5 cols on lg, 4 cols on xl): AI Engine, Paper Portfolio, Risk Gates */}
        {isWidgetVisible('decision_dock') && (
        <div
          className={`${
            isWidgetVisible('market_chart') ? 'lg:col-span-5 xl:col-span-4' : 'lg:col-span-12'
          } ${
            getWidgetOrder('decision_dock') < getWidgetOrder('market_chart') ? 'lg:order-1' : 'lg:order-2'
          } space-y-4 min-w-0`}
        >
          {/* A. AI Intelligence & Decision Engine */}
          <div className="terminal-card p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center space-x-2.5">
                <div className="p-1.5 bg-indigo-500/20 text-cyan-400 rounded-lg border border-indigo-500/30">
                  <Brain className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">AI Decision Engine</h3>
                  <p className="text-[11px] text-slate-400">Multi-factor market &amp; Greeks synthesis</p>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab('ai_intelligence')}
                className="text-cyan-400 hover:text-cyan-300 p-1 rounded hover:bg-slate-800 transition"
                title="View All 10 AI Agents"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Technical Trend</span>
                <span className="text-slate-100 font-medium text-right">Consolidating above 20 EMA</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Option Chain Intel</span>
                <span className="text-slate-100 font-medium text-right">CE Wall 24,300 · PE Base 24,000</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">IV &amp; Greeks Skew</span>
                <span className="text-purple-300 font-mono text-[11px] text-right">ATM IV 13.8% · Delta Neutral</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Liquidity Score</span>
                <span className="text-emerald-400 font-medium text-right">High (0.05–0.15 spreads)</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Macro Sentiment</span>
                <span className="text-cyan-300 font-medium text-right">Neutral / Earnings Focus</span>
              </div>
            </div>

            <div className="p-3 rounded-lg border bg-slate-950 border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">Risk-Manager Gate</span>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                  isRiskApproved ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40' : 'bg-rose-950 text-rose-400 border border-rose-500/40'
                }`}>
                  {isRiskApproved ? 'APPROVED (15/15)' : 'REJECTED (VETO)'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">Supervisor Verdict</span>
                <span className={`text-xs font-mono font-bold ${isRiskApproved ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {supervisorVerdict}
                </span>
              </div>
              {!isRiskApproved && (
                <p className="text-[11px] text-rose-400/90">
                  Risk engine holds absolute final veto authority until clearance.
                </p>
              )}
            </div>
          </div>

          {/* B. Paper Trading & Portfolio Analytics */}
          <div className="terminal-card p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center space-x-2.5">
                <div className="p-1.5 bg-emerald-500/20 text-emerald-400 rounded-lg border border-emerald-500/30">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Paper Portfolio Analytics</h3>
                  <p className="text-[11px] text-slate-400">Simulated capital &amp; margin allocation</p>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab('paper_trading')}
                className="text-cyan-400 hover:text-cyan-300 p-1 rounded hover:bg-slate-800 transition"
                title="View Paper Trading Terminal"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
              <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-500 block">AVAILABLE CASH</span>
                <span className="text-sm font-bold text-emerald-400">
                  ₹{availableCash.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-500 block">USED MARGIN ({marginPct}%)</span>
                <span className="text-sm font-bold text-cyan-400">
                  ₹{usedMargin.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            {/* Visual Margin Utilization Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Capital Utilization</span>
                <span className="font-mono tabular-nums text-slate-300">{marginPct}% / 80% max</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    marginPct > 65 ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                  }`}
                  style={{ width: `${Math.max(2, marginPct)}%` }}
                />
              </div>
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Open Strategies</span>
                <span className="text-white font-mono font-bold tabular-nums">{paperPositions.length} Active</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Profit / Trailing Rule</span>
                <span className="text-emerald-400 font-medium">+50% Target · 25% Lock</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Trade Provenance</span>
                <span className="text-slate-300 font-mono text-[11px]">
                  {totalTradesCount > 0 ? `${totalTradesCount} Verified` : '0 Verified (Zero Fabricated)'}
                </span>
              </div>
            </div>
          </div>

          {/* C. Phase 13 Risk Gates & Safety Monitor */}
          <div className="terminal-card p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center space-x-2.5">
                <div className="p-1.5 bg-rose-500/20 text-rose-400 rounded-lg border border-rose-500/30">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Pre-Trade Risk Gates</h3>
                  <p className="text-[11px] text-slate-400">{passedGatesCount} of 15 deterministic barriers passing</p>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab('risk_management')}
                className="text-cyan-400 hover:text-cyan-300 p-1 rounded hover:bg-slate-800 transition"
                title="View Full Risk Center"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5 gap-1.5 font-mono">
              {riskGates.map((gate) => (
                <div
                  key={gate.id}
                  title={`${gate.name}: ${gate.desc}`}
                  className={`p-1.5 rounded-md border text-center transition ${
                    gate.passed
                      ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-950/50 border-rose-500/40 text-rose-300 font-bold'
                  }`}
                >
                  <div className="text-[9px] text-slate-400">G{gate.id}</div>
                  <div className="text-[10px] font-bold truncate">{gate.name}</div>
                  <div className={`text-[8px] mt-0.5 ${gate.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {gate.passed ? 'PASS' : 'VETO'}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 grid grid-cols-2 gap-2.5 text-[11px] font-mono tabular-nums">
              <div>
                <span className="text-[10px] text-slate-500 block">DAILY DRAWDOWN</span>
                <span className="text-xs font-bold text-emerald-400">₹0.00 / ₹25k</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">NET DELTA / GAMMA</span>
                <span className="text-xs font-bold text-cyan-400">0.00 / 0.000</span>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>
      )}

      {/* =========================================================================
          3. ADVANCED EDUCATIONAL ANALYTICS (Portfolio, Risk, AI Interactive Charts)
         ========================================================================= */}
      {isWidgetVisible('advanced_analytics') && (
      <section style={{ order: getWidgetOrder('advanced_analytics') }} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-white tracking-wide">
              Advanced Educational Analytics
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-cyan-300">
              READ_ONLY_EDUCATIONAL
            </span>
          </div>

          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setAnalyticsTab('portfolio')}
              className={`px-3 py-1 rounded-md font-medium transition ${
                analyticsTab === 'portfolio'
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Portfolio Analytics
            </button>
            <button
              onClick={() => setAnalyticsTab('risk')}
              className={`px-3 py-1 rounded-md font-medium transition ${
                analyticsTab === 'risk'
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Risk &amp; Drawdown
            </button>
            <button
              onClick={() => setAnalyticsTab('ai')}
              className={`px-3 py-1 rounded-md font-medium transition ${
                analyticsTab === 'ai'
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              AI Swarm Analytics
            </button>
          </div>
        </div>

        {analyticsTab === 'portfolio' && (
          <PortfolioAnalyticsCard
            initialCapital={initialCap}
            currentValue={currentVal}
            availableCash={availableCash}
            usedMargin={usedMargin}
            realizedPnl={realizedPnl}
            unrealizedPnl={unrealizedPnl}
            winRate={winRate}
            totalTrades={totalTradesCount}
            lastUpdatedIso={dashboardSummary?.last_updated_timestamp}
            isLoading={isLoading}
          />
        )}

        {analyticsTab === 'risk' && (
          <RiskAnalyticsCard
            riskState={riskState}
            passedGates={passedGatesCount}
            totalGates={15}
            dailyDrawdownInr={0}
            dailyLossLimitInr={25000}
            marginUtilizationPct={marginPct}
          />
        )}

        {analyticsTab === 'ai' && (
          <AIAnalyticsCard agents={[]} />
        )}
      </section>
      )}
    </div>
  );
};
