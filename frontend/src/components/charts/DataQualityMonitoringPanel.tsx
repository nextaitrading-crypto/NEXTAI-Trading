import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp, Download, AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import {
  buildQualityTrendsCsv,
  buildQualityTrendsMarkdown,
  dataQualityMonitorService,
  detectQualityChanges,
  QualityMonitoringSnapshot,
} from '../../services/dataQualityMonitorService';

export const DataQualityMonitoringPanel: React.FC = () => {
  const [snapshots, setSnapshots] = useState<QualityMonitoringSnapshot[]>(() =>
    dataQualityMonitorService.getSnapshots()
  );

  useEffect(() => {
    return dataQualityMonitorService.subscribe(setSnapshots);
  }, []);

  const chronological = useMemo(() => [...snapshots].reverse(), [snapshots]);
  const latest = snapshots[0] || null;
  const previous = snapshots[1] || null;

  const changeSummary = useMemo(
    () => (latest ? detectQualityChanges(latest, previous) : null),
    [latest, previous]
  );

  const reviewCount = snapshots.filter((s) => s.needsReview).length;

  const handleExportCsv = () => {
    const csv = buildQualityTrendsCsv(snapshots);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_quality_trends_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMd = () => {
    if (!changeSummary) return;
    const md = buildQualityTrendsMarkdown(snapshots, changeSummary);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_quality_trends_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const W = 520;
  const H = 110;
  const padX = 14;
  const padY = 14;
  const getX = (i: number) =>
    padX + (i / Math.max(1, chronological.length - 1)) * (W - padX * 2);
  const getY = (val: number) => H - padY - (Math.max(0, Math.min(100, val)) / 100) * (H - padY * 2);

  const scorePoints = chronological.map((s, i) => `${getX(i)},${getY(s.score)}`).join(' ');
  const compPoints = chronological.map((s, i) => `${getX(i)},${getY(s.completenessPct)}`).join(' ');

  return (
    <div className="terminal-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Data Quality Monitoring &amp; Trends
              </h2>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] text-cyan-300">
                {snapshots.length} OBSERVED SNAPSHOT{snapshots.length === 1 ? '' : 'S'}
              </span>
              {reviewCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 font-mono text-[10px] font-bold text-amber-300">
                  {reviewCount} NEEDS REVIEW
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Observed version history, completeness trends, and automated quality change detection
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            disabled={snapshots.length === 0}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Export Trends (.csv)</span>
          </button>
          <button
            onClick={handleExportMd}
            disabled={!changeSummary}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Trends (.md)</span>
          </button>
          <button
            onClick={() => dataQualityMonitorService.clearHistory()}
            disabled={snapshots.length === 0}
            title="Clear local monitoring history"
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-rose-300 transition disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {snapshots.length === 0 ? (
        <div className="p-6 text-center text-xs font-mono text-slate-400 bg-slate-950/60 rounded-lg border border-slate-800">
          No monitoring snapshots recorded yet. Load or upload a dataset to begin tracking quality trends.
        </div>
      ) : (
        <>
          {/* Trend Chart & Change Detection */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">Observed Quality &amp; Completeness Trend</span>
                <div className="flex items-center gap-3 text-[10px] font-mono">
                  <span className="text-emerald-400">━━ Quality Score</span>
                  <span className="text-cyan-400">┅┅ Completeness %</span>
                </div>
              </div>
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28 overflow-visible">
                {chronological.length > 1 && (
                  <>
                    <polyline fill="none" stroke="#10B981" strokeWidth="2.2" points={scorePoints} />
                    <polyline fill="none" stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="4 3" points={compPoints} />
                  </>
                )}
                {chronological.map((s, i) => (
                  <g key={s.id}>
                    <circle cx={getX(i)} cy={getY(s.score)} r={3.5} fill="#10B981" />
                    <circle cx={getX(i)} cy={getY(s.completenessPct)} r={2.5} fill="#38BDF8" />
                  </g>
                ))}
              </svg>
            </div>

            {changeSummary && (
              <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs">
                <div className="font-mono text-[10px] font-bold uppercase text-cyan-400">
                  Quality Change Detection
                </div>
                <p className="text-slate-200 leading-relaxed">{changeSummary.explanation}</p>
                {changeSummary.hasPrevious && (
                  <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] tabular-nums">
                    <div className="bg-slate-900 border border-slate-800 rounded p-2 text-center">
                      <span className="text-[9px] text-slate-500 block">SCORE Δ</span>
                      <span className={`font-bold ${changeSummary.scoreDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {changeSummary.scoreDelta >= 0 ? '+' : ''}{changeSummary.scoreDelta}
                      </span>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded p-2 text-center">
                      <span className="text-[9px] text-slate-500 block">NEW ANOM</span>
                      <span className="font-bold text-amber-300">
                        +{changeSummary.newlyIntroducedAnomalies.length}
                      </span>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded p-2 text-center">
                      <span className="text-[9px] text-slate-500 block">RESOLVED</span>
                      <span className="font-bold text-emerald-400">
                        {changeSummary.resolvedAnomalies.length}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Centralized Dataset Monitoring Table */}
          <div className="overflow-x-auto bg-slate-950/80 border border-slate-800 rounded-lg">
            <table className="w-full text-left text-xs font-mono tabular-nums min-w-[680px]">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 text-[10px]">
                <tr>
                  <th className="p-2.5">DATASET / VERSION</th>
                  <th className="p-2.5">PROVENANCE</th>
                  <th className="p-2.5">STATUS</th>
                  <th className="p-2.5">SCORE</th>
                  <th className="p-2.5">COMPLETENESS</th>
                  <th className="p-2.5">ANOMALIES</th>
                  <th className="p-2.5">REVIEW</th>
                  <th className="p-2.5 text-right">VALIDATED</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {snapshots.slice(0, 10).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-900/50">
                    <td className="p-2.5">
                      <div className="font-sans font-semibold text-white">{s.datasetName}</div>
                      <div className="text-[10px] text-cyan-300">{s.version}</div>
                    </td>
                    <td className="p-2.5 text-[10px] text-amber-300">{s.origin}</td>
                    <td className="p-2.5">
                      <span className={s.isValid ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {s.isValid ? 'VALID' : 'INVALID'}
                      </span>
                    </td>
                    <td className="p-2.5 font-bold text-white">{s.score}/100</td>
                    <td className="p-2.5 text-cyan-300">{s.completenessPct}%</td>
                    <td className="p-2.5 text-slate-200">{s.anomalyCount}</td>
                    <td className="p-2.5">
                      {s.needsReview ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 text-[10px]">
                          <AlertCircle className="w-3 h-3" />
                          <span>Review</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-400 text-[10px]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>OK</span>
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-right text-slate-400 text-[10px]">
                      {new Date(s.validatedAtIso).toLocaleTimeString('en-IN', { hour12: false })} IST
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
