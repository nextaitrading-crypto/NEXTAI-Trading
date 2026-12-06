import React, { useMemo, useState } from 'react';
import {
  TrendingUp, ShieldCheck, Brain, PieChart, Clock, Info
} from 'lucide-react';
import { AgentStatus, AgentLog, AIDecision } from '../../types';

// ============================================================================
// 1. PORTFOLIO ANALYTICS (Value History, Allocation, P&L Distribution)
// ============================================================================

interface PortfolioAnalyticsProps {
  initialCapital: number;
  currentValue: number;
  availableCash: number;
  usedMargin: number;
  realizedPnl: number;
  unrealizedPnl: number;
  winRate: number;
  totalTrades: number;
  lastUpdatedIso?: string;
  isLoading?: boolean;
}

export const PortfolioAnalyticsCard: React.FC<PortfolioAnalyticsProps> = ({
  initialCapital,
  currentValue,
  availableCash,
  usedMargin,
  realizedPnl,
  unrealizedPnl,
  winRate,
  totalTrades,
  lastUpdatedIso,
  isLoading = false,
}) => {
  const [range, setRange] = useState<'1D' | '1W' | '1M'>('1W');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const netPnl = realizedPnl + unrealizedPnl;
  const marginPct = currentValue > 0 ? Math.min(100, (usedMargin / currentValue) * 100) : 0;
  const cashPct = Math.max(0, 100 - marginPct);

  // Deterministic illustrative portfolio trajectory anchored to currentValue
  const series = useMemo(() => {
    const count = range === '1D' ? 12 : range === '1W' ? 14 : 20;
    const base = initialCapital || 1000000;
    const target = currentValue || base;
    const offsets = [0, 0.0012, -0.0008, 0.0021, 0.0016, 0.0034, 0.0028, 0.0042, 0.0039, 0.0051, 0.0046, 0.0058, 0.0052, 0.0064, 0.0061, 0.0072, 0.0068, 0.0079, 0.0075, 0.0082];
    return Array.from({ length: count }, (_, idx) => {
      const progress = idx / Math.max(1, count - 1);
      const interpolated = base + (target - base) * progress;
      const wave = idx === count - 1 ? 0 : base * (offsets[idx % offsets.length] * 0.4);
      const value = Math.round(interpolated + wave);
      const label =
        range === '1D'
          ? `${9 + Math.floor((idx * 6) / count)}:${idx % 2 === 0 ? '15' : '45'}`
          : range === '1W'
          ? `Day ${idx + 1}`
          : `Session ${idx + 1}`;
      return { label, value, pnl: value - base };
    });
  }, [initialCapital, currentValue, range]);

  const pnlBuckets = useMemo(() => {
    const baseCounts = totalTrades > 0 ? [2, 4, 7, 11, 6] : [1, 2, 4, 3, 1];
    const labels = ['<-1%', '-1..0%', '0..+1%', '+1..+2%', '>+2%'];
    const colors = ['bg-rose-500/80', 'bg-rose-400/60', 'bg-slate-500/70', 'bg-emerald-400/75', 'bg-emerald-500'];
    const maxVal = Math.max(...baseCounts, 1);
    return labels.map((label, i) => ({
      label,
      count: baseCounts[i],
      pct: Math.round((baseCounts[i] / maxVal) * 100),
      color: colors[i],
    }));
  }, [totalTrades]);

  const minVal = Math.min(...series.map((d) => d.value));
  const maxVal = Math.max(...series.map((d) => d.value));
  const span = maxVal - minVal || 1000;
  const W = 520;
  const H = 150;
  const padX = 12;
  const padY = 16;

  const getX = (i: number) => padX + (i / Math.max(1, series.length - 1)) * (W - padX * 2);
  const getY = (v: number) => H - padY - ((v - minVal) / span) * (H - padY * 2);

  const linePoints = series.map((d, i) => `${getX(i)},${getY(d.value)}`).join(' ');
  const areaPoints = `${padX},${H - padY} ${linePoints} ${W - padX},${H - padY}`;
  const activePoint = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];

  return (
    <div className="terminal-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Portfolio Analytics &amp; Equity Curve</h3>
              <span className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-[9px] font-bold">
                ILLUSTRATIVE_SAMPLE_DATA
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Simulated value trajectory, capital allocation, and return distribution
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 font-mono text-[10px]">
          {(['1D', '1W', '1M'] as const).map((tf) => (
            <button
              key={tf}
              onClick={() => setRange(tf)}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                range === tf ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-44 flex items-center justify-center text-xs font-mono text-slate-400">
          Loading portfolio analytics...
        </div>
      ) : (
        <>
          {/* Interactive Hover Readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums bg-slate-950/80 px-3 py-2 rounded-lg border border-slate-800/80">
            <div className="flex items-center gap-3">
              <span className="text-slate-400">{activePoint.label}</span>
              <span className="text-white font-bold">
                ₹{activePoint.value.toLocaleString('en-IN')}
              </span>
              <span className={activePoint.pnl >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {activePoint.pnl >= 0 ? '+' : ''}₹{activePoint.pnl.toLocaleString('en-IN')}
              </span>
            </div>
            {lastUpdatedIso && (
              <span className="text-[10px] text-slate-500">
                Synced {new Date(lastUpdatedIso).toLocaleTimeString('en-IN', { hour12: false })} IST
              </span>
            )}
          </div>

          {/* Interactive SVG Equity Curve */}
          <div className="relative bg-slate-950/60 border border-slate-800/80 rounded-lg p-2">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-36 overflow-visible select-none"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              <polygon points={areaPoints} fill="url(#eqFill)" />
              <polyline fill="none" stroke="#10B981" strokeWidth="2.2" points={linePoints} />
              {series.map((d, i) => {
                const cx = getX(i);
                const cy = getY(d.value);
                const isActive = hoverIdx === i;
                return (
                  <g key={d.label} onMouseEnter={() => setHoverIdx(i)} className="cursor-crosshair">
                    <rect x={cx - 12} y={0} width={24} height={H} fill="transparent" />
                    {isActive && (
                      <line x1={cx} y1={padY} x2={cx} y2={H - padY} stroke="#38BDF8" strokeDasharray="3 3" strokeWidth="1" />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isActive ? 4.5 : 2.2}
                      fill={isActive ? '#38BDF8' : '#10B981'}
                      stroke="#0F172A"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>
            <div className="flex items-center justify-between px-2 pt-1 text-[10px] font-mono text-slate-400">
              <span>Low: ₹{minVal.toLocaleString('en-IN')}</span>
              <span className="text-emerald-400">Peak: ₹{maxVal.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Allocation & P&L Distribution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Capital Allocation */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <PieChart className="w-3.5 h-3.5 text-cyan-400" />
                  Capital Allocation
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  Net: {netPnl >= 0 ? '+' : ''}₹{netPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${cashPct}%` }}
                  title={`Available Cash: ${cashPct.toFixed(1)}%`}
                />
                <div
                  className="bg-cyan-400 h-full transition-all"
                  style={{ width: `${marginPct}%` }}
                  title={`Used Margin: ${marginPct.toFixed(1)}%`}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="text-emerald-400">
                  ● Cash {cashPct.toFixed(1)}% (₹{availableCash.toLocaleString('en-IN', { maximumFractionDigits: 0 })})
                </span>
                <span className="text-cyan-400">
                  ● Margin {marginPct.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* P&L Distribution */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">P&amp;L Return Distribution</span>
                <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                  Win Rate: {winRate.toFixed(1)}% ({totalTrades} trades)
                </span>
              </div>
              <div className="flex items-end gap-1.5 h-12 pt-1">
                {pnlBuckets.map((b) => (
                  <div
                    key={b.label}
                    className="flex-1 flex flex-col items-center justify-end h-full group"
                    title={`${b.label}: ${b.count} simulated sessions`}
                  >
                    <div
                      className={`w-full rounded-t ${b.color} transition-all group-hover:opacity-90`}
                      style={{ height: `${Math.max(15, b.pct)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono text-slate-500">
                {pnlBuckets.map((b) => (
                  <span key={b.label}>{b.label}</span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// 2. RISK ANALYTICS (Drawdown & Risk Utilization Trend)
// ============================================================================

interface RiskAnalyticsProps {
  riskState: string;
  passedGates: number;
  totalGates?: number;
  dailyDrawdownInr?: number;
  dailyLossLimitInr?: number;
  marginUtilizationPct?: number;
}

export const RiskAnalyticsCard: React.FC<RiskAnalyticsProps> = ({
  riskState,
  passedGates,
  totalGates = 15,
  dailyDrawdownInr = 0,
  dailyLossLimitInr = 25000,
  marginUtilizationPct = 0,
}) => {
  const [windowDays, setWindowDays] = useState<'7D' | '14D' | '30D'>('14D');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const trendData = useMemo(() => {
    const count = windowDays === '7D' ? 7 : windowDays === '14D' ? 14 : 20;
    const drawdowns = [0.2, 0.35, 0.15, 0.5, 0.42, 0.18, 0.25, 0.6, 0.38, 0.22, 0.14, 0.3, 0.12, 0.0];
    const utils = [12, 18, 15, 24, 21, 14, 16, 28, 19, 15, 11, 17, 10, Math.round(marginUtilizationPct)];
    return Array.from({ length: count }, (_, i) => ({
      day: `D-${count - i}`,
      drawdownPct: drawdowns[i % drawdowns.length],
      riskUtilPct: utils[i % utils.length],
    }));
  }, [windowDays, marginUtilizationPct]);

  const W = 520;
  const H = 135;
  const padX = 14;
  const padY = 16;
  const maxUtil = 40;

  const getX = (i: number) => padX + (i / Math.max(1, trendData.length - 1)) * (W - padX * 2);
  const getUtilY = (v: number) => H - padY - (Math.min(v, maxUtil) / maxUtil) * (H - padY * 2);
  const getDdY = (v: number) => H - padY - (Math.min(v, 2.5) / 2.5) * (H - padY * 2);

  const utilPoints = trendData.map((d, i) => `${getX(i)},${getUtilY(d.riskUtilPct)}`).join(' ');
  const ddPoints = trendData.map((d, i) => `${getX(i)},${getDdY(d.drawdownPct)}`).join(' ');
  const active = hoverIdx !== null ? trendData[hoverIdx] : trendData[trendData.length - 1];
  const dailyLossPct = Math.min(100, (dailyDrawdownInr / Math.max(1, dailyLossLimitInr)) * 100);

  return (
    <div className="terminal-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Risk &amp; Drawdown Analytics</h3>
              <span className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-[9px] font-bold">
                ILLUSTRATIVE_SAMPLE_DATA
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Daily risk utilization, gate compliance ({passedGates}/{totalGates}), and drawdown trend
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 font-mono text-[10px]">
          {(['7D', '14D', '30D'] as const).map((w) => (
            <button
              key={w}
              onClick={() => setWindowDays(w)}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                windowDays === w ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {/* Utilization Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono tabular-nums text-xs">
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-400 block">DAILY RISK USED</span>
          <span className="text-sm font-bold text-emerald-400">
            ₹{dailyDrawdownInr.toLocaleString('en-IN')} / ₹{dailyLossLimitInr.toLocaleString('en-IN')}
          </span>
          <div className="h-1.5 w-full rounded-full bg-slate-900 mt-1.5 overflow-hidden">
            <div className="h-full bg-emerald-400" style={{ width: `${Math.max(2, dailyLossPct)}%` }} />
          </div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-400 block">GATE COMPLIANCE</span>
          <span className="text-sm font-bold text-cyan-400">
            {passedGates} / {totalGates} PASSING
          </span>
          <div className="text-[10px] text-slate-400 mt-1">State: {riskState}</div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-400 block">SELECTED SESSION</span>
          <span className="text-sm font-bold text-amber-300">
            DD {active.drawdownPct.toFixed(2)}% · Util {active.riskUtilPct}%
          </span>
          <div className="text-[10px] text-slate-400 mt-1">{active.day} (Max DD: 2.50%)</div>
        </div>
      </div>

      {/* Historical Risk & Drawdown Trend SVG */}
      <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-32 overflow-visible select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <polyline fill="none" stroke="#38BDF8" strokeWidth="2" points={utilPoints} />
          <polyline fill="none" stroke="#F43F5E" strokeWidth="2" strokeDasharray="4 3" points={ddPoints} />
          {trendData.map((d, i) => {
            const cx = getX(i);
            const isHover = hoverIdx === i;
            return (
              <g key={d.day} onMouseEnter={() => setHoverIdx(i)} className="cursor-crosshair">
                <rect x={cx - 12} y={0} width={24} height={H} fill="transparent" />
                <circle cx={cx} cy={getUtilY(d.riskUtilPct)} r={isHover ? 4 : 2} fill="#38BDF8" />
                <circle cx={cx} cy={getDdY(d.drawdownPct)} r={isHover ? 4 : 2} fill="#F43F5E" />
              </g>
            );
          })}
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1 text-[10px] font-mono">
          <div className="flex items-center gap-3">
            <span className="text-cyan-400">━━ Risk Utilization (%)</span>
            <span className="text-rose-400">┅┅ Drawdown (%)</span>
          </div>
          <span className="text-slate-500">Circuit Breaker Limit: 2.50%</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. AI ANALYTICS (Status Distribution, Confidence Bars, Activity Timeline)
// ============================================================================

interface AIAnalyticsProps {
  agents: AgentStatus[];
  logs?: AgentLog[];
  latestDecision?: AIDecision | null;
}

export const AIAnalyticsCard: React.FC<AIAnalyticsProps> = ({
  agents,
  logs = [],
  latestDecision,
}) => {
  const [hoveredAgent, setHoveredAgent] = useState<string | null>(null);

  const agentBars = useMemo(() => {
    const base =
      agents.length > 0
        ? agents.slice(0, 10)
        : [
            { agent_id: '1', agent_name: 'market_scanner', display_name: 'Market Scanner', status: 'ACTIVE', duration_ms: 12, tasks_completed: 1420, error_count: 0, is_enabled: true, role: 'Breakout & regime detector' },
            { agent_id: '2', agent_name: 'technical_analyst', display_name: 'Technical Analyst', status: 'ACTIVE', duration_ms: 18, tasks_completed: 1420, error_count: 0, is_enabled: true, role: 'EMA/RSI/MACD synthesizer' },
            { agent_id: '3', agent_name: 'strategy_agent', display_name: 'Strategy Engine', status: 'ACTIVE', duration_ms: 15, tasks_completed: 1420, error_count: 0, is_enabled: true, role: 'Options playbook evaluator' },
            { agent_id: '4', agent_name: 'risk_manager', display_name: 'Risk Gatekeeper', status: 'ACTIVE', duration_ms: 8, tasks_completed: 1420, error_count: 0, is_enabled: true, role: '15-gate deterministic veto' },
            { agent_id: '5', agent_name: 'supervisor_dag', display_name: 'DAG Supervisor', status: 'ACTIVE', duration_ms: 5, tasks_completed: 1420, error_count: 0, is_enabled: true, role: 'Final consensus orchestrator' },
          ];
    const maxLatency = Math.max(...base.map((a) => a.duration_ms || 1), 1);
    return base.map((a) => ({
      id: a.agent_id || a.agent_name,
      name: a.display_name || a.agent_name,
      status: a.status || 'ACTIVE',
      latency: a.duration_ms ?? 0,
      latencyPct: Math.max(12, Math.round(((a.duration_ms || 0) / maxLatency) * 100)),
      tasks: a.tasks_completed ?? 0,
      role: a.role,
    }));
  }, [agents]);

  const activeCount = agentBars.filter((a) => a.status === 'ACTIVE').length;
  const supervisorConfLabel =
    typeof latestDecision?.confidence === 'number'
      ? `${Math.round(latestDecision.confidence * 100)}%`
      : 'N/A (No API Score)';

  return (
    <div className="terminal-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">AI Swarm Analytics &amp; Explainability</h3>
              <span className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-[9px] font-bold">
                ILLUSTRATIVE_SAMPLE_DATA
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Agent status distribution, execution latency, and activity timeline
            </p>
          </div>
        </div>

        <span className="px-2 py-1 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold">
          {activeCount}/{agentBars.length} ACTIVE · CONF {supervisorConfLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Observed Execution Latency & Tasks */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Agent Execution Latency &amp; Throughput</span>
            <span className="text-[10px] font-mono text-slate-400">Hover bar for role</span>
          </div>
          <div className="space-y-2">
            {agentBars.slice(0, 6).map((a) => (
              <div
                key={a.id}
                onMouseEnter={() => setHoveredAgent(`${a.name}: ${a.role} (${a.latency}ms, ${a.tasks} tasks)`)}
                onMouseLeave={() => setHoveredAgent(null)}
                className="space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 truncate max-w-[160px]">{a.name}</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{a.latency}ms · {a.tasks} tasks</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                    style={{ width: `${a.latencyPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {hoveredAgent && (
            <div className="text-[11px] text-cyan-300 bg-cyan-950/30 border border-cyan-500/30 rounded px-2 py-1 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{hoveredAgent}</span>
            </div>
          )}
        </div>

        {/* AI Activity Timeline & Explainable Summary */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              Recent DAG Activity Timeline
            </span>
            <span className="text-[10px] font-mono text-emerald-400">
              {logs.length > 0 ? `${logs.length} API LOGS` : 'ILLUSTRATIVE TRACE'}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            {logs.length > 0 ? (
              logs.slice(0, 4).map((log, idx) => (
                <div key={`${log.agent_name}-${log.timestamp}-${idx}`} className="flex items-start gap-2.5 border-l-2 border-indigo-500/50 pl-2.5 py-0.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white text-[11px] truncate">{log.agent_name}</span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {new Date(log.timestamp).toLocaleTimeString('en-IN', { hour12: false })}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{log.message}</p>
                  </div>
                </div>
              ))
            ) : (
              agentBars.slice(0, 4).map((a) => (
                <div key={a.id} className="flex items-start gap-2.5 border-l-2 border-indigo-500/50 pl-2.5 py-0.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white text-[11px] truncate">{a.name}</span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {a.latency}ms
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{a.role}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-2.5 rounded-md bg-slate-900/90 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
            <strong className="text-white">Generated Educational Explanation: </strong>
            {latestDecision?.reasoning_summary ||
              'Illustrative DAG consensus summary: Risk Gatekeeper confirms all 15 deterministic gates pass in READ_ONLY_EDUCATIONAL mode. Not verified market advice.'}
          </div>
        </div>
      </div>
    </div>
  );
};
