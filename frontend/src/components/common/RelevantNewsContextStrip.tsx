import React, { useMemo } from 'react';
import { Newspaper, ExternalLink, AlertTriangle, ArrowRight } from 'lucide-react';
import { buildNewsIntelligenceSnapshot } from '../../services/newsIntelligence/newsIntelligenceService';
import type { PageId } from '../layout/Sidebar';

interface RelevantNewsContextStripProps {
  contextLabel: string;
  onNavigate?: (page: PageId) => void;
}

export const RelevantNewsContextStrip: React.FC<RelevantNewsContextStripProps> = ({
  contextLabel,
  onNavigate,
}) => {
  const snapshot = useMemo(() => buildNewsIntelligenceSnapshot(), []);
  const topEvents = snapshot.events.slice(0, 3);

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Newspaper className="w-4 h-4 text-cyan-400 shrink-0" />
          <h3 className="text-xs sm:text-sm font-semibold text-white">
            Relevant News & Global Events Context ({contextLabel})
          </h3>
          <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-500/30 font-mono">
            {snapshot.sourceStatus.origin}
          </span>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('news_intelligence')}
            className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 font-medium shrink-0"
          >
            Open News & Global Events
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      <p className="text-[11px] text-slate-400">
        Qualitative macro and policy context is kept strictly separate from historical OHLCV dataset calculations. Unverified public social claims are never presented as confirmed facts.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {topEvents.map((evt) => {
          const primaryArticle = evt.articles[0];
          return (
            <div
              key={evt.eventId}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                  {evt.category}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 border border-slate-700 font-mono text-[10px]">
                  {evt.verificationStatus}
                </span>
              </div>
              <p className="font-semibold text-white line-clamp-2">{evt.title}</p>
              <p className="text-[11px] text-slate-300 line-clamp-2">
                {evt.confirmedFacts[0] || evt.whatHappened}
              </p>
              {evt.verificationStatus === 'UNVERIFIED_CLAIM' && (
                <p className="text-[10px] text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  Unverified public social claim — not verified news.
                </p>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-slate-400 font-mono">
                <span>
                  {(primaryArticle?.publishedAtIso || evt.timeline[0]?.timestampIso || '').slice(0, 10)}
                </span>
                {primaryArticle?.originalUrl && (
                  <a
                    href={primaryArticle.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:underline font-sans"
                  >
                    Source <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
