import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Newspaper,
  Globe,
  MessageSquare,
  ShieldCheck,
  Server,
  Search,
  ExternalLink,
  AlertTriangle,
  Clock,
  RefreshCw,
  Bookmark,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { api } from '../../services/api';
import {
  formatUtcTimestamp,
  isSafeHttpUrl,
  normalizeVerificationStatus,
} from '../../services/newsIntelligence/newsVerificationService';
import {
  GLOBAL_EVENT_CATEGORIES,
  loadLiveNewsWorkspace,
  type LiveEventCluster,
  type LiveNewsArticle,
  type LiveNewsWorkspacePayload,
  type LiveVerificationStatus,
} from '../../services/newsIntelligence/newsIntelApiService';

type WorkspaceTab = 'feed' | 'timeline' | 'social' | 'verification' | 'providers';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'feed', label: 'Global News Feed', icon: Newspaper },
  { id: 'timeline', label: 'Global Events Timeline', icon: Globe },
  { id: 'social', label: 'Public Social Research', icon: MessageSquare },
  { id: 'verification', label: 'Source Verification', icon: ShieldCheck },
  { id: 'providers', label: 'Providers & Health', icon: Server },
];

const VERIFICATION_STATUSES: LiveVerificationStatus[] = [
  'VERIFIED_BY_MULTIPLE_SOURCES',
  'SINGLE_SOURCE_REPORT',
  'DEVELOPING',
  'UNVERIFIED_CLAIM',
  'DISPUTED',
  'OUTDATED',
];

function badgeClass(status: string): string {
  switch (status) {
    case 'VERIFIED_BY_MULTIPLE_SOURCES':
    case 'CONFIRMED_BY_MULTIPLE_SOURCES':
    case 'CONNECTED':
      return 'bg-emerald-950/80 text-emerald-200 border-emerald-500/50';
    case 'SINGLE_SOURCE_REPORT':
    case 'DEVELOPING':
      return 'bg-cyan-950/80 text-cyan-200 border-cyan-500/50';
    case 'DISPUTED':
    case 'CONFLICTING_REPORTS':
    case 'CONFIG_REQUIRED':
    case 'DEGRADED':
      return 'bg-amber-950/80 text-amber-200 border-amber-500/50';
    case 'OUTDATED':
      return 'bg-slate-800/90 text-slate-200 border-slate-500/50';
    case 'UNVERIFIED_CLAIM':
    case 'PUBLIC_DISCUSSION_UNVERIFIED':
    default:
      return 'bg-rose-950/80 text-rose-200 border-rose-500/50';
  }
}

function formatUtc(iso?: string | null): string {
  return formatUtcTimestamp(iso);
}

function categoryLabel(id: string): string {
  return GLOBAL_EVENT_CATEGORIES.find((c) => c.id === id)?.label || id;
}

export const NewsIntelligencePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('feed');
  const [category, setCategory] = useState('ALL');
  const [region, setRegion] = useState('ALL');
  const [country, setCountry] = useState('ALL');
  const [publisher, setPublisher] = useState('ALL');
  const [verificationStatus, setVerificationStatus] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  const [data, setData] = useState<LiveNewsWorkspacePayload>({
    backendAvailable: true,
    articles: [],
    events: [],
    socialPosts: [],
    providers: [],
    savedClusterIds: [],
  });
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [collectNotice, setCollectNotice] = useState<string | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<string>('');

  const refreshData = useCallback(async () => {
    setLoading(true);
    const res = await loadLiveNewsWorkspace({
      category,
      region,
      country,
      publisher,
      verificationStatus,
      search,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    });
    setData(res);
    setLoading(false);
  }, [category, region, country, publisher, verificationStatus, search, dateFrom, dateTo]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const handleCollectLive = async () => {
    setCollecting(true);
    setCollectNotice(null);
    try {
      const res = await api.triggerNewsIntelCollect();
      setCollectNotice(
        res?.status === 'COOLDOWN_ACTIVE'
          ? res.message
          : `Sync ${res?.status || 'DONE'}: ${res?.articlesInserted ?? 0} new articles, ${res?.duplicatesSkipped ?? 0} duplicates skipped, ${res?.socialPostsInserted ?? 0} social discussions (${res?.connectedProviders ?? 0}/${res?.totalProviders ?? 0} providers connected).`
      );
      await refreshData();
    } catch (err: any) {
      setCollectNotice(`Live sync failed: ${err?.message || 'Backend collection error'}`);
    } finally {
      setCollecting(false);
    }
  };

  const handleToggleSaveCluster = async (clusterId: string) => {
    const exists = data.savedClusterIds.includes(clusterId);
    const next = exists
      ? data.savedClusterIds.filter((id) => id !== clusterId)
      : [...data.savedClusterIds, clusterId];
    setData((prev) => ({ ...prev, savedClusterIds: next }));
    try {
      await api.saveNewsIntelPreferences({ savedClusterIds: next });
    } catch {
      // Keep UI responsive even if offline
    }
  };

  const regionOptions = useMemo(
    () => Array.from(new Set(data.articles.map((a) => a.region).filter(Boolean))).sort(),
    [data.articles]
  );
  const countryOptions = useMemo(
    () => Array.from(new Set(data.articles.map((a) => a.country).filter(Boolean))).sort(),
    [data.articles]
  );
  const publisherOptions = useMemo(
    () => Array.from(new Set(data.articles.map((a) => a.publisher).filter(Boolean))).sort(),
    [data.articles]
  );

  const selectedCluster: LiveEventCluster | undefined = useMemo(
    () => data.events.find((e) => e.clusterId === selectedClusterId) || data.events[0],
    [data.events, selectedClusterId]
  );

  const connectedCount = data.providers.filter((p) => p.status === 'CONNECTED').length;

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-cyan-400" />
                Global News & Events Research Engine
              </h2>
              <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono">
                READ_ONLY_EDUCATIONAL
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded border font-mono ${
                  data.backendAvailable
                    ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-950/50 text-rose-300 border-rose-500/30'
                }`}
              >
                {data.backendAvailable ? 'PUBLIC_RSS_AND_OPEN_APIS · BACKEND_POSTGRESQL' : 'BACKEND_UNAVAILABLE'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Source-attributed global news, official releases, clustered timelines, and separate unverified social discussions. Automated verification is an evidence check — not human fact-checking or trading advice.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-cyan-400" />
              Providers Connected: {connectedCount}/{data.providers.length || 0}
            </span>
            <button
              type="button"
              onClick={handleCollectLive}
              disabled={collecting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${collecting ? 'animate-spin' : ''}`} />
              {collecting ? 'Syncing Public Feeds...' : 'Sync Live Public Sources'}
            </button>
          </div>
        </div>

        {collectNotice && (
          <div className="text-xs bg-slate-950 border border-cyan-500/30 text-cyan-200 rounded-lg px-3 py-2 flex items-center gap-2">
            <Info className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{collectNotice}</span>
          </div>
        )}

        {!data.backendAvailable && (
          <div className="text-xs bg-rose-950/30 border border-rose-500/30 text-rose-200 rounded-lg px-3 py-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Live News Intelligence backend route is unavailable ({data.errorMessage || 'Authentication or route required'}). No fabricated news articles are displayed.
            </span>
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2 pt-1">
          <div className="relative xl:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search headlines, summaries, publishers..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500"
            />
          </div>
          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">All 12 Global Categories</option>
            {GLOBAL_EVENT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <select
            aria-label="Region filter"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">All Regions</option>
            {regionOptions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select
            aria-label="Country filter"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">All Countries</option>
            {countryOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Publisher filter"
            value={publisher}
            onChange={(e) => setPublisher(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">All Publishers</option>
            {publisherOptions.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            aria-label="Verification status filter"
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">All Verification States</option>
            {VERIFICATION_STATUSES.map((vs) => (
              <option key={vs} value={vs}>{vs}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Date Range:</span>
          <input
            type="date"
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
          />
          <span className="text-slate-500">to</span>
          <input
            type="date"
            aria-label="Date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                active
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
          Loading persisted Global News & Events Intelligence...
        </div>
      )}

      {/* A. Global News Feed */}
      {!loading && activeTab === 'feed' && (
        <div className="space-y-3">
          {data.articles.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 text-center space-y-2">
              <p className="text-sm text-slate-300 font-medium">No retrieved news articles match the current filters.</p>
              <p className="text-xs text-slate-400">Click "Sync Live Public Sources" to collect latest authentic RSS and open-API articles into PostgreSQL.</p>
            </div>
          ) : (
            data.articles.map((art: LiveNewsArticle) => (
              <div key={art.id} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-mono ${badgeClass(art.verificationStatus)}`}>
                      {art.verificationStatus}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {categoryLabel(art.category)}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                      {art.country} · {art.region}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">{art.publisher}</span>
                </div>

                <h3 className="text-sm sm:text-base font-semibold text-white">{art.headline}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{art.summary}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span><Clock className="w-3 h-3 inline mr-1" />Published: {formatUtc(art.publishedAt)}</span>
                    <span>Retrieved: {formatUtc(art.retrievedAt)}</span>
                    <span>Attribution: {art.originalSourceAttribution}</span>
                  </div>
                  {isSafeHttpUrl(art.originalUrl) ? (
                    <a
                      href={art.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-medium"
                    >
                      Original Article <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-[11px] font-mono text-slate-500">URL Unavailable</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* B. Global Events Timeline */}
      {!loading && activeTab === 'timeline' && (
        <div className="space-y-3">
          {data.events.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
              No clustered global events stored yet. Trigger "Sync Live Public Sources" to cluster incoming coverage.
            </div>
          ) : (
            data.events.map((evt) => {
              const isSaved = data.savedClusterIds.includes(evt.clusterId);
              return (
                <div key={evt.clusterId} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] px-2 py-0.5 rounded border font-mono ${badgeClass(evt.verificationStatus)}`}>
                        {evt.verificationStatus}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {categoryLabel(evt.category)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {evt.distinctSourceCount} independent source(s) · {evt.articles.length} report(s)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSaveCluster(evt.clusterId)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border ${
                        isSaved
                          ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <Bookmark className="w-3 h-3" />
                      {isSaved ? 'Saved' : 'Save Event'}
                    </button>
                  </div>

                  <h3 className="text-sm sm:text-base font-semibold text-white">{evt.title}</h3>
                  <p className="text-xs text-slate-300">{evt.verificationReason}</p>
                  <p className="text-[11px] text-slate-500 italic">{evt.automatedNote}</p>

                  <div className="flex flex-wrap gap-4 text-[11px] text-slate-400">
                    <span>First Published: {formatUtc(evt.firstPublishedAt)}</span>
                    <span>Last Updated: {formatUtc(evt.lastUpdatedAt)}</span>
                    <span>Last Verified: {formatUtc(evt.lastVerifiedAt)}</span>
                  </div>

                  {evt.supportingSources.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="text-[11px] font-semibold text-emerald-300">Supporting Sources:</div>
                      <div className="flex flex-wrap gap-2">
                        {evt.supportingSources.map((s, idx) =>
                          isSafeHttpUrl(s.url) ? (
                            <a
                              key={`${evt.clusterId}-sup-${idx}`}
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-cyan-300 hover:border-cyan-500/40 inline-flex items-center gap-1"
                            >
                              {s.publisher} <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ) : (
                            <span
                              key={`${evt.clusterId}-sup-${idx}`}
                              className="text-[11px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400"
                            >
                              {s.publisher} (URL Unavailable)
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {evt.conflictingSources.length > 0 && (
                    <div className="pt-1 space-y-1 bg-amber-950/20 border border-amber-500/30 rounded-lg p-2.5">
                      <div className="text-[11px] font-semibold text-amber-300">Conflicting Reports Preserved:</div>
                      {evt.conflictingSources.map((c, idx) => (
                        <div key={`${evt.clusterId}-conf-${idx}`} className="text-[11px] text-amber-100">
                          <span className="font-semibold">{c.publisher}:</span> {c.headline}{' '}
                          {isSafeHttpUrl(c.url) ? (
                            <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline">
                              Source
                            </a>
                          ) : (
                            <span className="text-slate-400">(URL Unavailable)</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* C. Public Social Research */}
      {!loading && activeTab === 'social' && (
        <div className="space-y-3">
          <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Separate Public Information Layer: Social-media and community posts are labeled as unverified public discussion, not confirmed reporting or fact.
            </span>
          </div>
          {data.socialPosts.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
              No public social discussions collected yet. Click "Sync Live Public Sources" to fetch public Hacker News & YouTube Atom entries.
            </div>
          ) : (
            data.socialPosts.map((post) => (
              <div key={post.id} className="bg-rose-950/15 border border-dashed border-rose-500/40 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-mono ${badgeClass(post.claimLabel)}`}>
                      {normalizeVerificationStatus(post.claimLabel)}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 text-rose-200 border border-rose-500/30 font-mono">
                      {post.claimLabel}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">
                      {post.platform}
                    </span>
                    <span className="text-[11px] text-slate-300 font-mono">Author: {post.author || 'Unknown'}</span>
                  </div>
                  {isSafeHttpUrl(post.originalUrl) ? (
                    <a
                      href={post.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
                    >
                      Original Post <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-[11px] font-mono text-slate-500">URL Unavailable</span>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-white">{post.title}</h3>
                <p className="text-xs text-slate-200 leading-relaxed">{post.content}</p>
                <div className="text-[11px] bg-slate-950/70 border border-rose-500/20 rounded-lg px-2.5 py-1.5 text-rose-200">
                  <strong>Why Unverified:</strong> Originates from public social/community discussion without independent newsroom or official corroboration. Automated label — not human fact-checking.
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                  <span>Published: {formatUtc(post.publishedAt)}</span>
                  <span>Retrieved: {formatUtc(post.retrievedAt)}</span>
                  <span>{post.contextNote}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* D. Source Verification Engine */}
      {!loading && activeTab === 'verification' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Evidence-Based Source Verification Matrix</h3>
              <p className="text-xs text-slate-400">
                Syndicated wire repeats do not count as independent corroboration. Conflicting accounts are preserved as DISPUTED.
              </p>
            </div>
            {data.events.length > 0 && (
              <select
                aria-label="Select event cluster"
                value={selectedCluster?.clusterId || ''}
                onChange={(e) => setSelectedClusterId(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 max-w-md"
              >
                {data.events.map((e) => (
                  <option key={e.clusterId} value={e.clusterId}>{e.title}</option>
                ))}
              </select>
            )}
          </div>

          {selectedCluster ? (
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] px-2 py-0.5 rounded border font-mono ${badgeClass(selectedCluster.verificationStatus)}`}>
                  {selectedCluster.verificationStatus}
                </span>
                <span className="text-slate-400">Independent Publishers: {selectedCluster.distinctSourceCount}</span>
              </div>
              <div className="text-sm font-semibold text-white">{selectedCluster.title}</div>
              <div className="text-slate-300">{selectedCluster.verificationReason}</div>
              <div className="text-slate-500">{selectedCluster.automatedNote}</div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">No clustered events available yet.</p>
          )}
        </div>
      )}

      {/* E. Providers & Health */}
      {!loading && activeTab === 'providers' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">Provider</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Attribution</th>
                <th className="py-2 pr-3">Rate Limit / Notes</th>
                <th className="py-2 pr-3">Last Success</th>
                <th className="py-2">Last Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.providers.map((p) => (
                <tr key={p.providerKey} className="text-slate-300">
                  <td className="py-2 pr-3 font-medium text-white">{p.name}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">{p.providerType}</td>
                  <td className="py-2 pr-3">
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-mono inline-flex items-center gap-1 ${badgeClass(p.status)}`}>
                      {p.status === 'CONNECTED' && <CheckCircle2 className="w-3 h-3" />}
                      {p.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-400">{p.attribution}</td>
                  <td className="py-2 pr-3 text-slate-400">{p.rateLimitNote}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">{formatUtc(p.lastSuccessAt)}</td>
                  <td className="py-2 text-rose-300/90 text-[11px]">{p.lastError || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
