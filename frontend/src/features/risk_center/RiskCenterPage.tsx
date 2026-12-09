import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, ShieldAlert, AlertTriangle, Sliders, Download, Info } from 'lucide-react';
import { RiskStatus } from '../../types';
import { RiskAnalyticsCard } from '../../components/charts/AnalyticsCharts';
import {
  buildPortfolioRiskReportMarkdown,
  computePortfolioIntelligence,
  computeRiskIntelligence,
  PRESET_SCENARIOS,
  runScenarioAnalysis,
} from '../../lib/portfolioRiskIntelligence';
import {
  paperSimulationService,
  type PaperSimulationState,
} from '../../services/paperSimulationService';

interface RiskCenterPageProps {
  riskStatus: RiskStatus | null;
  onOpenKillSwitch: () => void;
  onRefresh: () => void;
}

const GATE_GROUPS = [
  {
    title: 'Instrument & Liquidity Controls',
    gates: [
      { id: '01', name: 'SCOPE', desc: 'Strict NIFTY CE/PE options only. Other indices rejected.' },
      { id: '02', name: 'EXPIRY', desc: 'Expiry in future; entry blocked within minimum DTE cutoff.' },
      { id: '03', name: 'FRESHNESS', desc: 'Option chain snapshot age <= 30 seconds; quality not STALE.' },
      { id: '04', name: 'SPREAD', desc: 'Bid-Ask spread within configured tolerance (<5%).' },
      { id: '05', name: 'DEPTH', desc: 'Executable quote depth present on required side.' },
      { id: '06', name: 'SLIPPAGE', desc: 'Estimated execution slippage acceptable.' },
    ],
  },
  {
    title: 'Capital, Margin & Position Limits',
    gates: [
      { id: '07', name: 'MAX LOSS', desc: 'Strategy defined maximum loss <= ₹25,000.' },
      { id: '08', name: 'CASH', desc: 'Free virtual cash covers margin and debit + 5% buffer.' },
      { id: '09', name: 'MARGIN', desc: 'Post-trade portfolio capital utilization <= 80%.' },
      { id: '10', name: 'MAX POS', desc: 'Active strategy positions count <= 5 concurrent.' },
    ],
  },
  {
    title: 'Concentration, Greeks & System State',
    gates: [
      { id: '11', name: 'STRIKE', desc: 'Post-trade exposure on single strike <= 25% of capital.' },
      { id: '12', name: 'EXP CONC', desc: 'Post-trade exposure on single expiry <= 50% of capital.' },
      { id: '13', name: 'DELTA', desc: 'Net portfolio absolute Delta <= 150.0.' },
      { id: '14', name: 'GAMMA', desc: 'Net portfolio absolute Gamma <= 25.0.' },
      { id: '15', name: 'SYS STATE', desc: 'State != HALTED; circuit breaker not tripped.' },
    ],
  },
];

export const RiskCenterPage: React.FC<RiskCenterPageProps> = ({
  riskStatus,
  onOpenKillSwitch,
}) => {
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(0);
  const [spotShockPct, setSpotShockPct] = useState<number>(PRESET_SCENARIOS[0].spotShockPct);
  const [ivShockPct, setIvShockPct] = useState<number>(PRESET_SCENARIOS[0].ivShockPct);
  const [exposurePct, setExposurePct] = useState<number>(PRESET_SCENARIOS[0].portfolioDeltaExposurePct);
  const [simState, setSimState] = useState<PaperSimulationState>(() =>
    paperSimulationService.getState()
  );

  useEffect(() => {
    return paperSimulationService.subscribe(setSimState);
  }, []);

  const [violations] = useState<any[]>([
    {
      id: 1,
      rule_name: 'SCOPE_ENFORCEMENT',
      symbol: 'BANKNIFTY26NOV52000CE',
      rejection_reason: 'Non-NIFTY instrument rejected. Only NIFTY 50 CE and PE options contracts are permitted.',
      timestamp: '10:14:02',
    },
    {
      id: 2,
      rule_name: 'LIQUIDITY_BID_ASK_SPREAD',
      symbol: 'NIFTY26NOV24500CE',
      rejection_reason: 'Deep OTM bid-ask spread exceeded 5.0% risk tolerance threshold.',
      timestamp: '09:48:33',
    },
    {
      id: 3,
      rule_name: 'GREEKS_DELTA_LIMIT',
      symbol: 'NIFTY26NOV24150CE',
      rejection_reason: 'Proposed multi-lot long order breached absolute portfolio Delta limit (150.0).',
      timestamp: '09:22:15',
    },
  ]);

  const isHalted = Boolean(riskStatus?.kill_switch_active);

  const riskIntel = useMemo(
    () =>
      computeRiskIntelligence({
        marginPct: 12,
        dailyDrawdownInr: 0,
        dailyLossLimitInr: 25000,
        maxDrawdownPct: 0,
      }),
    []
  );

  const scenarioResult = useMemo(
    () =>
      runScenarioAnalysis(1000000, 12, {
        name: selectedPresetIdx >= 0 ? PRESET_SCENARIOS[selectedPresetIdx].name : 'Custom Stress Scenario',
        spotShockPct,
        ivShockPct,
        portfolioDeltaExposurePct: exposurePct,
      }),
    [selectedPresetIdx, spotShockPct, ivShockPct, exposurePct]
  );

  const handleSelectPreset = (idx: number) => {
    setSelectedPresetIdx(idx);
    const p = PRESET_SCENARIOS[idx];
    setSpotShockPct(p.spotShockPct);
    setIvShockPct(p.ivShockPct);
    setExposurePct(p.portfolioDeltaExposurePct);
  };

  const handleExportReport = () => {
    const portfolio = computePortfolioIntelligence({
      initialCapital: 1000000,
      currentValue: 1000000,
      availableCash: 1000000,
      usedMargin: 0,
      realizedPnl: 0,
      unrealizedPnl: 0,
      positions: [],
    });
    const md = buildPortfolioRiskReportMarkdown(portfolio, riskIntel, scenarioResult);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_risk_intelligence_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-5 max-w-7xl mx-auto font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>Phase 13 Risk Intelligence &amp; Scenario Engine</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
              READ_ONLY_EDUCATIONAL
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Deterministic safety controls, concentration limits, methodology explanations, and educational stress scenarios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportReport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Report (.md)</span>
          </button>

          <button
            onClick={onOpenKillSwitch}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-mono font-bold text-xs transition-all shadow-lg ${
              isHalted
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-rose-950/50 border border-rose-500/60 text-rose-300 hover:bg-rose-600 hover:text-white'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{isHalted ? 'EMERGENCY HALT ACTIVE' : 'STOP ALL TRADING (KILL SWITCH)'}</span>
          </button>
        </div>
      </div>

      {/* Unified Simulation Exposure & Risk Utilization (Phase 61.1) */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono">
        <div>
          <span className="text-[10px] text-slate-400 block">SIMULATED CASH</span>
          <span className="font-bold text-emerald-400">
            ₹{simState.availableCash.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block">USED MARGIN</span>
          <span className="font-bold text-cyan-400">
            ₹{simState.usedMargin.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block">OPEN POSITIONS</span>
          <span className="font-bold text-white">{simState.positions.length} / 5 Max</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block">ORDER SIZE CAP</span>
          <span className="font-bold text-amber-300">750 Units</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block">SIMULATED NET P&amp;L</span>
          <span className={`font-bold ${simState.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {simState.netPnl >= 0 ? '+' : ''}₹{simState.netPnl.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Primary Risk Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="terminal-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Operational Risk State
          </div>
          <div className={`text-xl font-mono font-bold mt-1.5 ${!isHalted ? 'text-emerald-400' : 'text-rose-400'}`}>
            {isHalted ? 'HALTED' : riskStatus?.system_status || 'NORMAL'}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Paper Simulation: <strong className={!isHalted ? 'text-emerald-400' : 'text-rose-400'}>{!isHalted ? 'PERMITTED' : 'FROZEN'}</strong>
          </div>
        </div>

        <div className="terminal-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Daily Loss Limit
          </div>
          <div className="text-xl font-mono font-bold text-white mt-1.5 tabular-nums">
            ₹0.00 / ₹25,000
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-950 border border-slate-800 mt-2 overflow-hidden">
            <div className="h-full bg-emerald-400 w-[2%]" />
          </div>
        </div>

        <div className="terminal-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Historical Volatility (20-Bar)
          </div>
          <div className="text-xl font-mono font-bold text-purple-300 mt-1.5 tabular-nums">
            {riskIntel.latestAnnualizedVolPct.toFixed(2)}%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Peak: <span className="font-mono text-slate-200">{riskIntel.maxHistoricalVolPct.toFixed(2)}%</span>
          </div>
        </div>

        <div className="terminal-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Open Positions Ceiling
          </div>
          <div className="text-xl font-mono font-bold text-cyan-400 mt-1.5 tabular-nums">
            {riskStatus?.current_open_positions || 0} / {riskStatus?.max_open_positions || 5}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Max 5 concurrent strategies
          </div>
        </div>
      </div>

      {/* Historical Risk & Drawdown Analytics */}
      <RiskAnalyticsCard
        riskState={isHalted ? 'HALTED' : riskStatus?.system_status || 'NORMAL'}
        passedGates={isHalted ? 14 : 15}
        totalGates={15}
        dailyDrawdownInr={0}
        dailyLossLimitInr={25000}
        marginUtilizationPct={12}
      />

      {/* Concentration Analysis & Risk Contribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="terminal-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <h2 className="text-sm font-bold text-white">Concentration Analysis</h2>
            <span className="text-[10px] font-mono text-cyan-300">GATE LIMITS ENFORCED</span>
          </div>
          <div className="space-y-3 text-xs">
            {riskIntel.concentration.map((c) => {
              const fillPct = Math.min(100, Math.round((c.currentPct / c.limitPct) * 100));
              return (
                <div key={c.label} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-medium">{c.label}</span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {c.currentPct}% / {c.limitPct}% max
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${c.status === 'WARNING' ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${Math.max(4, fillPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="terminal-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <h2 className="text-sm font-bold text-white">Risk Contribution Visualization</h2>
            <span className="text-[10px] font-mono text-amber-300">ILLUSTRATIVE_SAMPLE_DATA</span>
          </div>
          <div className="space-y-2.5 text-xs">
            {riskIntel.riskContributions.map((rc) => (
              <div key={rc.factor} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 font-medium">{rc.factor}</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{rc.sharePct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-400" style={{ width: `${rc.sharePct}%` }} />
                </div>
                <p className="text-[10px] text-slate-400">{rc.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Educational Scenario & Sensitivity Analysis */}
      <div className="terminal-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">Educational Scenario &amp; Sensitivity Analysis</h2>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-bold">
            ILLUSTRATIVE ASSUMPTIONS · HYPOTHETICAL STRESS TEST
          </span>
        </div>

        {/* Presets & Sliders */}
        <div className="flex flex-wrap gap-2">
          {PRESET_SCENARIOS.map((preset, idx) => (
            <button
              key={preset.name}
              onClick={() => handleSelectPreset(idx)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                selectedPresetIdx === idx
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
            <label className="text-[10px] text-slate-400 block mb-1">SPOT SHOCK (%): {spotShockPct}%</label>
            <input
              type="range"
              min="-15"
              max="15"
              step="1"
              value={spotShockPct}
              onChange={(e) => {
                setSelectedPresetIdx(-1);
                setSpotShockPct(Number(e.target.value));
              }}
              aria-label="Spot shock percentage"
              className="w-full accent-cyan-400"
            />
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
            <label className="text-[10px] text-slate-400 block mb-1">IV SHOCK (%): {ivShockPct}%</label>
            <input
              type="range"
              min="-40"
              max="60"
              step="5"
              value={ivShockPct}
              onChange={(e) => {
                setSelectedPresetIdx(-1);
                setIvShockPct(Number(e.target.value));
              }}
              aria-label="IV shock percentage"
              className="w-full accent-indigo-400"
            />
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
            <label className="text-[10px] text-slate-400 block mb-1">EXPOSURE ASSUMPTION (%): {exposurePct}%</label>
            <input
              type="range"
              min="5"
              max="80"
              step="5"
              value={exposurePct}
              onChange={(e) => {
                setSelectedPresetIdx(-1);
                setExposurePct(Number(e.target.value));
              }}
              aria-label="Portfolio delta exposure assumption"
              className="w-full accent-emerald-400"
            />
          </div>
        </div>

        {/* Baseline vs Scenario Comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <span className="text-[10px] text-slate-400 block">BASELINE VALUE</span>
            <span className="text-lg font-bold text-white">₹{scenarioResult.baselineValue.toLocaleString('en-IN')}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Margin: {scenarioResult.baselineMarginPct}%</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <span className="text-[10px] text-slate-400 block">SCENARIO PROJECTED VALUE</span>
            <span className={`text-lg font-bold ${scenarioResult.impactInr >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              ₹{scenarioResult.scenarioValue.toLocaleString('en-IN')}
            </span>
            <span className={`text-[10px] block mt-0.5 ${scenarioResult.impactInr >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              Impact: {scenarioResult.impactInr >= 0 ? '+' : ''}₹{scenarioResult.impactInr.toLocaleString('en-IN')} ({scenarioResult.impactPct}%)
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <span className="text-[10px] text-slate-400 block">DAILY LOSS LIMIT CHECK</span>
            <span className={`text-lg font-bold ${scenarioResult.dailyLimitBreached ? 'text-rose-400' : 'text-emerald-400'}`}>
              {scenarioResult.dailyLimitBreached ? 'VETO TRIGGERED' : 'WITHIN LIMIT'}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Stressed Margin: {scenarioResult.scenarioMarginPct}%
            </span>
          </div>
        </div>

        {/* Sensitivity Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums min-w-[520px]">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 text-[10px]">
              <tr>
                <th className="p-2">SPOT SHOCK</th>
                {scenarioResult.sensitivityGrid.map((cell) => (
                  <th key={cell.shockPct} className="p-2 text-right">
                    {cell.shockPct > 0 ? `+${cell.shockPct}%` : `${cell.shockPct}%`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-800/70">
                <td className="p-2 text-slate-400">Projected Impact</td>
                {scenarioResult.sensitivityGrid.map((cell) => (
                  <td
                    key={cell.shockPct}
                    className={`p-2 text-right font-bold ${cell.impactInr >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}
                  >
                    {cell.impactPct >= 0 ? '+' : ''}{cell.impactPct}%
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Risk Explanations & Methodology */}
      <div className="terminal-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80">
          <Info className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-bold text-white">Risk Methodology &amp; Provenance Explanations</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {riskIntel.explanations.map((item) => (
            <div key={item.metric} className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{item.metric}</span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                    item.dataKind === 'CALCULATED'
                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-950/60 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {item.dataKind}
                </span>
              </div>
              <div className="font-mono text-[11px] text-cyan-300">Formula: {item.formula}</div>
              <p className="text-slate-300 leading-snug">{item.explanation}</p>
              <div className="text-[10px] font-mono text-slate-500">Provenance: {item.provenance}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Grouped 15 Pre-Trade Risk Gates */}
      <div className="terminal-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>15 Pre-Trade Risk Gates (Non-Bypassable Veto)</span>
          </h2>
          <span className="text-[10px] font-mono bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-md font-bold">
            15 / 15 GATES ACTIVE
          </span>
        </div>

        <div className="space-y-4">
          {GATE_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {group.gates.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 bg-slate-950/90 rounded-lg border border-slate-800/90 space-y-1 hover:border-emerald-500/30 transition"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold text-cyan-400">GATE {g.id}</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 font-bold">
                        ARMED
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white">{g.name}</div>
                    <p className="text-[11px] text-slate-400 leading-snug">{g.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Violations & Rejection Audit Log */}
      <div className="terminal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/90">
          <span className="text-sm font-bold text-white">
            Risk Engine Veto &amp; Rejection Audit Log ({violations.length})
          </span>
          <span className="text-[10px] font-mono text-rose-300 bg-rose-950/60 border border-rose-500/40 px-2 py-0.5 rounded font-bold">
            ILLUSTRATIVE_SAMPLE_DATA · DETERMINISTIC VETOES
          </span>
        </div>

        <div className="divide-y divide-slate-800/80 text-xs">
          {violations.map((v) => (
            <div key={v.id} className="p-3.5 space-y-1 hover:bg-slate-800/30 transition">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2 font-mono">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-bold text-rose-400">{v.rule_name}</span>
                  <span className="text-white font-bold">[{v.symbol}]</span>
                </div>
                <span className="text-slate-500 font-mono text-[11px] tabular-nums">{v.timestamp} IST</span>
              </div>
              <p className="text-slate-300 text-xs pl-6 leading-relaxed">{v.rejection_reason}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
