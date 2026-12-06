import React, { useMemo, useState } from 'react';
import { History, Download, Search } from 'lucide-react';
import type {
  IntelligenceEventType,
  IntelligenceHistoryEntry,
  IntelligenceOutcome,
} from '../../services/researchIntelligence/types';

interface IntelligenceHistorySectionProps {
  entries: IntelligenceHistoryEntry[];
  onExportCsv: (entries: IntelligenceHistoryEntry[]) => void;
}

export const IntelligenceHistorySection: React.FC<IntelligenceHistorySectionProps> = ({
  entries,
  onExportCsv,
}) => {
  const [query, setQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<'ALL' | IntelligenceEventType>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | IntelligenceOutcome>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      const matchEvt = eventFilter === 'ALL' || e.eventType === eventFilter;
      const matchOut = outcomeFilter === 'ALL' || e.outcome === outcomeFilter;
      const matchQ =
        !q ||
        e.summary.toLowerCase().includes(q) ||
        e.datasetRef.toLowerCase().includes(q);
      return matchEvt && matchOut && matchQ;
    });
  }, [entries, query, eventFilter, outcomeFilter]);

  return (
    <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-400" />
            Intelligence History ({filtered.length} / {entries.length})
          </h3>
          <p className="text-xs text-slate-400">
            Audit trail of dataset comparisons, pattern scans, generated insights, and knowledge saves.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onExportCsv(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export History (.csv)
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter history by dataset or summary..."
            className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-600"
          />
        </div>
        <select
          aria-label="Intelligence Event Filter"
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value as 'ALL' | IntelligenceEventType)}
          className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">All Events</option>
          <option value="DATASET_COMPARISON">DATASET_COMPARISON</option>
          <option value="PATTERN_DISCOVERY">PATTERN_DISCOVERY</option>
          <option value="INSIGHT_GENERATION">INSIGHT_GENERATION</option>
          <option value="KNOWLEDGE_SAVED">KNOWLEDGE_SAVED</option>
        </select>
        <select
          aria-label="Intelligence Outcome Filter"
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value as 'ALL' | IntelligenceOutcome)}
          className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">All Outcomes</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="WARNING">WARNING</option>
          <option value="INSUFFICIENT">INSUFFICIENT</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
          {entries.length === 0
            ? 'No intelligence history recorded yet.'
            : 'No history entries match your current filters.'}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((ev) => (
            <div
              key={ev.id}
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                    {ev.eventType}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 font-mono text-[10px]">
                    {ev.outcome}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{ev.datasetRef}</span>
                </div>
                <p className="text-slate-200">{ev.summary}</p>
              </div>
              <span className="font-mono text-[10px] text-slate-500 shrink-0">
                {ev.timestampIso.slice(0, 19).replace('T', ' ')} UTC
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
