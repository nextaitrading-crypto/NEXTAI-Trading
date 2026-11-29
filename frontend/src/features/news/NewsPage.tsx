import React, { useState, useEffect } from 'react';
import {
  Newspaper,
  ExternalLink,
  ShieldCheck,
  Calendar,
  AlertTriangle,
  RefreshCw,
  Search,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';
import { NewsArticle, MarketEvent } from '../../types';
import { api } from '../../services/api';

interface NewsPageProps {
  news: NewsArticle[];
  onSelectSymbol: (sym: string) => void;
}

const CATEGORIES = [
  'ALL',
  'QUARTERLY_EARNINGS',
  'CORPORATE_ACTIONS',
  'MERGERS_ACQUISITIONS',
  'RBI_MONETARY_POLICY',
  'INFLATION_MACRO',
  'REGULATORY_SEBI',
  'BANKING_FINANCE',
  'IT_SECTOR',
  'ENERGY_COMMODITIES',
  'GOVERNMENT_POLICY',
  'GLOBAL_MARKETS',
  'EXCHANGE_NOTICES',
  'COMPANY_ANNOUNCEMENTS'
];

const INSTRUMENTS = [
  'ALL',
  'NIFTY 50',
  'INDIA VIX',
  'RBI POLICY',
  'FII/DII FLOWS',
  'MACRO FACTORS',
  'DERIVATIVES OI'
];

export const NewsPage: React.FC<NewsPageProps> = ({ news: initialNews, onSelectSymbol }) => {
  const [newsList, setNewsList] = useState<NewsArticle[]>(initialNews);
  const [eventsList, setEventsList] = useState<MarketEvent[]>([]);
  const [activeTab, setActiveTab] = useState<'FEED' | 'EVENTS'>('FEED');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [symbolFilter, setSymbolFilter] = useState('ALL');
  const [sentimentFilter, setSentimentFilter] = useState('ALL');
  const [officialOnly, setOfficialOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [expandedAiSummary, setExpandedAiSummary] = useState<Record<number, boolean>>({});
  const [healthStatus, setHealthStatus] = useState<any>(null);

  // Sync state if initialNews updates from parent
  useEffect(() => {
    if (initialNews && initialNews.length > 0) {
      setNewsList(initialNews);
    }
  }, [initialNews]);

  // Load diagnostic health and market events on mount
  useEffect(() => {
    loadHealthAndEvents();
  }, []);

  const loadHealthAndEvents = async () => {
    try {
      const [events, health] = await Promise.all([
        api.getMarketEvents(30),
        api.getNewsHealth().catch(() => null)
      ]);
      if (events) setEventsList(events);
      if (health) setHealthStatus(health);
    } catch (e) {
      console.warn('Failed to fetch auxiliary news events or health:', e);
    }
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await api.syncNews();
      const updated = await api.getNewsFeed({ limit: 50 });
      if (updated) setNewsList(updated);
      await loadHealthAndEvents();
    } catch (e) {
      console.error('Manual news sync error:', e);
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleAiSummary = (id: number) => {
    setExpandedAiSummary(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Format UTC datetime to Indian Standard Time (IST)
  const formatIST = (utcString: string) => {
    try {
      const d = new Date(utcString);
      return d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }) + ' IST';
    } catch {
      return utcString;
    }
  };

  // Filter news articles
  const filteredNews = newsList.filter(n => {
    if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
    if (symbolFilter !== 'ALL' && !n.affected_symbols.includes(symbolFilter)) return false;
    if (sentimentFilter !== 'ALL' && n.sentiment_label.toUpperCase() !== sentimentFilter) return false;
    if (officialOnly && !n.is_official_announcement) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = n.title.toLowerCase().includes(q);
      const matchSummary = n.summary.toLowerCase().includes(q);
      const matchSource = n.source.toLowerCase().includes(q);
      if (!matchTitle && !matchSummary && !matchSource) return false;
    }
    return true;
  });

  // Calculate sentiment distribution counts
  const sentimentCounts = newsList.reduce((acc, curr) => {
    const l = curr.sentiment_label?.toUpperCase() || 'NEUTRAL';
    acc[l] = (acc[l] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalCount = newsList.length;
  const positiveCount = (sentimentCounts['POSITIVE'] || 0) + (sentimentCounts['BULLISH'] || 0);
  const negativeCount = (sentimentCounts['NEGATIVE'] || 0) + (sentimentCounts['BEARISH'] || 0);
  const neutralCount = sentimentCounts['NEUTRAL'] || 0;
  const mixedCount = sentimentCounts['MIXED'] || 0;
  const uncertainCount = sentimentCounts['UNCERTAIN'] || 0;

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      {/* 1. Header & Quick Stats */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-background-border pb-4">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <Newspaper className="w-5 h-5 text-brand" />
            <span>FINANCIAL NEWS & MARKET INTELLIGENCE HUB</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono mt-0.5">
            Agent 3 Intelligence: Indian Macroeconomic, RBI Announcements, Corporate Actions, and Explainable Sentiment
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {healthStatus?.freshness && (
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-background-card border border-background-border text-[11px] font-mono">
              <span className={`w-2 h-2 rounded-full ${
                healthStatus.freshness.freshness_badge === 'LIVE_CURRENT' ? 'bg-emerald-400 animate-pulse' :
                healthStatus.freshness.freshness_badge === 'RECENT' ? 'bg-blue-400' : 'bg-amber-400'
              }`} />
              <span className="text-terminal-text font-bold">{healthStatus.freshness.freshness_badge}</span>
            </div>
          )}

          <button
            onClick={handleManualSync}
            disabled={isSyncing}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-brand/10 text-brand border border-brand/30 hover:bg-brand/20 text-xs font-mono font-bold transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'SYNCING...' : 'SYNC WIRES'}</span>
          </button>
        </div>
      </div>

      {/* Regulatory Non-Advisory Safeguard Banner */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded p-2.5 flex items-start space-x-2 text-xs font-mono text-amber-300">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
        <span className="leading-relaxed">
          <strong>INFORMATIONAL INTELLIGENCE NOTICE:</strong> NEXTRADE AI is an educational and analytics technology tool.
          It is NOT a SEBI-registered Investment Adviser or Research Analyst. Sentiment classifications and AI summaries are probabilistic research aids and do NOT constitute investment advice or trading instructions.
        </span>
      </div>

      {/* 2. Sentiment Metrics Overview Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 font-mono text-xs">
        <div className="bg-background-card border border-background-border rounded p-2.5">
          <span className="text-[10px] text-terminal-dim block">TOTAL STORIES</span>
          <span className="text-lg font-bold text-terminal-text">{totalCount}</span>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded p-2.5">
          <span className="text-[10px] text-emerald-400 block flex items-center space-x-1">
            <TrendingUp className="w-3 h-3" />
            <span>POSITIVE</span>
          </span>
          <span className="text-lg font-bold text-emerald-400">{positiveCount}</span>
        </div>
        <div className="bg-rose-500/10 border border-rose-500/20 rounded p-2.5">
          <span className="text-[10px] text-rose-400 block flex items-center space-x-1">
            <TrendingDown className="w-3 h-3" />
            <span>NEGATIVE</span>
          </span>
          <span className="text-lg font-bold text-rose-400">{negativeCount}</span>
        </div>
        <div className="bg-slate-500/10 border border-slate-500/20 rounded p-2.5">
          <span className="text-[10px] text-slate-400 block">NEUTRAL</span>
          <span className="text-lg font-bold text-slate-300">{neutralCount}</span>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/20 rounded p-2.5">
          <span className="text-[10px] text-amber-400 block">MIXED TONE</span>
          <span className="text-lg font-bold text-amber-400">{mixedCount}</span>
        </div>
        <div className="bg-purple-500/10 border border-purple-500/20 rounded p-2.5">
          <span className="text-[10px] text-purple-400 block flex items-center space-x-1">
            <HelpCircle className="w-3 h-3" />
            <span>UNCERTAIN</span>
          </span>
          <span className="text-lg font-bold text-purple-300">{uncertainCount}</span>
        </div>
      </div>

      {/* 3. Navigation View Mode Tabs */}
      <div className="flex items-center space-x-2 border-b border-background-border pb-2 text-xs font-mono font-bold">
        <button
          onClick={() => setActiveTab('FEED')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded transition-all ${
            activeTab === 'FEED' ? 'bg-brand text-black' : 'text-terminal-muted hover:text-white bg-background-card'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>NEWS WIRE FEED ({filteredNews.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('EVENTS')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded transition-all ${
            activeTab === 'EVENTS' ? 'bg-brand text-black' : 'text-terminal-muted hover:text-white bg-background-card'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>CORPORATE & MACRO EVENTS ({eventsList.length})</span>
        </button>
      </div>

      {/* 4. Filter Toolbar */}
      <div className="bg-background-card border border-background-border rounded p-3 space-y-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Keyword Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-terminal-dim" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search headlines, keywords, sources..."
              className="w-full bg-background border border-background-border rounded pl-8 pr-3 py-1.5 text-terminal-text placeholder-terminal-dim focus:outline-none focus:border-brand"
            />
          </div>

          {/* Instrument Selector */}
          <div className="flex items-center space-x-2">
            <span className="text-terminal-dim text-[11px]">INSTRUMENT:</span>
            <select
              value={symbolFilter}
              onChange={(e) => setSymbolFilter(e.target.value)}
              className="bg-background border border-background-border rounded px-2.5 py-1.5 text-terminal-text focus:outline-none focus:border-brand"
            >
              {INSTRUMENTS.map(sym => (
                <option key={sym} value={sym}>{sym}</option>
              ))}
            </select>
          </div>

          {/* Sentiment Filter */}
          <div className="flex items-center space-x-2">
            <span className="text-terminal-dim text-[11px]">SENTIMENT:</span>
            <select
              value={sentimentFilter}
              onChange={(e) => setSentimentFilter(e.target.value)}
              className="bg-background border border-background-border rounded px-2.5 py-1.5 text-terminal-text focus:outline-none focus:border-brand"
            >
              <option value="ALL">ALL SENTIMENTS</option>
              <option value="POSITIVE">POSITIVE</option>
              <option value="NEGATIVE">NEGATIVE</option>
              <option value="NEUTRAL">NEUTRAL</option>
              <option value="MIXED">MIXED</option>
              <option value="UNCERTAIN">UNCERTAIN</option>
            </select>
          </div>

          {/* Official Filings Toggle */}
          <label className="flex items-center space-x-2 cursor-pointer text-terminal-text select-none">
            <input
              type="checkbox"
              checked={officialOnly}
              onChange={(e) => setOfficialOnly(e.target.checked)}
              className="rounded border-background-border bg-background text-brand focus:ring-0"
            />
            <span className="text-[11px]">OFFICIAL FILINGS ONLY</span>
          </label>
        </div>

        {/* Category Pills Bar */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-background-border/50">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                categoryFilter === cat
                  ? 'bg-brand text-black font-bold'
                  : 'bg-background hover:bg-background-border text-terminal-muted hover:text-white'
              }`}
            >
              {cat.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Main Feed View */}
      {activeTab === 'FEED' ? (
        <div className="space-y-3">
          {filteredNews.length === 0 ? (
            <div className="bg-background-card border border-background-border rounded p-8 text-center space-y-2 font-mono">
              <Newspaper className="w-8 h-8 text-terminal-dim mx-auto" />
              <p className="text-sm text-terminal-muted">No news articles match your active filter criteria.</p>
              <button
                onClick={() => {
                  setCategoryFilter('ALL');
                  setSymbolFilter('ALL');
                  setSentimentFilter('ALL');
                  setOfficialOnly(false);
                  setSearchQuery('');
                }}
                className="text-xs text-brand hover:underline font-bold"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            filteredNews.map((item) => {
              const isPositive = ['POSITIVE', 'BULLISH'].includes(item.sentiment_label?.toUpperCase());
              const isNegative = ['NEGATIVE', 'BEARISH'].includes(item.sentiment_label?.toUpperCase());
              const isMixed = item.sentiment_label?.toUpperCase() === 'MIXED';
              const isUncertain = item.sentiment_label?.toUpperCase() === 'UNCERTAIN';
              const isExpanded = !!expandedAiSummary[item.id];

              return (
                <div
                  key={item.id}
                  className="bg-background-card border border-background-border rounded p-4 space-y-3 hover:border-brand/40 transition-colors"
                >
                  {/* Top Metadata Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Official Verified Badge */}
                      {item.is_official_announcement ? (
                        <span className="flex items-center space-x-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          <span>OFFICIAL FILING</span>
                        </span>
                      ) : (
                        <span className="bg-background text-terminal-dim px-2 py-0.5 rounded text-[10px]">
                          MEDIA REPORT
                        </span>
                      )}

                      {/* Category Badge */}
                      <span className="bg-brand/10 text-brand px-2 py-0.5 rounded font-bold text-[10px]">
                        {item.category?.replace(/_/g, ' ')}
                      </span>

                      {/* Corporate Event Badge if present */}
                      {item.event_type && (
                        <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded text-[10px] font-bold">
                          EVENT: {item.event_type}
                        </span>
                      )}

                      <span className="text-terminal-dim text-[11px] font-bold">{item.source}</span>
                    </div>

                    {/* Sentiment Label & Publication Time */}
                    <div className="flex items-center space-x-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isPositive
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : isNegative
                            ? 'bg-rose-500/15 text-rose-400'
                            : isMixed
                            ? 'bg-amber-500/15 text-amber-400'
                            : isUncertain
                            ? 'bg-purple-500/15 text-purple-300'
                            : 'bg-slate-500/15 text-slate-300'
                        }`}
                      >
                        {item.sentiment_label?.toUpperCase()}{' '}
                        {item.sentiment_score !== undefined
                          ? `(${item.sentiment_score >= 0 ? '+' : ''}${item.sentiment_score})`
                          : ''}
                        {item.sentiment_confidence ? ` • ${Math.round(item.sentiment_confidence * 100)}% Conf` : ''}
                      </span>

                      <span className="text-terminal-dim text-[10px]">
                        {formatIST(item.published_at)}
                      </span>
                    </div>
                  </div>

                  {/* Headline */}
                  <h2 className="text-sm md:text-base font-bold text-terminal-text leading-snug">
                    {item.title}
                  </h2>

                  {/* Summary */}
                  <p className="text-xs text-terminal-muted leading-relaxed">
                    {item.summary}
                  </p>

                  {/* Sentiment Explanation & Key Phrases */}
                  {item.sentiment_explanation && (
                    <div className="bg-background/60 rounded p-2 text-[11px] font-mono text-terminal-dim border-l-2 border-brand/50">
                      <span className="text-terminal-text font-bold">Analysis Rationale: </span>
                      <span>{item.sentiment_explanation}</span>
                      {item.relevant_phrases && item.relevant_phrases.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span className="text-[10px] text-terminal-dim">Key cues: </span>
                          {item.relevant_phrases.map((phrase, idx) => (
                            <span key={idx} className="bg-background-border/40 text-terminal-muted px-1.5 py-0.5 rounded text-[9px]">
                              {phrase}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Expandable AI Intelligence Summary */}
                  {item.ai_summary && (
                    <div className="border border-background-border/70 rounded overflow-hidden">
                      <button
                        onClick={() => toggleAiSummary(item.id)}
                        className="w-full flex items-center justify-between p-2 bg-background/80 hover:bg-background text-xs font-mono font-bold text-brand transition-colors"
                      >
                        <span className="flex items-center space-x-1.5">
                          <Activity className="w-3.5 h-3.5" />
                          <span>STRUCTURED AI INTELLIGENCE SUMMARY (6-POINT DECONSTRUCTION)</span>
                        </span>
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>

                      {isExpanded && (
                        <div className="p-3 bg-background/40 border-t border-background-border/50 text-xs font-mono space-y-2 whitespace-pre-line text-terminal-muted">
                          {item.ai_summary}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Bottom Affected Entities & Source Links */}
                  <div className="flex flex-wrap items-center justify-between pt-2 border-t border-background-border/50 text-xs font-mono gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-terminal-dim text-[10px]">AFFECTED INSTRUMENTS:</span>
                      {item.affected_symbols.split(',').map((sym) => {
                        const trimmed = sym.trim();
                        if (!trimmed) return null;
                        return (
                          <button
                            key={trimmed}
                            onClick={() => onSelectSymbol(trimmed)}
                            className="bg-background border border-background-border hover:border-brand px-2 py-0.5 rounded text-[10px] text-terminal-text font-bold transition-colors"
                          >
                            {trimmed}
                          </button>
                        );
                      })}
                      {item.affected_sector && (
                        <span className="text-terminal-dim text-[10px] ml-2">
                          Sector: <strong className="text-terminal-muted">{item.affected_sector}</strong>
                        </span>
                      )}
                    </div>

                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center space-x-1 text-brand hover:underline text-[11px] font-bold"
                      >
                        <span>VIEW SOURCE ARTICLE</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* 6. Corporate & Macro Events View */
        <div className="bg-background-card border border-background-border rounded p-4 space-y-3 font-mono">
          <div className="border-b border-background-border pb-2">
            <h2 className="text-sm font-bold text-terminal-text flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-brand" />
              <span>INDIAN MARKET CORPORATE ACTIONS & REGULATORY FILINGS</span>
            </h2>
            <p className="text-xs text-terminal-dim">
              Verified corporate events: quarterly earnings releases, bonus shares, dividends, and SEBI/RBI policy releases
            </p>
          </div>

          <div className="divide-y divide-background-border/50">
            {eventsList.length === 0 ? (
              <p className="py-6 text-center text-xs text-terminal-muted">No scheduled or historical corporate events available.</p>
            ) : (
              eventsList.map((evt) => (
                <div key={evt.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center space-x-2">
                      <span className="bg-brand/10 text-brand px-2 py-0.5 rounded font-bold text-[10px]">
                        {evt.event_type}
                      </span>
                      {evt.is_official && (
                        <span className="flex items-center space-x-1 text-emerald-400 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>CONFIRMED FILING</span>
                        </span>
                      )}
                      <span className="text-terminal-dim text-[10px]">{formatIST(evt.published_at)}</span>
                    </div>
                    <p className="text-sm font-bold text-terminal-text">{evt.headline}</p>
                    <div className="flex items-center space-x-2 text-[10px] text-terminal-dim">
                      <span>Source: {evt.source}</span>
                      <span>•</span>
                      <span>Entities: {evt.affected_symbols.join(', ')}</span>
                    </div>
                  </div>

                  {evt.url && (
                    <a
                      href={evt.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-1 text-brand hover:underline text-xs font-bold"
                    >
                      <span>EXCHANGE FILING</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
