import React, { useEffect, useMemo, useState } from 'react';
import {
  Newspaper,
  Globe,
  Landmark,
  MessageSquare,
  ShieldCheck,
  FileText,
  History,
  Search,
  Download,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
} from 'lucide-react';
import {
  buildEventResearchMarkdown,
  buildNewsSnapshotCsv,
  newsHistoryService,
} from '../../services/newsIntelligence/newsHistoryService';
import { buildNewsIntelligenceSnapshot } from '../../services/newsIntelligence/newsIntelligenceService';
import { attemptExternalNewsFetch } from '../../services/newsIntelligence/newsSourceService';
import type {
  NewsCategory,
  NewsHistoryEntry,
  NewsSectionId,
  VerificationStatus,
} from '../../services/newsIntelligence/types';

const SECTION_TABS: { id: NewsSectionId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'News Overview', icon: Newspaper },
  { id: 'timeline', label: 'Global Events Timeline', icon: Globe },
  { id: 'economic_policy', label: 'Economic & Policy News', icon: Landmark },
  { id: 'social_research', label: 'Public Social Research', icon: MessageSquare },
  { id: 'verification', label: 'Source Verification', icon: ShieldCheck },
  { id: 'reports', label: 'Event Research Reports', icon: FileText },
  { id: 'history', label: 'News History', icon: History },
];

const CATEGORY_OPTIONS: Array<{ id: NewsCategory | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All Categories' },
  { id: 'GLOBAL_EVENTS', label: 'Global Events' },
  { id: 'ECONOMY_BUSINESS', label: 'Economy & Business' },
  { id: 'GOVERNMENT_POLICY', label: 'Government & Policy' },
  { id: 'GEOPOLITICAL', label: 'Geopolitical Developments' },
  { id: 'TECHNOLOGY', label: 'Technology' },
  { id: 'FINANCIAL_MARKETS', label: 'Financial & Markets' },
];

const VERIFICATION_OPTIONS: Array<{ id: VerificationStatus | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All Verification States' },
  { id: 'CONFIRMED_BY_MULTIPLE_SOURCES', label: 'CONFIRMED_BY_MULTIPLE_SOURCES' },
  { id: 'SINGLE_SOURCE_REPORT', label: 'SINGLE_SOURCE_REPORT' },
  { id: 'CONFLICTING_REPORTS', label: 'CONFLICTING_REPORTS' },
  { id: 'UNVERIFIED_CLAIM', label: 'UNVERIFIED_CLAIM' },
];

function triggerDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function verificationBadgeClass(status: VerificationStatus): string {
  switch (status) {
    case 'CONFIRMED_BY_MULTIPLE_SOURCES':
      return 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30';
    case 'SINGLE_SOURCE_REPORT':
      return 'bg-cyan-950/50 text-cyan-300 border-cyan-500/30';
    case 'CONFLICTING_REPORTS':
      return 'bg-amber-950/50 text-amber-300 border-amber-500/30';
    case 'UNVERIFIED_CLAIM':
    default:
      return 'bg-rose-950/50 text-rose-300 border-rose-500/30';
  }
}

export const NewsIntelligencePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NewsSectionId>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<NewsCategory | 'ALL'>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<VerificationStatus | 'ALL'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<NewsHistoryEntry[]>(() => newsHistoryService.getEntries());

  useEffect(() => {
    return newsHistoryService.subscribe(setHistory);
  }, []);

  const snapshot = useMemo(
    () =>
      buildNewsIntelligenceSnapshot({
        category: categoryFilter,
        verificationStatus: verificationFilter,
        searchQuery,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    [categoryFilter, verificationFilter, searchQuery, startDate, endDate]
  );

  const selectedEvent = useMemo(
    () => snapshot.events.find((e) => e.eventId === selectedEventId) || snapshot.events[0],
    [snapshot.events, selectedEventId]
  );

  const economicPolicyArticles = useMemo(
    () =>
      snapshot.articles.filter(
        (a) =>
          a.category === 'ECONOMY_BUSINESS' ||
          a.category === 'GOVERNMENT_POLICY' ||
          a.category === 'FINANCIAL_MARKETS'
      ),
    [snapshot.articles]
  );

  const handleCheckExternalSources = () => {
    const res = attemptExternalNewsFetch(false);
    setApiNotice(res.reason);
    newsHistoryService.record('API_UNAVAILABLE', res.reason, 'ILLUSTRATIVE_SAMPLE_DATA');
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-cyan-400" />
                News & Global Events Intelligence
              </h2>
              <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono">
                READ_ONLY_EDUCATIONAL
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-500/30 font-mono">
                {snapshot.sourceStatus.origin}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {snapshot.sourceStatus.availabilityNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-slate-400 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              Last Update: {snapshot.sourceStatus.lastUpdatedIso.slice(0, 16).replace('T', ' ')} UTC
            </span>
            <button
              type="button"
              onClick={handleCheckExternalSources}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Check External Feed Status
            </button>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
          <span>{snapshot.sourceStatus.requiredCredentialsNote}</span>
        </div>

        {apiNotice && (
          <div className="text-xs text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-lg px-3 py-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{apiNotice}</span>
          </div>
        )}
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-slate-900/60 border border-slate-800 rounded-xl p-2">
        {SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-950/70 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search & Filters */}
      {activeTab !== 'history' && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search headlines, events, sources, or social posts..."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600"
            />
          </div>
          <select
            aria-label="Category Filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as NewsCategory | 'ALL')}
            className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Verification Filter"
            value={verificationFilter}
            onChange={(e) => setVerificationFilter(e.target.value as VerificationStatus | 'ALL')}
            className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
          >
            {VERIFICATION_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label="Start Date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-w-0 rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-[11px] text-white"
            />
            <input
              type="date"
              aria-label="End Date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-w-0 rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-[11px] text-white"
            />
          </div>
        </div>
      )}

      {/* TAB 1: NEWS OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Grouped Global Events</p>
              <p className="text-2xl font-bold text-white mt-1">{snapshot.events.length}</p>
              <p className="text-[10px] text-cyan-300 font-mono mt-1">
                {snapshot.articles.length} news articles
              </p>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Confirmed (Multi-Source)</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {
                  snapshot.events.filter(
                    (e) => e.verificationStatus === 'CONFIRMED_BY_MULTIPLE_SOURCES'
                  ).length
                }
              </p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">≥ 2 distinct verified sources</p>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Conflicting / Unverified</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                {
                  snapshot.events.filter(
                    (e) =>
                      e.verificationStatus === 'CONFLICTING_REPORTS' ||
                      e.verificationStatus === 'UNVERIFIED_CLAIM'
                  ).length
                }
              </p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">Requires corroboration</p>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Public Social & Duplicates</p>
              <p className="text-2xl font-bold text-white mt-1">{snapshot.socialPosts.length}</p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">
                {snapshot.duplicateArticlesDetected + snapshot.duplicatePostsDetected} duplicates flagged
              </p>
            </div>
          </div>

          {/* Articles List */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">
              Collected News Articles ({snapshot.articles.length})
            </h3>
            {snapshot.articles.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
                No news articles match your current search or date filters.
              </div>
            ) : (
              snapshot.articles.map((art) => (
                <article
                  key={art.id}
                  className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                        {art.category}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-700 font-mono text-[10px]">
                        {art.sourceType}
                      </span>
                      {art.isDuplicate && (
                        <span className="px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                          DUPLICATE_STORY
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      Published: {art.publishedAtIso}
                      {art.eventAtIso ? ` · Event: ${art.eventAtIso}` : ''}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-white">{art.headline}</h4>
                  <p className="text-xs text-slate-300">{art.summary}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                    <span>
                      Source: <strong className="text-slate-200">{art.sourceName}</strong> ({art.origin})
                    </span>
                    <a
                      href={art.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                    >
                      Original Source <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GLOBAL EVENTS TIMELINE */}
      {activeTab === 'timeline' && (
        <div className="space-y-4">
          {snapshot.events.map((evt) => (
            <div
              key={evt.eventId}
              className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                      {evt.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border font-mono text-[10px] ${verificationBadgeClass(
                        evt.verificationStatus
                      )}`}
                    >
                      {evt.verificationStatus}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {evt.distinctVerifiedSourceCount} verified source(s) · {evt.duplicateCount} duplicate(s)
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{evt.title}</h3>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-cyan-300">What Happened</span>
                  <p className="text-slate-300">{evt.whatHappened}</p>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-emerald-300">Why It Matters</span>
                  <p className="text-slate-300">{evt.whyItMatters}</p>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-amber-300">
                    What Remains Uncertain
                  </span>
                  <p className="text-slate-300">{evt.whatRemainsUncertain}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <div className="bg-emerald-950/15 border border-emerald-500/25 rounded-lg p-2.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-emerald-300">
                    Confirmed Facts
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                    {evt.confirmedFacts.length > 0 ? (
                      evt.confirmedFacts.map((f, i) => <li key={i}>{f}</li>)
                    ) : (
                      <li>No corroborated facts verified yet.</li>
                    )}
                  </ul>
                </div>
                <div className="bg-indigo-950/15 border border-indigo-500/25 rounded-lg p-2.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-indigo-300">
                    Analysis & Unverified Public Commentary
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                    {evt.analysisAndSpeculation.length > 0 ? (
                      evt.analysisAndSpeculation.map((a, i) => <li key={i}>{a}</li>)
                    ) : (
                      <li>No public commentary or analysis recorded.</li>
                    )}
                  </ul>
                </div>
              </div>

              {evt.conflictingAccounts.length > 0 && (
                <div className="bg-amber-950/20 border border-amber-500/30 rounded-lg p-2.5 text-xs space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-amber-300">
                    Conflicting Accounts (No Conclusion Invented)
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-200">
                    {evt.conflictingAccounts.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-[10px] font-semibold uppercase text-slate-400">
                  Chronological Event Timeline
                </span>
                <div className="space-y-1">
                  {evt.timeline.map((tl, i) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="text-slate-200">
                        <strong className="font-mono text-cyan-300">{tl.timestampIso}</strong> ·{' '}
                        {tl.sourceName}: {tl.label}
                      </span>
                      <span
                        className={`font-mono text-[10px] shrink-0 ${
                          tl.isVerifiedReport ? 'text-emerald-400' : 'text-rose-300'
                        }`}
                      >
                        {tl.isVerifiedReport ? 'VERIFIED_REPORT' : 'UNVERIFIED_PUBLIC_POST'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: ECONOMIC & POLICY NEWS */}
      {activeTab === 'economic_policy' && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Economic, Business, Government Policy & Market News ({economicPolicyArticles.length})
          </h3>
          {economicPolicyArticles.map((art) => (
            <div
              key={art.id}
              className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-1.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                  {art.category}
                </span>
                <span className="text-[11px] font-mono text-slate-400">{art.publishedAtIso}</span>
              </div>
              <h4 className="text-sm font-semibold text-white">{art.headline}</h4>
              <p className="text-slate-300">{art.summary}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                <span>Source: {art.sourceName}</span>
                <a
                  href={art.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                >
                  Original Link <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: PUBLIC SOCIAL RESEARCH */}
      {activeTab === 'social_research' && (
        <div className="space-y-3">
          <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-3 text-xs text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Public social media posts are strictly separated from verified news reporting and are labeled UNVERIFIED_PUBLIC_POST.
            </span>
          </div>
          {snapshot.socialPosts.map((post) => (
            <div
              key={post.id}
              className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                    {post.platform}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-950/50 text-rose-300 border border-rose-500/30 font-mono text-[10px]">
                    {post.verificationNote}
                  </span>
                  {post.isDuplicate && (
                    <span className="px-2 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                      DUPLICATE_POST
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-slate-400">{post.postedAtIso}</span>
              </div>
              <p className="font-semibold text-white">{post.authorHandle}</p>
              <p className="text-slate-200">{post.content}</p>
              <p className="text-[11px] text-slate-400">Context: {post.contextNote}</p>
              <a
                href={post.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
              >
                Original Public Post <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: SOURCE VERIFICATION */}
      {activeTab === 'verification' && (
        <div className="space-y-3">
          {snapshot.events.map((evt) => (
            <div
              key={evt.eventId}
              className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">{evt.title}</h4>
                <span
                  className={`px-2 py-0.5 rounded border font-mono text-[10px] ${verificationBadgeClass(
                    evt.verificationStatus
                  )}`}
                >
                  {evt.verificationStatus}
                </span>
              </div>
              <p className="text-slate-400">
                Distinct verified news sources: <strong className="text-white">{evt.distinctVerifiedSourceCount}</strong> ·
                Public social posts: <strong className="text-white">{evt.socialPosts.length}</strong> ·
                Duplicates flagged: <strong className="text-amber-300">{evt.duplicateCount}</strong>
              </p>
              <div className="space-y-1">
                {evt.articles.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1.5"
                  >
                    <span className="text-slate-200 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      {a.sourceName} ({a.publishedAtIso}) {a.isDuplicate ? '[DUPLICATE]' : ''}
                    </span>
                    <a
                      href={a.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                    >
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: EVENT RESEARCH REPORTS */}
      {activeTab === 'reports' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Event Research Report Export</h3>
              <p className="text-slate-400">
                Generates structured READ_ONLY_EDUCATIONAL event reports with verified vs unverified source separation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select Event for Report"
                value={selectedEvent?.eventId || ''}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
              >
                {snapshot.events.map((e) => (
                  <option key={e.eventId} value={e.eventId}>
                    {e.title.slice(0, 48)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const md = buildEventResearchMarkdown(snapshot, selectedEvent);
                  triggerDownload(md, 'nextrade_event_research_report.md', 'text/markdown;charset=utf-8');
                  newsHistoryService.record(
                    'REPORT_EXPORTED',
                    `Exported Markdown report (${selectedEvent ? selectedEvent.eventId : 'all events'}).`,
                    snapshot.sourceStatus.origin
                  );
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Export Report (.md)
              </button>
              <button
                type="button"
                onClick={() => {
                  const csv = buildNewsSnapshotCsv(snapshot);
                  triggerDownload(csv, 'nextrade_news_snapshot.csv', 'text/csv;charset=utf-8');
                  newsHistoryService.record(
                    'REPORT_EXPORTED',
                    `Exported CSV snapshot (${snapshot.articles.length} articles, ${snapshot.socialPosts.length} social posts).`,
                    snapshot.sourceStatus.origin
                  );
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                Export Snapshot (.csv)
              </button>
            </div>
          </div>

          <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] text-slate-300 whitespace-pre-wrap overflow-x-auto max-h-[420px]">
            {buildEventResearchMarkdown(snapshot, selectedEvent)}
          </pre>
        </div>
      )}

      {/* TAB 7: NEWS HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">News Intelligence Activity History</h3>
            <button
              type="button"
              onClick={() => newsHistoryService.clear()}
              disabled={history.length === 0}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700"
            >
              Clear History
            </button>
          </div>
          {history.length === 0 ? (
            <p className="text-slate-500 py-4 text-center">
              No News Intelligence activity logged yet. Export a report or check external source status to log entries.
            </p>
          ) : (
            <div className="space-y-1.5">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2"
                >
                  <div>
                    <span className="font-mono text-[10px] text-cyan-300 mr-2">{h.eventType}</span>
                    <span className="text-slate-200">{h.summary}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 shrink-0">
                    {h.timestampIso}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
