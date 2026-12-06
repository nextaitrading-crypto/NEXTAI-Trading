import React, { useMemo, useState } from 'react';
import { Activity, AlertCircle, BarChart3, Clock, ShieldAlert, Info } from 'lucide-react';
import type { HistoricalBar } from '../../lib/historicalBacktest';
import {
  analyzeVolatilityResearch,
  type VolatilityRegimeLabel,
} from '../../services/research/volatilityResearchService';

interface VolatilityResearchPanelProps {
  bars: HistoricalBar[];
  datasetName: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
}

const REGIME_BADGE: Record<VolatilityRegimeLabel, string> = {
  LOW: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
  MODERATE: 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40',
  HIGH: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
  EXTREME: 'bg-rose-950/60 text-rose-300 border-rose-500/40',
  INSUFFICIENT_DATA: 'bg-slate-800 text-slate-300 border-slate-700',
};

function buildPolyline(
  values: Array<number | null>,
  width: number,
  height: number,
  minVal: number,
  maxVal: number
): string {
  const n = values.length;
  if (n < 2) return '';
  const span = maxVal - minVal || 1;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const v = values[i];
    if (v === null || !Number.isFinite(v)) continue;
    const x = (i / (n - 1)) * width;
    const y = height - ((v - minVal) / span) * (height - 14) - 7;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function fmt(val: number | null, suffix = '%', digits = 2): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  return `${val.toFixed(digits)}${suffix}`;
}

export const VolatilityResearchPanel: React.FC<VolatilityResearchPanelProps> = ({
  bars,
  datasetName,
  provenance,
}) => {
  const [rollingWindow, setRollingWindow] = useState<20 | 30 | 60>(20);

  const report = useMemo(
    () => analyzeVolatilityResearch(bars, datasetName, provenance),
    [bars, datasetName, provenance]
  );

  const volChart = useMemo(() => {
    const s = report.series;
    if (s.length < 2) return null;
    const W = 680;
    const H = 130;
    const vals = s.map((p) =>
      rollingWindow === 20
        ? p.rolling20Pct
        : rollingWindow === 30
        ? p.rolling30Pct
        : p.rolling60Pct
    );
    const valid = vals.filter((v): v is number => v !== null);
    const vMin = valid.length > 0 ? Math.min(...valid) : 0;
    const vMax = valid.length > 0 ? Math.max(...valid) : 1;

    const dds = s.map((p) => p.drawdownPct);
    const dMin = Math.min(0, ...dds);
    const dMax = 0;

    return {
      W,
      H,
      vMin,
      vMax,
      dMin,
      validCount: valid.length,
      volLine: buildPolyline(vals, W, H, vMin, vMax),
      ddLine: buildPolyline(dds, W, H, dMin, dMax),
    };
  }, [report.series, rollingWindow]);

  const maxBinCount = Math.max(1, ...report.distributionBins.map((b) => b.count));

  return (
    <div className="space-y-4">
      {/* Header & Regime Classification */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              Historical Volatility &amp; Risk Research
            </h4>
            <p className="text-xs text-slate-400">
              {report.dateRangeLabel} · {report.validInputBars} valid bars (skipped{' '}
              {report.skippedInvalidBars}) ·{' '}
              <span className="font-mono text-cyan-300">{report.provenance}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-mono px-2.5 py-0.5 rounded border ${REGIME_BADGE[report.regime]}`}
            >
              REGIME: {report.regime}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              {report.volatilityPercentile !== null
                ? `${report.volatilityPercentile.toFixed(1)}th Percentile`
                : 'Percentile N/A'}
            </span>
          </div>
        </div>
        <p className="text-xs text-slate-400">{report.regimeThresholdNote}</p>

        {/* Core Volatility & Drawdown Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400 text-[11px]">Close-to-Close (Ann.)</div>
            <div className="mt-0.5 font-mono font-bold text-white">
              {fmt(report.closeToCloseAnnualizedPct)}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400 text-[11px]">Parkinson Range (Ann.)</div>
            <div className="mt-0.5 font-mono font-bold text-cyan-300">
              {fmt(report.parkinsonAnnualizedPct)}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400 text-[11px]">Rolling 20-Bar Vol</div>
            <div className="mt-0.5 font-mono font-bold text-white">
              {fmt(report.latestRolling20Pct)}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400 text-[11px]">Rolling 30-Bar Vol</div>
            <div className="mt-0.5 font-mono font-bold text-white">
              {fmt(report.latestRolling30Pct)}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400 text-[11px]">Rolling 60-Bar Vol</div>
            <div className="mt-0.5 font-mono font-bold text-white">
              {fmt(report.latestRolling60Pct)}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400 text-[11px]">Max Historical DD</div>
            <div className="mt-0.5 font-mono font-bold text-rose-400">
              {report.maxDrawdownPct.toFixed(2)}%
            </div>
          </div>
        </div>
      </div>

      {/* Rolling Volatility & Drawdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              Rolling Annualized Volatility ({rollingWindow}-Bar)
            </span>
            <div className="flex items-center gap-1">
              {([20, 30, 60] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setRollingWindow(w)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                    rollingWindow === w
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {w}P
                </button>
              ))}
            </div>
          </div>

          {!volChart || volChart.validCount === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
              Requires at least {rollingWindow + 1} valid bars to plot {rollingWindow}-period rolling volatility.
            </div>
          ) : (
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="flex justify-between text-[10px] text-slate-400 mb-1 font-mono">
                <span>Min: {volChart.vMin.toFixed(2)}%</span>
                <span>Max: {volChart.vMax.toFixed(2)}%</span>
              </div>
              <svg viewBox={`0 0 ${volChart.W} ${volChart.H}`} className="w-full h-32">
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="1.8"
                  points={volChart.volLine}
                />
              </svg>
            </div>
          )}
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              Historical Drawdown Curve (Peak-to-Trough %)
            </span>
            <span className="text-[11px] font-mono text-rose-400">
              Max: {report.maxDrawdownPct.toFixed(2)}%
            </span>
          </div>

          {!volChart ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
              Insufficient valid bars for drawdown curve.
            </div>
          ) : (
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="flex justify-between text-[10px] text-slate-400 mb-1 font-mono">
                <span>Trough: {volChart.dMin.toFixed(2)}%</span>
                <span>Peak: 0.00%</span>
              </div>
              <svg viewBox={`0 0 ${volChart.W} ${volChart.H}`} className="w-full h-32">
                <polyline
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="1.8"
                  points={volChart.ddLine}
                />
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Volatility Distribution & Historical Risk Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <h5 className="text-xs font-semibold text-white flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            Volatility Distribution (20-Bar Rolling Windows)
          </h5>
          {report.distributionBins.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
              No 20-bar rolling volatility windows available.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {report.distributionBins.map((bin) => (
                <div key={bin.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-slate-300">{bin.label}</span>
                    <span className="text-cyan-300">{bin.count} windows</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-cyan-500/70"
                      style={{ width: `${Math.max(4, Math.round((bin.count / maxBinCount) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
          <h5 className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            Historical Risk &amp; Movement Observations
          </h5>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[11px]">Largest Single-Bar Gain</div>
              <div className="mt-0.5 font-mono font-semibold text-emerald-400">
                {report.largestGain
                  ? `+${report.largestGain.pct.toFixed(2)}% (${report.largestGain.timestamp.slice(0, 10)})`
                  : 'N/A'}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[11px]">Largest Single-Bar Drop</div>
              <div className="mt-0.5 font-mono font-semibold text-rose-400">
                {report.largestDrop
                  ? `${report.largestDrop.pct.toFixed(2)}% (${report.largestDrop.timestamp.slice(0, 10)})`
                  : 'N/A'}
              </div>
            </div>
          </div>
          <p className="text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            {report.rangeExpansionNote}
          </p>
          <p className="text-slate-400 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            Drawdown Episodes (&le; -0.5%): <span className="font-mono text-white">{report.drawdownEpisodes.length}</span>
            {report.drawdownEpisodes[0] &&
              ` · Latest Trough: ${report.drawdownEpisodes[0].maxDropPct.toFixed(2)}% (${
                report.drawdownEpisodes[0].recoveryTimestamp
                  ? `Recovered in ${report.drawdownEpisodes[0].barsToRecover} bars`
                  : 'Unrecovered in window'
              })`}
          </p>
        </div>
      </div>

      {/* Risk Event Timeline & Formulas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <h5 className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-400" />
            Historical Risk Event Timeline ({report.riskEvents.length})
          </h5>
          {report.riskEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-slate-400">
              No threshold-flagged volatility expansion, drawdown (&le; -2%), or large-move events in this window.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {report.riskEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-500/30">
                      {ev.type}
                    </span>{' '}
                    <span className="font-mono text-[11px] text-slate-400">
                      {ev.timestamp.slice(0, 10)}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">{ev.thresholdRule}</p>
                  </div>
                  <span className="font-mono font-semibold text-cyan-300 shrink-0">
                    {ev.observedValue}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <h5 className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Info className="w-4 h-4 text-cyan-400" />
            Formulas, Assumptions &amp; Limitations
          </h5>
          <ul className="space-y-1 text-[11px] text-slate-300 list-disc list-inside bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            {report.formulasAndAssumptions.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
          <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>{report.limitations[0]} {report.limitations[2]}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
