import React, { useMemo, useState } from 'react';
import { BookMarked, Search, Eye, Trash2, Download, X } from 'lucide-react';
import type {
  KnowledgeBaseEntry,
  KnowledgeCategory,
} from '../../services/researchIntelligence/types';

interface KnowledgeBaseSectionProps {
  entries: KnowledgeBaseEntry[];
  onDelete: (id: string) => void;
  onExportCsv: (entries: KnowledgeBaseEntry[]) => void;
}

export const KnowledgeBaseSection: React.FC<KnowledgeBaseSectionProps> = ({
  entries,
  onDelete,
  onExportCsv,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | KnowledgeCategory>('ALL');
  const [provenanceFilter, setProvenanceFilter] = useState<
    'ALL' | 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
  >('ALL');
  const [viewing, setViewing] = useState<KnowledgeBaseEntry | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      const matchCat = categoryFilter === 'ALL' || e.category === categoryFilter;
      const matchProv = provenanceFilter === 'ALL' || e.provenance === provenanceFilter;
      const matchQ =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.datasetRef.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchProv && matchQ;
    });
  }, [entries, query, categoryFilter, provenanceFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-emerald-400" />
              Research Knowledge Base ({filtered.length} / {entries.length})
            </h3>
            <p className="text-xs text-slate-400">
              Saved findings with dataset provenance, tags, and corrupted-storage recovery.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExportCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Export Knowledge (.csv)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="sm:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search findings by title, tag, or dataset..."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-600"
            />
          </div>
          <select
            aria-label="Knowledge Category Filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | KnowledgeCategory)}
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
          >
            <option value="ALL">All Categories</option>
            <option value="PATTERN">PATTERN</option>
            <option value="INSIGHT">INSIGHT</option>
            <option value="COMPARISON">COMPARISON</option>
            <option value="DATA_QUALITY">DATA_QUALITY</option>
            <option value="METHODOLOGY">METHODOLOGY</option>
          </select>
          <select
            aria-label="Knowledge Provenance Filter"
            value={provenanceFilter}
            onChange={(e) =>
              setProvenanceFilter(
                e.target.value as 'ALL' | 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
              )
            }
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
          >
            <option value="ALL">All Provenance</option>
            <option value="ILLUSTRATIVE_SAMPLE_DATA">ILLUSTRATIVE_SAMPLE_DATA</option>
            <option value="USER_UPLOADED_CSV">USER_UPLOADED_CSV</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
            {entries.length === 0
              ? 'Knowledge base is empty. Save a comparison, discovered pattern, or explainable insight to archive it here.'
              : 'No knowledge entries match your current filters.'}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 font-mono text-[10px]">
                      {item.category}
                    </span>
                    <span className="font-semibold text-white truncate">{item.title}</span>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-950/50 text-cyan-300 border border-cyan-500/30 font-mono text-[10px]">
                      {item.provenance}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {item.datasetRef} · Tags: {item.tags.join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewing(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (viewing?.id === item.id) setViewing(null);
                      onDelete(item.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-950/40 hover:bg-rose-950/70 text-rose-300 border border-rose-500/40"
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

      {viewing && (
        <div className="bg-slate-900/80 border border-indigo-500/40 rounded-xl p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-white">{viewing.title}</h4>
            <button
              type="button"
              onClick={() => setViewing(null)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="font-mono text-[11px] text-cyan-300">
            {viewing.datasetRef} · {viewing.provenance} · {viewing.calculationRef}
          </p>
          <p className="text-slate-200">{viewing.summary}</p>
          <ul className="list-disc list-inside space-y-0.5 text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            {viewing.details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
