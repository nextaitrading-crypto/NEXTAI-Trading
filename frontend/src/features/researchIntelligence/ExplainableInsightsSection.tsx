import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  BookmarkPlus,
  Download,
  AlertCircle,
  History,
  Eye,
  Trash2,
  Search,
  Link2,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type { ResearchDatasetPresetId } from '../../services/research/types';
import type {
  EvidenceSufficiency,
  ExplainableResearchInsight,
  InsightCategory,
} from '../../services/researchIntelligence/types';

interface ExplainableInsightsSectionProps {
  datasetId: ResearchDatasetPresetId;
  insights: ExplainableResearchInsight[];
  insightHistory: ExplainableResearchInsight[];
  onSelectDataset: (id: ResearchDatasetPresetId) => void;
  onGenerateInsights: () => void;
  onSaveInsight: (insight: ExplainableResearchInsight) => void;
  onViewHistoryInsight: (insight: ExplainableResearchInsight) => void;
  onDeleteHistoryInsight: (id: string) => void;
  onExportMd: () => void;
  onExportCsv: () => void;
  onExportHistoryCsv: (items: ExplainableResearchInsight[]) => void;
}

const SUFFICIENCY_BADGE: Record<EvidenceSufficiency, string> = {
  SUFFICIENT: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
  PARTIAL: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
  INSUFFICIENT: 'bg-rose-950/60 text-rose-300 border-rose-500/40',
};

const ALL_CATEGORIES: Array<'ALL' | InsightCategory> = [
  'ALL',
  'HISTORICAL_PRICE_BEHAVIOR',
  'TECHNICAL_INDICATOR_BEHAVIOR',
  'VOLATILITY_AND_RISK',
  'HISTORICAL_PATTERNS',
  'CROSS_DATASET_DIFFERENCES',
  'DATA_QUALITY_WARNINGS',
];

export const ExplainableInsightsSection: React.FC<ExplainableInsightsSectionProps> = ({
  datasetId,
  insights,
  insightHistory,
  onSelectDataset,
  onGenerateInsights,
  onSaveInsight,
  onViewHistoryInsight,
  onDeleteHistoryInsight,
  onExportMd,
  onExportCsv,
  onExportHistoryCsv,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InsightCategory>('ALL');
  const [sufficiencyFilter, setSufficiencyFilter] = useState<'ALL' | EvidenceSufficiency>('ALL');
  const [histQuery, setHistQuery] = useState('');

  const filteredInsights = useMemo(() => {
    return insights.filter((ins) => {
      const matchCat = categoryFilter === 'ALL' || ins.category === categoryFilter;
      const matchSuff = sufficiencyFilter === 'ALL' || ins.evidenceSufficiency === sufficiencyFilter;
      return matchCat && matchSuff;
    });
  }, [insights, categoryFilter, sufficiencyFilter]);

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return insightHistory.filter((item) => {
      const matchCat = categoryFilter === 'ALL' || item.category === categoryFilter;
      const matchSuff = sufficiencyFilter === 'ALL' || item.evidenceSufficiency === sufficiencyFilter;
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.datasetRef.toLowerCase().includes(q);
      return matchCat && matchSuff && matchQ;
    });
  }, [insightHistory, categoryFilter, sufficiencyFilter, histQuery]);

  return (
    <div className="space-y-4">
      {/* Controls & Filters */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              Explainable Research Intelligence
            </h3>
            <p className="text-xs text-slate-400">
              Evidence-linked insights separating measured data, calculation findings, observed relationships, and generated educational explanations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Insights Dataset"
              value={datasetId}
              onChange={(e) => onSelectDataset(e.target.value as ResearchDatasetPresetId)}
              className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
            >
              {RESEARCH_DATASET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onGenerateInsights}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              Generate &amp; Save Insights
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <select
            aria-label="Insight Category Filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | InsightCategory)}
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
          >
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
          <select
            aria-label="Insight Sufficiency Filter"
            value={sufficiencyFilter}
            onChange={(e) => setSufficiencyFilter(e.target.value as 'ALL' | EvidenceSufficiency)}
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
          >
            <option value="ALL">All Evidence Sufficiency</option>
            <option value="SUFFICIENT">SUFFICIENT</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="INSUFFICIENT">INSUFFICIENT</option>
          </select>
        </div>
      </div>

      {/* Insight Inspector Cards */}
      <div className="space-y-4">
        {filteredInsights.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
            No insights match the selected category or sufficiency filter.
          </div>
        ) : (
          filteredInsights.map((ins) => (
            <div
              key={ins.id}
              className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                      {ins.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border font-mono text-[10px] ${
                        SUFFICIENCY_BADGE[ins.evidenceSufficiency]
                      }`}
                    >
                      {ins.evidenceSufficiency}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">{ins.id}</span>
                  </div>
                  <h4 className="text-sm font-bold text-white">{ins.title}</h4>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {ins.datasetRef} · {ins.provenance} · {ins.calculationRef}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSaveInsight(ins)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save to Knowledge Base
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Measured Historical Observations
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                    {ins.measuredObservations.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                    Calculation-Based Findings
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                    {ins.calculationFindings.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {ins.observedRelationships.length > 0 && (
                <div className="bg-slate-950/60 border border-cyan-500/20 rounded-lg p-3 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Link2 className="w-3 h-3" />
                    Observed Insight Relationships (Non-Causal)
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-300">
                    {ins.observedRelationships.map((rel, i) => (
                      <li key={i}>{rel}</li>
                    ))}
                  </ul>
                </div>
              )}

              {ins.consistencySummary && (
                <div className="bg-slate-950/80 border border-indigo-500/30 rounded-lg p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                      Evidence Consistency &amp; Sufficiency Breakdown (Read-Only Educational)
                    </span>
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${SUFFICIENCY_BADGE[ins.consistencySummary.evidenceSufficiency]}`}>
                      {ins.consistencySummary.evidenceSufficiency}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] text-slate-300">
                    <div>
                      <span className="text-slate-400 font-semibold">Trend Direction: </span>
                      <span>{ins.consistencySummary.trendDirection}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">Momentum Conditions: </span>
                      <span>{ins.consistencySummary.momentumConditions}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">Evidence Sufficiency: </span>
                      <span>{ins.consistencySummary.evidenceSufficiencyDetail}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">Historical Context: </span>
                      <span>{ins.consistencySummary.historicalContext}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">Conflicting Indicators: </span>
                      <span>
                        {ins.consistencySummary.conflictingIndicators.length > 0
                          ? ins.consistencySummary.conflictingIndicators.join(' ')
                          : 'None detected in this window.'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">Uncertainty &amp; Scope: </span>
                      <span>{ins.consistencySummary.uncertainty}</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-lg p-3 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  Generated Educational Explanation (Not Verified Fact)
                </span>
                <p className="text-slate-200">{ins.generatedExplanation}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-slate-400">
                <div className="bg-slate-950/50 border border-slate-800 rounded-lg p-2.5 space-y-0.5">
                  <p>
                    <strong className="text-slate-300">Methodology:</strong> {ins.methodology}
                  </p>
                  <p>
                    <strong className="text-slate-300">Evidence:</strong>{' '}
                    {ins.evidenceReferences.join(' · ')}
                  </p>
                </div>
                <div className="bg-slate-950/50 border border-slate-800 rounded-lg p-2.5 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p>
                      <strong className="text-slate-300">Uncertainty:</strong>{' '}
                      {ins.uncertaintyExplanation}
                    </p>
                    <p>{ins.limitationsAndUncertainty.join(' ')}</p>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Insight History */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            Insight History ({filteredHistory.length} / {insightHistory.length})
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="Search saved insights..."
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
            No saved insights yet. Click &ldquo;Generate &amp; Save Insights&rdquo; above to archive insights locally.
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
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                      {item.category}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border font-mono text-[10px] ${
                        SUFFICIENCY_BADGE[item.evidenceSufficiency]
                      }`}
                    >
                      {item.evidenceSufficiency}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {item.datasetRef}
                    </span>
                  </div>
                  <p className="text-slate-200 truncate">{item.title}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewHistoryInsight(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryInsight(item.id)}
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
