import React from 'react';
import {
  Database,
  FileSearch,
  Sparkles,
  BookMarked,
  ShieldCheck,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type { ResearchDatasetBundle } from '../../services/research/types';
import type {
  IntelligenceHistoryEntry,
  IntelligenceSectionId,
} from '../../services/researchIntelligence/types';

interface IntelligenceOverviewSectionProps {
  bundles: ResearchDatasetBundle[];
  completedResearchCount: number;
  discoveredPatternCount: number;
  availableInsightCount: number;
  knowledgeCount: number;
  history: IntelligenceHistoryEntry[];
  onNavigate: (section: IntelligenceSectionId) => void;
}

export const IntelligenceOverviewSection: React.FC<IntelligenceOverviewSectionProps> = ({
  bundles,
  completedResearchCount,
  discoveredPatternCount,
  availableInsightCount,
  knowledgeCount,
  history,
  onNavigate,
}) => {
  return (
    <div className="space-y-4">
      {/* Executive Summary Cards (Actual Data Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Available Research Datasets</span>
            <Database className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">
            {RESEARCH_DATASET_OPTIONS.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Completed Research Reports: {completedResearchCount}
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Discovered Historical Patterns</span>
            <FileSearch className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">
            {discoveredPatternCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('patterns')}
            className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200"
          >
            Explore patterns <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Evidence-Backed Insights</span>
            <Sparkles className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">
            {availableInsightCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="mt-1 inline-flex items-center gap-1 text-[11px] text-indigo-300 hover:text-indigo-200"
          >
            Inspect insights <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Knowledge Base Entries</span>
            <BookMarked className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">{knowledgeCount}</p>
          <button
            type="button"
            onClick={() => onNavigate('knowledge')}
            className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:text-emerald-200"
          >
            Open knowledge base <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Dataset Provenance & Phase 57 Quality Status + Recent Intelligence Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Dataset Provenance &amp; Quality Status
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('comparison')}
              className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Compare Datasets
            </button>
          </div>
          <div className="space-y-2">
            {bundles.map((b) => (
              <div
                key={b.datasetId}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {b.qualityReport.provenance.datasetName}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {b.qualityReport.provenance.origin} · {b.qualityReport.provenance.version} ·{' '}
                    {b.bars.length} bars
                  </p>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 shrink-0">
                  {b.qualityReport.score}/100 ({b.qualityReport.grade})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              Recent Intelligence Activity ({history.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-[11px] text-cyan-300 hover:text-cyan-200"
            >
              View all
            </button>
          </div>

          {history.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
              No intelligence runs recorded yet. Run a dataset comparison, pattern scan, or insight generation to log activity.
            </div>
          ) : (
            <div className="space-y-2">
              {history.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">
                      {ev.eventType}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {ev.timestampIso.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="text-slate-200 truncate">{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
