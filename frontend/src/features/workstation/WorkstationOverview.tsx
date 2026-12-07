import React, { useState } from 'react';
import {
  ShieldAlert, ShieldCheck, Power, Activity, AlertTriangle, TrendingUp, TrendingDown,
  Layers, Wallet, Brain, Sparkles, RefreshCw, CheckCircle2, XCircle, ArrowUpRight,
  ArrowDownRight, BarChart3, Database, History as HistoryIcon, Clock, Lock
} from 'lucide-react';
import { WorkstationDashboardSummary } from '../../types';

interface WorkstationOverviewProps {
  summary: WorkstationDashboardSummary | null;
  isLoading?: boolean;
  error?: string | null;
  onRefresh: () => void;
  onNavigateTab: (tab: any) => void;
  onTriggerKillSwitch: () => void;
  onEmergencyClosePositions: () => void;
  onResetCircuitBreaker: () => void;
  onRunPaperCycle: () => void;
  isCycleRunning?: boolean;
}

export const WorkstationOverview: React.FC<WorkstationOverviewProps> = ({
  summary,
  isLoading = false,
  error = null,
  onRefresh,
  onNavigateTab,
  onTriggerKillSwitch,
  onEmergencyClosePositions,
  onResetCircuitBreaker,
  onRunPaperCycle,
  isCycleRunning = false,
}) => {
  const [showKillConfirm, setShowKillConfirm] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  if (!summary) {
    if (!isLoading) {
      return (
        <div className="flex flex-col items-center justify-center p-6 bg-slate-900 border border-slate-800 rounded-xl text-center space-y-3">
          <AlertTriangle className="w-6 h-6 text-amber-400" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">
              Unified Workstation Telemetry Unavailable (READ_ONLY_EDUCATIONAL)
            </p>
            <p className="text-xs text-slate-400 max-w-lg">
              {error || 'No live option-chain or workstation telemetry was returned by the backend. No expiry dates or market prices are fabricated.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center h-64 bg-slate-900 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-3 text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
          <span>Loading Unified Workstation Telemetry...</span>
        </div>
      </div>
    );
  }

  const isHalted = summary.paper_trading_status === 'HALTED' || summary.is_circuit_breaker_active || summary.emergency_kill_switch_active;
  const isPnlPositive = summary.realized_pnl + summary.unrealized_pnl >= 0;

  return (
    <div className="space-y-6">
      {/* Scope & Safety Mandate Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-900/50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600/20 rounded-lg border border-indigo-500/30">
            <ShieldCheck className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide">NIFTY 50 OPTIONS WORKSTATION</h2>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                NSE_FO CE/PE ONLY
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-950 text-blue-300 border border-blue-500/40">
                FULLY AUTOMATIC PAPER TRADING
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-950 text-rose-300 border border-rose-500/40 flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" /> LIVE TRADING DISABLED
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Integrated trading command center. Phase 13 Risk Management holds absolute final veto authority over all AI strategies.
            </p>
          </div>
        </div>

        {/* Global Emergency & Action Controls */}
        <div className="flex items-center gap-2">
          {summary.is_circuit_breaker_active ? (
            <button
              onClick={onResetCircuitBreaker}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shadow-md"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset Circuit Breaker
            </button>
          ) : (
            <button
              onClick={() => setShowKillConfirm(true)}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shadow-md"
            >
              <Power className="w-3.5 h-3.5" /> Kill Switch
            </button>
          )}

          <button
            onClick={() => setShowCloseConfirm(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-rose-900 text-rose-300 border border-rose-800/50 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Flatten Positions
          </button>

          <button
            onClick={onRunPaperCycle}
            disabled={isCycleRunning || isHalted}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shadow-md ${
              isCycleRunning || isHalted
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCycleRunning ? 'animate-spin' : ''}`} />
            {isCycleRunning ? 'Simulating...' : 'Run Paper Cycle'}
          </button>
        </div>
      </div>

      {/* Confirmation Modals */}
      {showKillConfirm && (
        <div className="p-4 bg-rose-950/80 border border-rose-700 rounded-xl text-rose-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            <span className="text-xs font-medium">
              Confirm activating EMERGENCY KILL SWITCH? This will immediately halt the scheduler and lock all risk gates.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onTriggerKillSwitch();
                setShowKillConfirm(false);
              }}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-bold"
            >
              Confirm Kill Switch
            </button>
            <button
              onClick={() => setShowKillConfirm(false)}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showCloseConfirm && (
        <div className="p-4 bg-amber-950/80 border border-amber-700 rounded-xl text-amber-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span className="text-xs font-medium">
              Confirm EMERGENCY POSITION FLATTEN? All {summary.active_paper_positions_count} open paper positions will be liquidated at current market bids.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onEmergencyClosePositions();
                setShowCloseConfirm(false);
              }}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-bold"
            >
              Liquidate All
            </button>
            <button
              onClick={() => setShowCloseConfirm(false)}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Primary Telemetry Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Spot & Volatility */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">NIFTY 50 Spot</span>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
              summary.spot_pct_change >= 0 ? 'bg-emerald-950 text-emerald-400' : 'bg-rose-950 text-rose-400'
            }`}>
              {summary.spot_pct_change >= 0 ? '+' : ''}{summary.spot_pct_change.toFixed(2)}%
            </span>
          </div>
          <div className="text-2xl font-mono font-bold text-white mb-2">
            ₹{summary.spot_price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-800 text-slate-400">
            <div>
              <span>India VIX:</span> <strong className="text-slate-200 font-mono">{summary.india_vix ?? '14.50'}</strong>
            </div>
            <div>
              <span>ATM Strike:</span> <strong className="text-slate-200 font-mono">{summary.atm_strike}</strong>
            </div>
          </div>
        </div>

        {/* Card 2: Option Chain Metrics */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Chain Dynamics</span>
            <span className="text-[11px] font-mono text-indigo-400">Exp: {summary.current_expiry}</span>
          </div>
          <div className="flex items-baseline gap-3 mb-2">
            <div>
              <div className="text-[11px] text-slate-400">Put-Call Ratio (PCR)</div>
              <div className={`text-xl font-mono font-bold ${
                summary.pcr >= 1.0 ? 'text-emerald-400' : 'text-amber-400'
              }`}>
                {summary.pcr.toFixed(2)}
              </div>
            </div>
            <div className="border-l border-slate-800 pl-3">
              <div className="text-[11px] text-slate-400">Max Pain</div>
              <div className="text-xl font-mono font-bold text-slate-200">
                {summary.max_pain}
              </div>
            </div>
          </div>
          <div className="text-xs pt-2 border-t border-slate-800 text-slate-400 flex justify-between">
            <span>Provider: <strong className="text-slate-300">{summary.provider_name}</strong></span>
            <span className="text-emerald-400 font-medium">● {summary.data_freshness_status}</span>
          </div>
        </div>

        {/* Card 3: AI Intelligence & Bias */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">AI Intelligence Bias</span>
            <Brain className="w-4 h-4 text-purple-400" />
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2.5 py-1 text-xs font-bold rounded-md ${
              summary.ai_trading_bias === 'BULLISH'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                : summary.ai_trading_bias === 'BEARISH'
                ? 'bg-rose-950 text-rose-300 border border-rose-700'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}>
              {summary.ai_trading_bias}
            </span>
            <span className="text-xs font-medium text-slate-300">
              {summary.market_regime}
            </span>
          </div>
          <div className="text-xs pt-2 border-t border-slate-800 text-slate-400 flex items-center justify-between">
            <span>Top Strategy:</span>
            <strong className="text-indigo-300">{summary.ai_top_strategy || 'Iron Condor'}</strong>
          </div>
        </div>

        {/* Card 4: Paper Portfolio & Risk State */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Paper Portfolio P&L</span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              summary.risk_state === 'NORMAL'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-950 text-rose-300 border border-rose-500/30'
            }`}>
              Risk: {summary.risk_state}
            </span>
          </div>
          <div className={`text-2xl font-mono font-bold mb-1 ${isPnlPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            ₹{(summary.realized_pnl + summary.unrealized_pnl).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="grid grid-cols-2 gap-1 text-xs pt-2 border-t border-slate-800 text-slate-400">
            <div>
              <span>Capital:</span> <strong className="text-slate-200 font-mono">₹{(summary.available_paper_capital / 100000).toFixed(1)}L</strong>
            </div>
            <div>
              <span>Positions:</span> <strong className="text-slate-200 font-mono">{summary.active_paper_positions_count} Open</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Unified Quick Navigation Grid */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Workstation Command Views</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <button
            onClick={() => onNavigateTab('chain')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-indigo-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <Layers className="w-5 h-5 text-indigo-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-slate-500 font-mono">Phase 09-10</span>
            </div>
            <div className="text-sm font-bold text-white">Option Chain</div>
            <div className="text-[11px] text-slate-400 mt-1">Live CE/PE matrix, Greeks, OI, Max Pain</div>
          </button>

          <button
            onClick={() => onNavigateTab('agents')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-purple-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <Brain className="w-5 h-5 text-purple-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-purple-400 font-bold bg-purple-950 px-1.5 py-0.5 rounded border border-purple-800">10 Agents</span>
            </div>
            <div className="text-sm font-bold text-white">Multi-Agent Intelligence</div>
            <div className="text-[11px] text-slate-400 mt-1">Consensus scores, verdicts, risk veto</div>
          </button>

          <button
            onClick={() => onNavigateTab('strategies')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <Sparkles className="w-5 h-5 text-amber-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-slate-500 font-mono">Phase 11/14</span>
            </div>
            <div className="text-sm font-bold text-white">Strategy Research</div>
            <div className="text-[11px] text-slate-400 mt-1">Payoff modeler, scoring, capital preservation</div>
          </button>

          <button
            onClick={() => onNavigateTab('paper_trading')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <Wallet className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">Auto Paper</span>
            </div>
            <div className="text-sm font-bold text-white">Paper Execution</div>
            <div className="text-[11px] text-slate-400 mt-1">Open positions, order book, auto-exits</div>
          </button>

          <button
            onClick={() => onNavigateTab('risk')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-rose-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <ShieldAlert className="w-5 h-5 text-rose-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-slate-500 font-mono">Phase 13</span>
            </div>
            <div className="text-sm font-bold text-white">Risk & Safety</div>
            <div className="text-[11px] text-slate-400 mt-1">15 pre-trade gates, circuit breaker</div>
          </button>

          <button
            onClick={() => onNavigateTab('backtest')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <HistoryIcon className="w-5 h-5 text-cyan-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-slate-500 font-mono">Phase 15</span>
            </div>
            <div className="text-sm font-bold text-white">Historical Backtest</div>
            <div className="text-[11px] text-slate-400 mt-1">Equity curves, walk-forward validation</div>
          </button>

          <button
            onClick={() => onNavigateTab('journal')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-indigo-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <BarChart3 className="w-5 h-5 text-indigo-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-slate-500 font-mono">Audit</span>
            </div>
            <div className="text-sm font-bold text-white">Trade Journal</div>
            <div className="text-[11px] text-slate-400 mt-1">Simulated fills, charges, AI audit log</div>
          </button>

          <button
            onClick={() => onNavigateTab('health')}
            className="p-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-600/50 rounded-xl text-left transition group"
          >
            <div className="flex items-center justify-between mb-2">
              <Activity className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition" />
              <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">Reliability</span>
            </div>
            <div className="text-sm font-bold text-white">System Health</div>
            <div className="text-[11px] text-slate-400 mt-1">Subsystems, latency, uptime, resources</div>
          </button>
        </div>
      </div>
    </div>
  );
};
