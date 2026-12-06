import React, { useEffect, useMemo, useState } from 'react';
import { Lightbulb, Download, CheckCircle2, AlertTriangle, Check } from 'lucide-react';
import { DataQualityReport } from '../../lib/dataQualityEngine';
import { dataQualityMonitorService, QualityMonitoringSnapshot } from '../../services/dataQualityMonitorService';
import {
  buildDatasetHealthSummary,
  buildIntelligenceRecommendationsCsv,
  buildIntelligenceReportMarkdown,
  dataQualityIntelligenceService,
  QualityRecommendation,
  RecommendationPriority,
  RecommendationStatus,
} from '../../services/dataQualityIntelligenceService';

interface DataQualityIntelligencePanelProps {
  report: DataQualityReport;
}

const PRIORITY_BADGE: Record<RecommendationPriority, string> = {
  CRITICAL: 'bg-rose-950/70 text-rose-300 border-rose-500/50',
  HIGH: 'bg-orange-950/70 text-orange-300 border-orange-500/50',
  MEDIUM: 'bg-amber-950/70 text-amber-300 border-amber-500/40',
  LOW: 'bg-cyan-950/70 text-cyan-300 border-cyan-500/40',
};

const STATUS_BADGE: Record<RecommendationStatus, string> = {
  PENDING: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
  REVIEWED: 'bg-indigo-950/60 text-indigo-300 border-indigo-500/40',
  RESOLVED: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
  DISMISSED: 'bg-slate-800 text-slate-400 border-slate-700',
};

export const DataQualityIntelligencePanel: React.FC<DataQualityIntelligencePanelProps> = ({
  report,
}) => {
  const [snapshots, setSnapshots] = useState<QualityMonitoringSnapshot[]>(() =>
    dataQualityMonitorService.getSnapshots()
  );
  const [recommendations, setRecommendations] = useState<QualityRecommendation[]>(() =>
    dataQualityIntelligenceService.getRecommendations()
  );
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | RecommendationPriority>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RecommendationStatus>('ALL');

  useEffect(() => {
    return dataQualityMonitorService.subscribe(setSnapshots);
  }, []);

  useEffect(() => {
    return dataQualityIntelligenceService.subscribe(setRecommendations);
  }, []);

  useEffect(() => {
    dataQualityIntelligenceService.evaluate(report, snapshots);
  }, [report, snapshots]);

  const healthSummary = useMemo(
    () => buildDatasetHealthSummary(report, snapshots, recommendations),
    [report, snapshots, recommendations]
  );

  const filteredRecs = useMemo(() => {
    return recommendations.filter((r) => {
      const matchPrio = priorityFilter === 'ALL' || r.priority === priorityFilter;
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchPrio && matchStatus;
    });
  }, [recommendations, priorityFilter, statusFilter]);

  const handleExportMd = () => {
    const md = buildIntelligenceReportMarkdown(
      healthSummary,
      recommendations,
      report.provenance.origin
    );
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_quality_intelligence_${report.provenance.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = buildIntelligenceRecommendationsCsv(recommendations, report.provenance.origin);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_quality_recommendations_${report.provenance.version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const healthBadgeClass =
    healthSummary.overallHealth === 'HEALTHY'
      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
      : healthSummary.overallHealth === 'ATTENTION'
      ? 'bg-amber-950/70 text-amber-300 border-amber-500/40'
      : 'bg-rose-950/70 text-rose-300 border-rose-500/50';

  return (
    <div className="terminal-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Data Quality Intelligence &amp; Recommendations
              </h2>
              <span className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${healthBadgeClass}`}>
                {healthSummary.overallHealth}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Deterministic diagnostics, recurring issue tracking, and validation-verified resolution
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Export Recs (.csv)</span>
          </button>
          <button
            onClick={handleExportMd}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Intelligence (.md)</span>
          </button>
        </div>
      </div>

      {/* Dataset Health Summary: Measured Results vs Generated Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
          <div className="font-mono text-[10px] font-bold uppercase text-cyan-400">
            Measured Health Summary ({healthSummary.measuredScore}/100 · {healthSummary.unresolvedCount} Unresolved)
          </div>
          <div className="space-y-1">
            {healthSummary.strengths.map((s) => (
              <div key={s} className="text-emerald-300 flex items-center gap-1.5 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{s}</span>
              </div>
            ))}
            {healthSummary.weaknesses.map((w) => (
              <div key={w} className="text-amber-300 flex items-center gap-1.5 text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2">
          <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
            Generated Educational Assessment ({report.provenance.origin})
          </div>
          <p className="text-slate-200 leading-relaxed">{healthSummary.generatedExplanation}</p>
          {healthSummary.recurringAnomalies.length > 0 && (
            <div className="pt-1 border-t border-slate-800/80 flex flex-wrap gap-1.5 text-[10px] font-mono">
              <span className="text-slate-400">Recurring:</span>
              {healthSummary.recurringAnomalies.map((r) => (
                <span key={r.type} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300">
                  {r.type} ({r.occurrences}x)
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recommendations List + Filters */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-white">
            Actionable Recommendations ({filteredRecs.length} / {recommendations.length})
          </span>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | RecommendationPriority)}
              aria-label="Filter recommendations by priority"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecommendationStatus)}
              aria-label="Filter recommendations by status"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="REVIEWED">REVIEWED</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
          </div>
        </div>

        {filteredRecs.length === 0 ? (
          <div className="p-4 text-xs font-mono text-emerald-400">
            {recommendations.length === 0
              ? 'No data quality recommendations triggered — all validation checks passed.'
              : 'No recommendations match the selected priority or status filters.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70 max-h-72 overflow-y-auto text-xs">
            {filteredRecs.map((rec) => (
              <div key={rec.id} className="p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span className={`px-1.5 py-0.5 rounded border font-bold ${PRIORITY_BADGE[rec.priority]}`}>
                      {rec.priority}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border font-bold ${STATUS_BADGE[rec.status]}`}>
                      {rec.status}
                    </span>
                    <span className="font-sans font-bold text-xs text-white">{rec.title}</span>
                  </div>

                  {rec.status === 'PENDING' && (
                    <button
                      onClick={() => dataQualityIntelligenceService.markAsReviewed(rec.id)}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Mark Reviewed</span>
                    </button>
                  )}
                </div>

                <p className="text-slate-300">{rec.reason}</p>
                <div className="text-[11px] text-emerald-300/90">
                  <strong>Expected Benefit:</strong> {rec.expectedBenefit}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  Evidence: {rec.evidence} · Provenance: {rec.provenance}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
