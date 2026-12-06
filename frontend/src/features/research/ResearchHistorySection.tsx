import React, { useMemo, useState } from 'react';
import { Search, Eye, Trash2, Download, History } from 'lucide-react';
import type { ResearchReport } from '../../services/research/types';

interface ResearchHistorySectionProps {
  reports: ResearchReport[];
  onViewReport: (report: ResearchReport) => void;
  onDeleteReport: (id: string) => void;
  onExportReportMd: (report: ResearchReport) => void;
  onExportReportCsv: (report: ResearchReport) => void;
  onExportHistoryCsv: (reports: ResearchReport[]) => void;
}

export const ResearchHistorySection: React.FC<ResearchHistorySectionProps> = ({
  reports,
  onViewReport,
  onDeleteReport,
  onExportReportMd,
  onExportReportCsv,
  onExportHistoryCsv,
}) => {
  const [query, setQuery] = useState('');
  const [provenanceFilter, setProvenanceFilter] = useState<
    'ALL' | 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
  >('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      const matchProv = provenanceFilter === 'ALL' || r.provenance === provenanceFilter;
      const matchQuery =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.datasetName.toLowerCase().includes(q) ||
        r.methodologyLabel.toLowerCase().includes(q);
      return matchProv && matchQuery;
    });
  }, [reports, query, provenanceFilter]);

  return (
    <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-400" />
            Research History ({filtered.length} / {reports.length})
          </h3>
          <p className="text-xs text-slate-400">
            Persisted locally with report versioning and safe recovery for corrupted storage.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onExportHistoryCsv(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export History (.csv)
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved reports by title, dataset, or methodology..."
            className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={provenanceFilter}
          onChange={(e) =>
            setProvenanceFilter(
              e.target.value as 'ALL' | 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
            )
          }
          className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
        >
          <option value="ALL">All Provenance</option>
          <option value="ILLUSTRATIVE_SAMPLE_DATA">ILLUSTRATIVE_SAMPLE_DATA</option>
          <option value="USER_UPLOADED_CSV">USER_UPLOADED_CSV</option>
        </select>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
          {reports.length === 0
            ? 'No saved research reports yet. Generate and save a report in AI Research Reports.'
            : 'No saved research reports match your current search or provenance filter.'}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((rep) => (
            <div
              key={rep.id}
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-white truncate">{rep.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/40 font-mono">
                    v{rep.reportVersion || 1}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/50 text-cyan-300 border border-cyan-500/30 font-mono">
                    {rep.provenance}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {rep.datasetName} ({rep.datasetVersion}) · Quality {rep.qualityScore}/100 ·{' '}
                  {rep.createdAtIso.slice(0, 19).replace('T', ' ')} UTC
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onViewReport(rep)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View
                </button>
                <button
                  type="button"
                  onClick={() => onExportReportMd(rep)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  .md
                </button>
                <button
                  type="button"
                  onClick={() => onExportReportCsv(rep)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  .csv
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteReport(rep.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-rose-950/40 hover:bg-rose-950/70 text-rose-300 border border-rose-500/40"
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
  );
};
