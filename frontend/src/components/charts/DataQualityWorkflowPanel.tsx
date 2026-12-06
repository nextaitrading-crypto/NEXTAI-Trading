import React, { useEffect, useMemo, useState } from 'react';
import {
  Workflow, Play, GitCompare, Search, Download, Trash2,
  CheckCircle2, AlertTriangle, XCircle, RotateCcw, Check, X
} from 'lucide-react';
import { DataQualityReport } from '../../lib/dataQualityEngine';
import { ParsedHistoricalDataset } from '../../lib/historicalBacktest';
import { dataQualityMonitorService, QualityMonitoringSnapshot } from '../../services/dataQualityMonitorService';
import {
  dataQualityIntelligenceService,
  QualityRecommendation,
  RecommendationStatus,
} from '../../services/dataQualityIntelligenceService';
import {
  buildWorkflowHistoryCsv,
  buildWorkflowHistoryMarkdown,
  dataQualityWorkflowService,
  VersionComparisonResult,
  WorkflowEventType,
  WorkflowHistoryEntry,
  WorkflowOutcome,
  WorkflowRunState,
} from '../../services/dataQualityWorkflowService';

interface DataQualityWorkflowPanelProps {
  dataset: ParsedHistoricalDataset;
  report: DataQualityReport;
}

export const DataQualityWorkflowPanel: React.FC<DataQualityWorkflowPanelProps> = ({
  dataset,
  report,
}) => {
  const [wfState, setWfState] = useState<{ history: WorkflowHistoryEntry[]; runState: WorkflowRunState }>(() =>
    dataQualityWorkflowService.getState()
  );
  const [snapshots, setSnapshots] = useState<QualityMonitoringSnapshot[]>(() =>
    dataQualityMonitorService.getSnapshots()
  );
  const [recommendations, setRecommendations] = useState<QualityRecommendation[]>(() =>
    dataQualityIntelligenceService.getRecommendations()
  );

  const [reviewTab, setReviewTab] = useState<RecommendationStatus>('PENDING');
  const [snapAId, setSnapAId] = useState<string>('');
  const [snapBId, setSnapBId] = useState<string>('');
  const [comparisonResult, setComparisonResult] = useState<VersionComparisonResult | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [eventFilter, setEventFilter] = useState<'ALL' | WorkflowEventType>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | WorkflowOutcome>('ALL');

  useEffect(() => {
    return dataQualityWorkflowService.subscribe(setWfState);
  }, []);

  useEffect(() => {
    return dataQualityMonitorService.subscribe((snaps) => {
      setSnapshots(snaps);
      if (snaps.length >= 1) {
        setSnapAId((prev) => prev || snaps[0].id);
        setSnapBId((prev) => prev || (snaps[1]?.id || snaps[0].id));
      }
    });
  }, []);

  useEffect(() => {
    return dataQualityIntelligenceService.subscribe(setRecommendations);
  }, []);

  const recCounts = useMemo(
    () => ({
      PENDING: recommendations.filter((r) => r.status === 'PENDING').length,
      REVIEWED: recommendations.filter((r) => r.status === 'REVIEWED').length,
      RESOLVED: recommendations.filter((r) => r.status === 'RESOLVED').length,
      DISMISSED: recommendations.filter((r) => r.status === 'DISMISSED').length,
    }),
    [recommendations]
  );

  const visibleRecs = useMemo(
    () => recommendations.filter((r) => r.status === reviewTab),
    [recommendations, reviewTab]
  );

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wfState.history.filter((e) => {
      const matchEvent = eventFilter === 'ALL' || e.eventType === eventFilter;
      const matchOutcome = outcomeFilter === 'ALL' || e.outcome === outcomeFilter;
      const matchSearch =
        !q ||
        e.datasetName.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.datasetVersion.toLowerCase().includes(q);
      return matchEvent && matchOutcome && matchSearch;
    });
  }, [wfState.history, searchQuery, eventFilter, outcomeFilter]);

  const handleRunValidation = () => {
    dataQualityWorkflowService.runValidationWorkflow(dataset);
  };

  const handleCompare = () => {
    const a = snapshots.find((s) => s.id === snapAId);
    const b = snapshots.find((s) => s.id === snapBId);
    if (!a || !b) return;
    setComparisonResult(dataQualityWorkflowService.compareSnapshots(a, b));
  };

  const handleExportCsv = () => {
    const csv = buildWorkflowHistoryCsv(wfState.history);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_workflow_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMd = () => {
    const md = buildWorkflowHistoryMarkdown(wfState.history, report.provenance.origin);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_workflow_history_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBannerClass =
    wfState.runState.status === 'COMPLETED'
      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
      : wfState.runState.status === 'WARNING'
      ? 'bg-amber-950/50 border-amber-500/40 text-amber-300'
      : wfState.runState.status === 'FAILED'
      ? 'bg-rose-950/50 border-rose-500/40 text-rose-300'
      : 'bg-slate-950/80 border-slate-800 text-slate-300';

  return (
    <div className="terminal-card p-4 sm:p-5 space-y-5">
      {/* Header & Automated Validation Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
            <Workflow className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Data Quality Automation &amp; Workflow
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 font-mono text-[9px] text-cyan-300">
                READ_ONLY_EDUCATIONAL
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Validation workflow runner, recommendation review lifecycle, version comparison, and audit history
            </p>
          </div>
        </div>

        <button
          onClick={handleRunValidation}
          disabled={wfState.runState.status === 'RUNNING'}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5 fill-slate-950" />
          <span>Run Validation Workflow</span>
        </button>
      </div>

      {/* Validation Progress & Completion Banner */}
      <div className={`px-3.5 py-2.5 rounded-lg border text-xs font-mono flex flex-wrap items-center justify-between gap-2 ${statusBannerClass}`}>
        <div className="flex items-center gap-2">
          {wfState.runState.status === 'COMPLETED' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          {wfState.runState.status === 'WARNING' && <AlertTriangle className="w-4 h-4 shrink-0" />}
          {wfState.runState.status === 'FAILED' && <XCircle className="w-4 h-4 shrink-0" />}
          <span>[{wfState.runState.status}] {wfState.runState.message}</span>
        </div>
        <span className="text-[10px] opacity-80">{report.provenance.version}</span>
      </div>

      {/* Review Workflow & Dataset Comparison Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Review Workflow */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
            <span className="text-xs font-bold text-white">Recommendation Review Workflow</span>
            <div className="flex flex-wrap gap-1 font-mono text-[10px]">
              {(['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'] as RecommendationStatus[]).map((st) => (
                <button
                  key={st}
                  onClick={() => setReviewTab(st)}
                  className={`px-2 py-1 rounded border transition ${
                    reviewTab === st
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {st} ({recCounts[st]})
                </button>
              ))}
            </div>
          </div>

          {visibleRecs.length === 0 ? (
            <div className="p-4 text-center text-xs font-mono text-slate-400">
              No recommendations in {reviewTab} state.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
              {visibleRecs.map((rec) => (
                <div key={rec.id} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">{rec.title}</span>
                    <span className="font-mono text-[10px] text-amber-300">{rec.priority}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{rec.reason}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {rec.status === 'PENDING' && (
                      <button
                        onClick={() =>
                          dataQualityWorkflowService.recordReviewAction(
                            'REVIEW',
                            rec.id,
                            rec.title,
                            report.provenance.datasetName,
                            report.provenance.version,
                            report.provenance.origin
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-950/60 border border-indigo-500/40 text-[10px] text-indigo-300 hover:text-white"
                      >
                        <Check className="w-3 h-3" />
                        <span>Review</span>
                      </button>
                    )}
                    {(rec.status === 'PENDING' || rec.status === 'REVIEWED') && (
                      <button
                        onClick={() =>
                          dataQualityWorkflowService.recordReviewAction(
                            'DISMISS',
                            rec.id,
                            rec.title,
                            report.provenance.datasetName,
                            report.provenance.version,
                            report.provenance.origin
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-300 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                        <span>Dismiss</span>
                      </button>
                    )}
                    {rec.status !== 'PENDING' && (
                      <button
                        onClick={() =>
                          dataQualityWorkflowService.recordReviewAction(
                            'REOPEN',
                            rec.id,
                            rec.title,
                            report.provenance.datasetName,
                            report.provenance.version,
                            report.provenance.origin
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-950/50 border border-amber-500/40 text-[10px] text-amber-300 hover:text-white"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reopen</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dataset Version Comparison Workflow */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <GitCompare className="w-3.5 h-3.5 text-emerald-400" />
              <span>Dataset Version Comparison</span>
            </span>
            <button
              onClick={handleCompare}
              disabled={snapshots.length === 0}
              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-cyan-300 disabled:opacity-40"
            >
              Compare Versions
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10px]">
            <div>
              <label className="text-slate-400 block mb-1">Target Snapshot</label>
              <select
                value={snapAId}
                onChange={(e) => setSnapAId(e.target.value)}
                aria-label="Target dataset snapshot"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.datasetName} ({s.score}/100)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Reference Snapshot</label>
              <select
                value={snapBId}
                onChange={(e) => setSnapBId(e.target.value)}
                aria-label="Reference dataset snapshot"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.datasetName} ({s.score}/100)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {comparisonResult ? (
            <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
              <p className="text-slate-200">{comparisonResult.change.explanation}</p>
              <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px] text-center tabular-nums">
                <div className="bg-slate-950 border border-slate-800 rounded p-1.5">
                  <span className="text-slate-500 block">SCORE Δ</span>
                  <span className="font-bold text-white">
                    {comparisonResult.change.scoreDelta >= 0 ? '+' : ''}{comparisonResult.change.scoreDelta}
                  </span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-1.5">
                  <span className="text-slate-500 block">COMP Δ</span>
                  <span className="font-bold text-cyan-300">
                    {comparisonResult.change.completenessDelta >= 0 ? '+' : ''}{comparisonResult.change.completenessDelta}%
                  </span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-1.5">
                  <span className="text-slate-500 block">ANOM Δ</span>
                  <span className="font-bold text-amber-300">
                    {comparisonResult.change.anomalyDelta >= 0 ? '+' : ''}{comparisonResult.change.anomalyDelta}
                  </span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-1.5">
                  <span className="text-slate-500 block">CRIT Δ</span>
                  <span className="font-bold text-rose-300">
                    {comparisonResult.severityDeltas.CRITICAL >= 0 ? '+' : ''}{comparisonResult.severityDeltas.CRITICAL}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 text-center text-xs font-mono text-slate-400">
              Select two snapshots and click Compare Versions to inspect deltas.
            </div>
          )}
        </div>
      </div>

      {/* Workflow Audit History */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-white">
            Workflow Audit History ({filteredHistory.length} / {wfState.history.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportCsv}
              disabled={wfState.history.length === 0}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-200 disabled:opacity-40"
            >
              <Download className="w-3 h-3 text-amber-300" />
              <span>Export Workflow (.csv)</span>
            </button>
            <button
              onClick={handleExportMd}
              disabled={wfState.history.length === 0}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-200 disabled:opacity-40"
            >
              <Download className="w-3 h-3 text-cyan-400" />
              <span>Export Workflow (.md)</span>
            </button>
            <button
              onClick={() => dataQualityWorkflowService.clearHistory()}
              disabled={wfState.history.length === 0}
              title="Clear workflow history"
              className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-300 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3 border-b border-slate-800/80 flex flex-wrap items-center gap-2 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workflow events..."
              aria-label="Search workflow history"
              className="w-full pl-8 pr-3 py-1 bg-slate-900 border border-slate-800 rounded text-xs text-slate-200"
            />
          </div>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value as 'ALL' | WorkflowEventType)}
            aria-label="Filter workflow by event type"
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono text-[10px] text-slate-200"
          >
            <option value="ALL">All Events</option>
            <option value="VALIDATION_RUN">VALIDATION_RUN</option>
            <option value="REVIEW_ACTION">REVIEW_ACTION</option>
            <option value="DATASET_COMPARISON">DATASET_COMPARISON</option>
          </select>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value as 'ALL' | WorkflowOutcome)}
            aria-label="Filter workflow by outcome"
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono text-[10px] text-slate-200"
          >
            <option value="ALL">All Outcomes</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="WARNING">WARNING</option>
            <option value="FAILED">FAILED</option>
          </select>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="p-4 text-xs font-mono text-slate-400">
            No workflow history entries recorded yet. Click Run Validation Workflow or Review/Compare above.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70 max-h-56 overflow-y-auto text-xs">
            {filteredHistory.slice(0, 20).map((e) => (
              <div key={e.id} className="p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded border font-bold ${
                        e.outcome === 'SUCCESS'
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                          : e.outcome === 'WARNING'
                          ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                          : 'bg-rose-950/60 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      {e.outcome}
                    </span>
                    <span className="text-cyan-300 font-bold">{e.eventType}</span>
                    <span className="text-slate-400">{e.datasetVersion}</span>
                  </div>
                  <span className="text-slate-400 tabular-nums">
                    {new Date(e.timestampIso).toLocaleTimeString('en-IN', { hour12: false })} IST
                  </span>
                </div>
                <p className="text-slate-300 text-xs">{e.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
