import React, { useMemo, useState } from 'react';
import {
  FileSearch,
  BookmarkPlus,
  AlertCircle,
  Calendar,
  Download,
  GitCompare,
  History,
  Eye,
  Trash2,
  Search,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type { ResearchDatasetPresetId } from '../../services/research/types';
import type {
  EvidenceSufficiency,
  HistoricalPattern,
  PatternCategory,
  PatternDiscoveryRun,
  PatternSimilarityComparison,
} from '../../services/researchIntelligence/types';

interface PatternDiscoverySectionProps {
  datasetId: ResearchDatasetPresetId;
  compareDatasetId: ResearchDatasetPresetId;
  startDate: string;
  endDate: string;
  defaultStartDate: string;
  defaultEndDate: string;
  patterns: HistoricalPattern[];
  similarity: PatternSimilarityComparison;
  patternHistory: PatternDiscoveryRun[];
  onSelectDataset: (id: ResearchDatasetPresetId) => void;
  onSelectCompareDataset: (id: ResearchDatasetPresetId) => void;
  onChangeDateRange: (start: string, end: string) => void;
  onRunDiscovery: () => void;
  onSavePattern: (pattern: HistoricalPattern) => void;
  onViewHistoryRun: (run: PatternDiscoveryRun) => void;
  onDeleteHistoryRun: (id: string) => void;
  onExportMd: () => void;
  onExportCsv: () => void;
  onExportHistoryCsv: (runs: PatternDiscoveryRun[]) => void;
}

const SUFFICIENCY_BADGE: Record<EvidenceSufficiency, string> = {
  SUFFICIENT: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
  PARTIAL: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
  INSUFFICIENT: 'bg-rose-950/60 text-rose-300 border-rose-500/40',
};

const ALL_CATEGORIES: Array<'ALL' | PatternCategory> = [
  'ALL',
  'TREND_PERSISTENCE',
  'VOLATILITY_EXPANSION',
  'VOLATILITY_COMPRESSION',
  'DRAWDOWN_RECOVERY',
  'PRICE_RANGE_BEHAVIOR',
  'MOVING_AVERAGE_RELATIONSHIP',
  'RSI_RANGE_BEHAVIOR',
  'BOLLINGER_BANDWIDTH',
  'VOLUME_CONCENTRATION',
  'INSUFFICIENT_EVIDENCE',
];

export const PatternDiscoverySection: React.FC<PatternDiscoverySectionProps> = ({
  datasetId,
  compareDatasetId,
  startDate,
  endDate,
  defaultStartDate,
  defaultEndDate,
  patterns,
  similarity,
  patternHistory,
  onSelectDataset,
  onSelectCompareDataset,
  onChangeDateRange,
  onRunDiscovery,
  onSavePattern,
  onViewHistoryRun,
  onDeleteHistoryRun,
  onExportMd,
  onExportCsv,
  onExportHistoryCsv,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | PatternCategory>('ALL');
  const [histQuery, setHistQuery] = useState('');

  const filteredPatterns = useMemo(() => {
    if (categoryFilter === 'ALL') return patterns;
    return patterns.filter((p) => p.category === categoryFilter);
  }, [patterns, categoryFilter]);

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    if (!q) return patternHistory;
    return patternHistory.filter(
      (r) => r.datasetRef.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q)
    );
  }, [patternHistory, histQuery]);

  return (
    <div className="space-y-4">
      {/* Controls & Filters */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <FileSearch className="w-4 h-4 text-amber-400" />
              Historical Pattern Discovery Intelligence
            </h3>
            <p className="text-xs text-slate-400">
              Deterministic backward-looking pattern scanner across 8 analytical families; never generates trading signals or forecasts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Primary Dataset</label>
            <select
              aria-label="Pattern Discovery Dataset"
              value={datasetId}
              onChange={(e) => onSelectDataset(e.target.value as ResearchDatasetPresetId)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
            >
              {RESEARCH_DATASET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Pattern Category Filter</label>
            <select
              aria-label="Pattern Category Filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | PatternCategory)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
            >
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-cyan-400" />
              Date Range Filter
            </label>
            <div className="flex items-center gap-1">
              <input
                type="date"
                aria-label="Pattern Start Date"
                value={startDate}
                onChange={(e) => onChangeDateRange(e.target.value, endDate)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2 py-1 text-[11px] text-white"
              />
              <input
                type="date"
                aria-label="Pattern End Date"
                value={endDate}
                onChange={(e) => onChangeDateRange(startDate, e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2 py-1 text-[11px] text-white"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => onChangeDateRange(defaultStartDate, defaultEndDate)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={onRunDiscovery}
              className="flex-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
            >
              Run Pattern Scan
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Pattern Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredPatterns.length === 0 ? (
          <div className="lg:col-span-2 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
            No patterns match the selected category filter ({categoryFilter}).
          </div>
        ) : (
          filteredPatterns.map((pat) => (
            <div
              key={pat.id}
              className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                      {pat.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border font-mono text-[10px] ${
                        SUFFICIENCY_BADGE[pat.evidenceSufficiency]
                      }`}
                    >
                      {pat.evidenceSufficiency}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-800 font-mono text-[10px]">
                      {pat.supportingRecordCount} records
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-white">{pat.title}</h4>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {pat.datasetRef} · {pat.provenance} · {pat.startDate} → {pat.endDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSavePattern(pat)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>

              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                  Supporting Observations
                </span>
                <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                  {pat.supportingObservations.map((obs, i) => (
                    <li key={i}>{obs}</li>
                  ))}
                </ul>
              </div>

              <p className="text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">Thresholds:</span> {pat.thresholdsUsed}
              </p>
              <p className="text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">Methodology:</span> {pat.methodology}
              </p>

              <div className="flex items-start gap-1.5 text-[11px] text-slate-400 bg-slate-950/50 border border-slate-800 rounded-lg p-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{pat.limitations.join(' ')}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pattern Similarity Analysis */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-cyan-400" />
              Pattern Similarity Analysis ({similarity.similarityScorePct}% Category Overlap)
            </h4>
            <p className="text-[11px] text-slate-400">
              {similarity.datasetARef} vs {similarity.datasetBRef} · Compatibility:{' '}
              <span className="font-mono text-cyan-300">{similarity.dataQualityCompatibility}</span>
            </p>
          </div>
          <select
            aria-label="Pattern Similarity Dataset B"
            value={compareDatasetId}
            onChange={(e) => onSelectCompareDataset(e.target.value as ResearchDatasetPresetId)}
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
          >
            {RESEARCH_DATASET_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                Compare vs: {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1">
            <span className="text-[10px] font-semibold uppercase text-emerald-400">
              Measured Similarity &amp; Context
            </span>
            <p className="text-slate-200">
              Shared Categories ({similarity.sharedCategories.length}):{' '}
              <span className="font-mono text-cyan-300">
                {similarity.sharedCategories.join(', ') || 'None'}
              </span>
            </p>
            <p className="text-slate-300">Duration Diff: {similarity.durationDiffBars} bars</p>
            <p className="text-slate-300">{similarity.volatilityContext}</p>
            {similarity.missingEvidenceWarnings.map((w, i) => (
              <p key={i} className="text-amber-300">
                ⚠ {w}
              </p>
            ))}
          </div>

          <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-lg p-3 space-y-1">
            <span className="text-[10px] font-semibold uppercase text-indigo-300">
              Generated Educational Explanation (Not Proof of Recurrence)
            </span>
            <p className="text-slate-200">{similarity.generatedExplanation}</p>
            <p className="text-[11px] text-slate-400 pt-1">{similarity.limitations.join(' ')}</p>
          </div>
        </div>
      </div>

      {/* Pattern Discovery History */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-amber-400" />
            Pattern Discovery History ({filteredHistory.length} / {patternHistory.length})
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="Search pattern runs..."
                className="rounded-lg bg-slate-950 border border-slate-800 pl-7 pr-2.5 py-1 text-xs text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => onExportHistoryCsv(filteredHistory)}
              disabled={filteredHistory.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              Export History (.csv)
            </button>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-slate-400">
            No saved pattern discovery runs yet. Click &ldquo;Run Pattern Scan&rdquo; above to record a run.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredHistory.map((run) => (
              <div
                key={run.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                      {run.patternCount} patterns
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {run.createdAtIso.slice(0, 19).replace('T', ' ')} UTC
                    </span>
                  </div>
                  <p className="text-slate-200 truncate">{run.summary}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewHistoryRun(run)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryRun(run.id)}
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
