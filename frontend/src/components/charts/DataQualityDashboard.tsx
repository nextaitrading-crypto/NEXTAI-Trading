import React, { useMemo, useState } from 'react';
import {
  ShieldCheck, AlertTriangle, Download, Database, GitCompare, CheckCircle2,
  Info, Eye, X
} from 'lucide-react';
import {
  ANOMALY_SEVERITY_RULES,
  AnomalySeverity,
  AnomalyType,
  buildAnomalyInvestigationCsv,
  buildDataQualityReportMarkdown,
  DataAnomaly,
  DataQualityReport,
  DatasetComparison,
} from '../../lib/dataQualityEngine';

interface DataQualityDashboardProps {
  report: DataQualityReport;
  comparison: DatasetComparison;
}

const SEVERITY_BADGE: Record<AnomalySeverity, string> = {
  CRITICAL: 'bg-rose-950/70 text-rose-300 border-rose-500/50',
  HIGH: 'bg-orange-950/70 text-orange-300 border-orange-500/50',
  MEDIUM: 'bg-amber-950/70 text-amber-300 border-amber-500/40',
  LOW: 'bg-cyan-950/70 text-cyan-300 border-cyan-500/40',
};

export const DataQualityDashboard: React.FC<DataQualityDashboardProps> = ({
  report,
  comparison,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'ALL' | AnomalySeverity>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AnomalyType>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [selectedAnomalyId, setSelectedAnomalyId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);

  const filteredAnomalies = useMemo(() => {
    const startMs = fromDate ? Date.parse(`${fromDate}T00:00:00.000Z`) : -Infinity;
    const endMs = toDate ? Date.parse(`${toDate}T23:59:59.999Z`) : Infinity;

    return report.anomalies.filter((a) => {
      const tsMs = Date.parse(a.timestamp);
      const matchesSev = severityFilter === 'ALL' || a.severity === severityFilter;
      const matchesType = typeFilter === 'ALL' || a.type === typeFilter;
      const matchesDate = tsMs >= startMs && tsMs <= endMs;
      return matchesSev && matchesType && matchesDate;
    });
  }, [report.anomalies, severityFilter, typeFilter, fromDate, toDate]);

  const selectedAnomaly: DataAnomaly | null = useMemo(
    () => report.anomalies.find((a) => a.id === selectedAnomalyId) || null,
    [report.anomalies, selectedAnomalyId]
  );

  const handleDownloadMarkdown = () => {
    const md = buildDataQualityReportMarkdown(report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_data_quality_${report.provenance.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    const csv = buildAnomalyInvestigationCsv(report);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_anomalies_${report.provenance.version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scoreColor =
    report.score >= 90
      ? 'text-emerald-400'
      : report.score >= 75
      ? 'text-cyan-400'
      : report.score >= 50
      ? 'text-amber-400'
      : 'text-rose-400';

  const maxAnomCount = Math.max(...report.anomalyDistribution.map((d) => d.count), 1);

  return (
    <div className="terminal-card p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Centralized Data Quality &amp; Anomaly Explainability
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-[9px] font-bold">
                {report.provenance.origin}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Severity classification (LOW–CRITICAL), observed vs. expected explainability, and investigation exports
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowRules((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-slate-300 transition"
          >
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>{showRules ? 'Hide Rules' : 'Severity Rules'}</span>
          </button>
          <button
            onClick={handleDownloadCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Export Anomalies (.csv)</span>
          </button>
          <button
            onClick={handleDownloadMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Download Quality Report (.md)</span>
          </button>
        </div>
      </div>

      {/* Collapsible Transparent Severity Rules */}
      {showRules && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs">
          <div className="font-mono text-[10px] font-bold uppercase text-cyan-400">
            Transparent Severity Rules &amp; Thresholds
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {ANOMALY_SEVERITY_RULES.map((r) => (
              <div key={r.severity} className="flex items-start gap-2 bg-slate-900/70 border border-slate-800 rounded p-2">
                <span className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold border shrink-0 ${SEVERITY_BADGE[r.severity]}`}>
                  {r.severity}
                </span>
                <span className="text-slate-300 text-[11px]">{r.rule}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Row: Score + Provenance + Dataset Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 text-xs">
        {/* 1. Overall Score & Deductions */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-slate-400 uppercase">Overall Quality Score</span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] font-bold text-white">
              {report.grade}
            </span>
          </div>
          <div className={`text-3xl font-mono font-bold tabular-nums ${scoreColor}`}>
            {report.score} <span className="text-sm text-slate-500">/ 100</span>
          </div>
          <div className="space-y-1 pt-1 border-t border-slate-800/80 text-[11px]">
            {report.scoreBreakdown.length === 0 ? (
              <div className="text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Zero deductions — all checks passed.</span>
              </div>
            ) : (
              report.scoreBreakdown.map((d, idx) => (
                <div key={idx} className="text-slate-300">
                  <span className="font-mono text-amber-300 font-bold">-{d.deduction}</span>{' '}
                  <strong className="text-white">{d.factor}:</strong> {d.reason}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 2. Data Provenance & Severity Distribution */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 uppercase">
            <Database className="w-3.5 h-3.5 text-indigo-400" />
            <span>Provenance &amp; Severity Summary</span>
          </div>
          <div className="space-y-1 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Source:</span>
              <span className="text-slate-200 text-right">{report.provenance.source}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Version:</span>
              <span className="text-cyan-300 text-right">{report.provenance.version}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Chronological:</span>
              <span className={report.validation.chronologicalOrder ? 'text-emerald-400' : 'text-rose-400'}>
                {report.validation.chronologicalOrder ? 'ASCENDING_OK' : 'UNSORTED'}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-slate-800/80 font-mono text-[10px] text-center tabular-nums">
            {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as AnomalySeverity[]).map((sev) => (
              <div key={sev} className={`rounded border p-1 ${SEVERITY_BADGE[sev]}`}>
                <div className="text-[8px]">{sev}</div>
                <div className="font-bold text-xs">{report.severityDistribution[sev]}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Dataset Comparison */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 uppercase">
            <GitCompare className="w-3.5 h-3.5 text-emerald-400" />
            <span>Comparison vs. Baseline</span>
          </div>
          <div className="text-[11px] text-slate-400">
            Baseline: <strong className="text-slate-200">{comparison.baselineName}</strong> ({comparison.baselineScore}/100)
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] tabular-nums">
            <div className="bg-slate-900 border border-slate-800 rounded p-2 text-center">
              <span className="text-[9px] text-slate-500 block">SCORE Δ</span>
              <span className={`font-bold ${comparison.scoreDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {comparison.scoreDelta >= 0 ? '+' : ''}{comparison.scoreDelta}
              </span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded p-2 text-center">
              <span className="text-[9px] text-slate-500 block">ROWS Δ</span>
              <span className="font-bold text-white">
                {comparison.validRowsDelta >= 0 ? '+' : ''}{comparison.validRowsDelta}
              </span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded p-2 text-center">
              <span className="text-[9px] text-slate-500 block">ANOM Δ</span>
              <span className={`font-bold ${comparison.anomalyDelta <= 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                {comparison.anomalyDelta >= 0 ? '+' : ''}{comparison.anomalyDelta}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Anomaly Distribution & Completeness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
          <div className="font-semibold text-white">Anomaly Distribution</div>
          <div className="space-y-2">
            {report.anomalyDistribution.map((item) => (
              <div key={item.type} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{item.type}</span>
                  <span className="font-mono text-slate-200 tabular-nums">{item.count}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.count > 0 ? 'bg-amber-400' : 'bg-emerald-500/40'}`}
                    style={{ width: `${item.count > 0 ? Math.max(8, Math.round((item.count / maxAnomCount) * 100)) : 4}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
          <div className="font-semibold text-white">Completeness &amp; Missing-Data Profile</div>
          <div className="space-y-2">
            {report.completenessBuckets.map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{b.label}</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{b.validPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.validPct >= 90 ? 'bg-emerald-400' : b.validPct >= 60 ? 'bg-amber-400' : 'bg-rose-400'
                    }`}
                    style={{ width: `${Math.max(4, b.validPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Anomaly Explainability Detail Panel */}
      {selectedAnomaly && (
        <div className="bg-slate-950 border border-cyan-500/40 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${SEVERITY_BADGE[selectedAnomaly.severity]}`}>
                {selectedAnomaly.severity}
              </span>
              <span className="font-bold text-white">{selectedAnomaly.type}</span>
              <span className="text-slate-400">{selectedAnomaly.timestamp}</span>
            </div>
            <button
              onClick={() => setSelectedAnomalyId(null)}
              aria-label="Close anomaly detail"
              className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="font-mono text-[10px] font-bold uppercase text-cyan-400">
                Measured Historical Data
              </div>
              <div className="font-mono text-[11px] text-slate-200 space-y-1 tabular-nums">
                <div><strong>Observed Value:</strong> {selectedAnomaly.observedValue}</div>
                <div><strong>Expected Range:</strong> {selectedAnomaly.expectedRange}</div>
                <div><strong>Detection Method:</strong> {selectedAnomaly.detectionMethod}</div>
                {selectedAnomaly.affectedRecord.close !== undefined && (
                  <div className="text-slate-400">
                    OHLCV: O {selectedAnomaly.affectedRecord.open} · H {selectedAnomaly.affectedRecord.high} · L {selectedAnomaly.affectedRecord.low} · C {selectedAnomaly.affectedRecord.close} · V {selectedAnomaly.affectedRecord.volume}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
                Generated Educational Explanation
              </div>
              <p className="text-slate-200 leading-relaxed">{selectedAnomaly.explanation}</p>
              <div className="text-[10px] font-mono text-slate-400 pt-1">
                Provenance: {report.provenance.origin} · Automated diagnostic only (not market advice).
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chronological Historical Anomaly Timeline + Filters */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-white flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Historical Anomaly Timeline ({filteredAnomalies.length} / {report.anomalies.length})</span>
          </span>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | AnomalySeverity)}
              aria-label="Filter anomalies by severity"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | AnomalyType)}
              aria-label="Filter anomalies by type"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
            >
              <option value="ALL">All Types</option>
              <option value="PRICE_SPIKE">PRICE_SPIKE</option>
              <option value="VOLUME_SPIKE">VOLUME_SPIKE</option>
              <option value="MISSING_INTERVAL">MISSING_INTERVAL</option>
              <option value="FLAT_BAR">FLAT_BAR</option>
              <option value="ZERO_VOLUME">ZERO_VOLUME</option>
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="Anomaly filter start date"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="Anomaly filter end date"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
          </div>
        </div>

        {filteredAnomalies.length === 0 ? (
          <div className="p-4 text-xs font-mono text-emerald-400">
            {report.anomalies.length === 0
              ? 'No price spikes, volume spikes, flat bars, or missing intervals detected in this dataset.'
              : 'No anomalies match the selected severity, type, or date filters.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70 max-h-64 overflow-y-auto text-xs">
            {filteredAnomalies.slice(0, 25).map((a) => (
              <div key={a.id} className="p-3 space-y-1 hover:bg-slate-900/50 transition">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded font-bold border ${SEVERITY_BADGE[a.severity]}`}>
                      {a.severity}
                    </span>
                    <span className="text-white font-bold">{a.type}</span>
                    <span className="text-cyan-300">Observed: {a.observedValue}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">{a.timestamp}</span>
                    <button
                      onClick={() => setSelectedAnomalyId(selectedAnomalyId === a.id ? null : a.id)}
                      className="text-cyan-400 hover:text-cyan-300 font-sans font-medium inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Inspect</span>
                    </button>
                  </div>
                </div>
                <p className="text-slate-300 text-xs">{a.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
