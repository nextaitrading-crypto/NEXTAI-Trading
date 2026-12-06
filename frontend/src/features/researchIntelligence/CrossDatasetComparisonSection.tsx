import React, { useMemo, useState } from 'react';
import {
  GitCompare,
  AlertTriangle,
  Download,
  BookmarkPlus,
  History,
  Eye,
  Trash2,
  Search,
  AlertCircle,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type { ResearchDatasetPresetId } from '../../services/research/types';
import type {
  DatasetCompatibilityStatus,
  DatasetComparisonReport,
} from '../../services/researchIntelligence/types';

interface CrossDatasetComparisonSectionProps {
  datasetAId: ResearchDatasetPresetId;
  datasetBId: ResearchDatasetPresetId;
  report: DatasetComparisonReport;
  comparisonHistory: DatasetComparisonReport[];
  onSelectPair: (a: ResearchDatasetPresetId, b: ResearchDatasetPresetId) => void;
  onRunComparison: () => void;
  onSaveToKnowledge: () => void;
  onViewHistoryReport: (rep: DatasetComparisonReport) => void;
  onDeleteHistoryReport: (id: string) => void;
  onExportMd: () => void;
  onExportCsv: () => void;
}

const COMPAT_BADGE: Record<DatasetCompatibilityStatus, string> = {
  COMPATIBLE: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
  PARTIALLY_COMPATIBLE: 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40',
  LIMITED: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
  INSUFFICIENT_DATA: 'bg-rose-950/60 text-rose-300 border-rose-500/40',
};

function buildPolyline(values: number[], W: number, H: number, minVal: number, maxVal: number): string {
  if (values.length < 2) return '';
  const span = maxVal - minVal || 1;
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * W;
      const y = H - ((v - minVal) / span) * (H - 14) - 7;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const CrossDatasetComparisonSection: React.FC<CrossDatasetComparisonSectionProps> = ({
  datasetAId,
  datasetBId,
  report,
  comparisonHistory,
  onSelectPair,
  onRunComparison,
  onSaveToKnowledge,
  onViewHistoryReport,
  onDeleteHistoryReport,
  onExportMd,
  onExportCsv,
}) => {
  const [histQuery, setHistQuery] = useState('');
  const [compatFilter, setCompatFilter] = useState<'ALL' | DatasetCompatibilityStatus>('ALL');

  const normChart = useMemo(() => {
    const all = [...report.normalizedSeriesA, ...report.normalizedSeriesB];
    if (all.length < 2) return null;
    const minV = Math.min(...all);
    const maxV = Math.max(...all);
    return {
      W: 640,
      H: 130,
      minV,
      maxV,
      lineA: buildPolyline(report.normalizedSeriesA, 640, 130, minV, maxV),
      lineB: buildPolyline(report.normalizedSeriesB, 640, 130, minV, maxV),
    };
  }, [report.normalizedSeriesA, report.normalizedSeriesB]);

  const ddChart = useMemo(() => {
    const all = [...report.drawdownSeriesA, ...report.drawdownSeriesB];
    if (all.length < 2) return null;
    const minV = Math.min(0, ...all);
    return {
      W: 640,
      H: 130,
      minV,
      lineA: buildPolyline(report.drawdownSeriesA, 640, 130, minV, 0),
      lineB: buildPolyline(report.drawdownSeriesB, 640, 130, minV, 0),
    };
  }, [report.drawdownSeriesA, report.drawdownSeriesB]);

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return comparisonHistory.filter((item) => {
      const matchCompat = compatFilter === 'ALL' || item.compatibilityStatus === compatFilter;
      const matchQ =
        !q ||
        item.datasetARef.toLowerCase().includes(q) ||
        item.datasetBRef.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return matchCompat && matchQ;
    });
  }, [comparisonHistory, histQuery, compatFilter]);

  const maxVol = Math.max(
    1,
    ...report.volatilityBars.flatMap((v) => [v.valueA ?? 0, v.valueB ?? 0])
  );

  return (
    <div className="space-y-4">
      {/* Controls & Compatibility Badge */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-cyan-400" />
                Advanced Cross-Dataset Comparison
              </h3>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  COMPAT_BADGE[report.compatibilityStatus]
                }`}
              >
                {report.compatibilityStatus}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              A: {report.datasetARef} ({report.timeframeA}, {report.provenanceA}) vs B: {report.datasetBRef} ({report.timeframeB}, {report.provenanceB})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSaveToKnowledge}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save to Knowledge Base
            </button>
            <button
              type="button"
              onClick={onExportMd}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              .md
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              .csv
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Dataset A</label>
            <select
              aria-label="Comparison Dataset A"
              value={datasetAId}
              onChange={(e) => onSelectPair(e.target.value as ResearchDatasetPresetId, datasetBId)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
            >
              {RESEARCH_DATASET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Dataset B</label>
            <select
              aria-label="Comparison Dataset B"
              value={datasetBId}
              onChange={(e) => onSelectPair(datasetAId, e.target.value as ResearchDatasetPresetId)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
            >
              {RESEARCH_DATASET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={onRunComparison}
              className="w-full rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 text-xs font-semibold"
            >
              Save Comparison Run
            </button>
          </div>
        </div>
      </div>

      {/* Compatibility Warnings */}
      {report.compatibilityWarnings.length > 0 && (
        <div className="bg-amber-950/20 border border-amber-500/40 rounded-xl p-3 space-y-1 text-xs text-amber-200">
          <div className="flex items-center gap-1.5 font-semibold text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Dataset Compatibility Assessment ({report.compatibilityStatus})
          </div>
          <ul className="list-disc list-inside space-y-0.5 text-amber-200/90">
            {report.compatibilityWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Visualizations: Normalized Performance & Drawdown Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white">
              Normalized Historical Performance (Base = 100)
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              <span className="text-cyan-400">■ A</span> · <span className="text-amber-400">■ B</span>
            </span>
          </div>
          {normChart ? (
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <svg viewBox={`0 0 ${normChart.W} ${normChart.H}`} className="w-full h-32">
                <polyline fill="none" stroke="#22d3ee" strokeWidth="1.8" points={normChart.lineA} />
                <polyline fill="none" stroke="#f59e0b" strokeWidth="1.8" points={normChart.lineB} />
              </svg>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-slate-400">
              Insufficient bars for normalized performance chart.
            </div>
          )}
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white">Drawdown Comparison (%)</span>
            <span className="font-mono text-[10px] text-slate-400">
              <span className="text-cyan-400">■ A</span> · <span className="text-rose-400">■ B</span>
            </span>
          </div>
          {ddChart ? (
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <svg viewBox={`0 0 ${ddChart.W} ${ddChart.H}`} className="w-full h-32">
                <polyline fill="none" stroke="#22d3ee" strokeWidth="1.8" points={ddChart.lineA} />
                <polyline fill="none" stroke="#f43f5e" strokeWidth="1.8" points={ddChart.lineB} />
              </svg>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-slate-400">
              Insufficient bars for drawdown comparison.
            </div>
          )}
        </div>
      </div>

      {/* Volatility & Data Quality Comparison Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <h4 className="font-semibold text-white">Volatility Comparison (Annualized %)</h4>
          <div className="space-y-2.5">
            {report.volatilityBars.map((vb) => (
              <div key={vb.label} className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-300">{vb.label}</span>
                  <span className="text-slate-400">
                    A: {vb.valueA !== null ? `${vb.valueA.toFixed(2)}%` : 'N/A'} | B:{' '}
                    {vb.valueB !== null ? `${vb.valueB.toFixed(2)}%` : 'N/A'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-cyan-500/80"
                      style={{
                        width: `${Math.max(4, Math.round(((vb.valueA ?? 0) / maxVol) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500/80"
                      style={{
                        width: `${Math.max(4, Math.round(((vb.valueB ?? 0) / maxVol) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <h4 className="font-semibold text-white">Data Quality &amp; Completeness Comparison</h4>
          <div className="space-y-2.5">
            {report.qualityBars.map((qb) => (
              <div key={qb.label} className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-300">{qb.label}</span>
                  <span className="text-slate-400">
                    A: {qb.valueA} | B: {qb.valueB}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-500/80" style={{ width: `${qb.valueA}%` }} />
                  </div>
                  <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div className="h-full bg-indigo-500/80" style={{ width: `${qb.valueB}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[640px]">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Metric</th>
              <th className="py-2 pr-3">Dataset A ({report.provenanceA})</th>
              <th className="py-2 pr-3">Dataset B ({report.provenanceB})</th>
              <th className="py-2">Observed Difference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {report.rows.map((row) => (
              <tr key={`${row.category}-${row.metric}`}>
                <td className="py-2 pr-3 font-mono text-[10px] text-cyan-300">{row.category}</td>
                <td className="py-2 pr-3 font-medium text-white">{row.metric}</td>
                <td className="py-2 pr-3 font-mono text-slate-200">{row.valueA}</td>
                <td className="py-2 pr-3 font-mono text-slate-200">{row.valueB}</td>
                <td className="py-2 font-mono text-[11px] text-slate-400">{row.differenceNote}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Evidence-Based Comparison Report */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <h4 className="font-semibold text-white">Evidence-Based Comparison Summary</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1">
            <span className="text-[10px] font-semibold uppercase text-emerald-400">
              Measured Differences &amp; Similarities
            </span>
            <ul className="list-disc list-inside space-y-0.5 text-slate-200">
              {report.measuredDifferences.map((d, i) => (
                <li key={`d-${i}`}>{d}</li>
              ))}
              {report.similarities.map((s, i) => (
                <li key={`s-${i}`}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-lg p-3 space-y-1">
            <span className="text-[10px] font-semibold uppercase text-indigo-300">
              Generated Educational Interpretation (Not Verified Fact)
            </span>
            <ul className="list-disc list-inside space-y-0.5 text-slate-200">
              {report.educationalInterpretation.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-start gap-2 text-[11px] text-slate-400">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-slate-300">Methodology &amp; Limitations:</strong> {report.methodology}{' '}
            {report.limitationsAndUncertainty.join(' ')}
          </span>
        </div>
      </div>

      {/* Local Comparison History */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-400" />
            Comparison History ({filteredHistory.length} / {comparisonHistory.length})
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="Search comparisons..."
                className="rounded-lg bg-slate-950 border border-slate-800 pl-7 pr-2.5 py-1 text-xs text-white"
              />
            </div>
            <select
              aria-label="Comparison Compatibility Filter"
              value={compatFilter}
              onChange={(e) =>
                setCompatFilter(e.target.value as 'ALL' | DatasetCompatibilityStatus)
              }
              className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
            >
              <option value="ALL">All Status</option>
              <option value="COMPATIBLE">COMPATIBLE</option>
              <option value="PARTIALLY_COMPATIBLE">PARTIALLY_COMPATIBLE</option>
              <option value="LIMITED">LIMITED</option>
              <option value="INSUFFICIENT_DATA">INSUFFICIENT_DATA</option>
            </select>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-slate-400">
            No saved comparison runs yet. Click &ldquo;Save Comparison Run&rdquo; above to archive this comparison.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                        COMPAT_BADGE[item.compatibilityStatus]
                      }`}
                    >
                      {item.compatibilityStatus}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {item.createdAtIso.slice(0, 19).replace('T', ' ')} UTC
                    </span>
                  </div>
                  <p className="text-slate-200 truncate">{item.summary}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewHistoryReport(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryReport(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-950/40 hover:bg-rose-950/70 text-rose-300 border border-rose-500/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
