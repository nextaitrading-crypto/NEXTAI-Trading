import type {
  NewsArticleItem,
  NewsSourceStatus,
  PublicSocialPost,
} from './types.ts';

export interface ExternalNewsFetchResult {
  available: boolean;
  reason: string;
  articles: NewsArticleItem[];
  socialPosts: PublicSocialPost[];
}

export interface NewsSourceAdapter {
  id: string;
  label: string;
  isLive: boolean;
  getStatus(): NewsSourceStatus;
  loadRecords(): { articles: NewsArticleItem[]; socialPosts: PublicSocialPost[] };
}

export const SAMPLE_NEWS_ARTICLES: NewsArticleItem[] = [
  // Event 1: CONFIRMED_BY_MULTIPLE_SOURCES (ECONOMY_BUSINESS)
  {
    id: 'news-rbi-policy-1',
    eventId: 'evt-central-bank-liquidity',
    headline: 'Central Bank Maintains Benchmark Policy Rate and Signals Data-Dependent Liquidity Review',
    category: 'ECONOMY_BUSINESS',
    sourceName: 'Reserve Policy Bulletin (Sample)',
    sourceType: 'OFFICIAL_RELEASE',
    publishedAtIso: '2026-11-28T06:30:00Z',
    eventAtIso: '2026-11-28T05:30:00Z',
    summary:
      'Monetary authorities kept the benchmark repo rate unchanged in an illustrative policy review while noting stable core inflation and monitoring seasonal liquidity.',
    confirmedFacts: [
      'Benchmark policy rate held steady at the stated meeting.',
      'Statement emphasized continued monitoring of headline food and energy components.',
    ],
    analysisPoints: [
      'Fixed-income desks noted potential short-end yield stabilization in commentary.',
    ],
    uncertaintyNotes: [
      'Timing of future rate adjustments remains contingent on upcoming quarterly inflation prints.',
    ],
    originalUrl: 'https://example.org/sample/central-bank-liquidity-release',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  {
    id: 'news-rbi-policy-2',
    eventId: 'evt-central-bank-liquidity',
    headline: 'Economic Wire Confirms Unchanged Policy Rate Alongside Liquidity Stance',
    category: 'FINANCIAL_MARKETS',
    sourceName: 'National Financial Wire (Sample)',
    sourceType: 'VERIFIED_NEWS_OUTLET',
    publishedAtIso: '2026-11-28T07:15:00Z',
    eventAtIso: '2026-11-28T05:30:00Z',
    summary:
      'Independent wire coverage corroborated the rate hold and highlighted banking-system liquidity operations.',
    confirmedFacts: [
      'Corroborates benchmark policy rate hold and overnight liquidity operations.',
    ],
    analysisPoints: [
      'Commentators expect gradual credit growth moderation.',
    ],
    uncertaintyNotes: [
      'External capital flow sensitivity remains uncertain.',
    ],
    originalUrl: 'https://example.org/sample/financial-wire-rate-hold',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  // Duplicate syndicated article for Event 1
  {
    id: 'news-rbi-policy-dup',
    eventId: 'evt-central-bank-liquidity',
    headline: 'Central Bank Maintains Benchmark Policy Rate and Signals Data-Dependent Liquidity Review',
    category: 'ECONOMY_BUSINESS',
    sourceName: 'Syndicated Digest (Sample)',
    sourceType: 'RESEARCH_WIRE',
    publishedAtIso: '2026-11-28T08:00:00Z',
    eventAtIso: '2026-11-28T05:30:00Z',
    summary:
      'Syndicated reprint of the Reserve Policy Bulletin announcement.',
    confirmedFacts: [
      'Benchmark policy rate held steady at the stated meeting.',
    ],
    analysisPoints: [],
    uncertaintyNotes: [],
    originalUrl: 'https://example.org/sample/central-bank-liquidity-release',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },

  // Event 2: CONFLICTING_REPORTS (GEOPOLITICAL)
  {
    id: 'news-maritime-corridor-1',
    eventId: 'evt-maritime-corridor-disruption',
    headline: 'Shipping Authority Reports 18-Hour Transit Delay Along Key Maritime Corridor',
    category: 'GEOPOLITICAL',
    sourceName: 'Global Maritime Monitor (Sample)',
    sourceType: 'VERIFIED_NEWS_OUTLET',
    publishedAtIso: '2026-11-29T11:00:00Z',
    eventAtIso: '2026-11-29T08:00:00Z',
    summary:
      'Port logistics tracking indicated temporary rerouting and an estimated 18-hour delay for container vessels.',
    confirmedFacts: [
      'Vessel scheduling advisories were issued on 2026-11-29.',
    ],
    analysisPoints: [
      'Freight analysts flagged potential short-term insurance surcharge adjustments.',
    ],
    uncertaintyNotes: [
      'Duration of corridor restrictions has not been officially confirmed.',
    ],
    originalUrl: 'https://example.org/sample/maritime-delay-18h',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  {
    id: 'news-maritime-corridor-2',
    eventId: 'evt-maritime-corridor-disruption',
    headline: 'Regional Port Spokesperson Disputes Extended Delay, Cites Normal 4-Hour Queue',
    category: 'GLOBAL_EVENTS',
    sourceName: 'Port Trade Gazette (Sample)',
    sourceType: 'VERIFIED_NEWS_OUTLET',
    publishedAtIso: '2026-11-29T14:20:00Z',
    eventAtIso: '2026-11-29T08:00:00Z',
    summary:
      'Conflicting statement from regional port officials reported only a 4-hour operational queue, disputing earlier 18-hour delay estimates.',
    confirmedFacts: [
      'Regional port officials issued a counter-statement on 2026-11-29.',
    ],
    analysisPoints: [
      'Different reporting scopes (outer anchorage vs berth queue) may explain the discrepancy.',
    ],
    uncertaintyNotes: [
      'Conflicting accounts between independent trackers and port officials remain unresolved.',
    ],
    originalUrl: 'https://example.org/sample/port-spokesperson-4h',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },

  // Event 3: SINGLE_SOURCE_REPORT (GOVERNMENT_POLICY)
  {
    id: 'news-semiconductor-policy-1',
    eventId: 'evt-semiconductor-incentive-draft',
    headline: 'Draft Industrial Policy Outlines Updated Semiconductor Packaging Incentives',
    category: 'GOVERNMENT_POLICY',
    sourceName: 'Public Policy Chronicle (Sample)',
    sourceType: 'VERIFIED_NEWS_OUTLET',
    publishedAtIso: '2026-11-30T09:45:00Z',
    eventAtIso: '2026-11-30T09:00:00Z',
    summary:
      'A single-source report summarizes a consultation draft proposing capital expenditure rebates for domestic assembly and testing facilities.',
    confirmedFacts: [
      'Consultation draft published for public comment.',
    ],
    analysisPoints: [
      'Industry groups expect phased eligibility criteria.',
    ],
    uncertaintyNotes: [
      'Draft has not yet received final parliamentary or cabinet approval.',
    ],
    originalUrl: 'https://example.org/sample/semiconductor-draft',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },

  // Event 4: CONFIRMED_BY_MULTIPLE_SOURCES (TECHNOLOGY)
  {
    id: 'news-ai-compute-std-1',
    eventId: 'evt-ai-compute-governance',
    headline: 'International Standards Body Publishes Open Benchmark Protocol for Model Transparency',
    category: 'TECHNOLOGY',
    sourceName: 'Tech Standards Review (Sample)',
    sourceType: 'VERIFIED_NEWS_OUTLET',
    publishedAtIso: '2026-12-01T15:00:00Z',
    eventAtIso: '2026-12-01T14:00:00Z',
    summary:
      'Working group released version 1.0 of an open audit schema for deterministic model provenance and dataset documentation.',
    confirmedFacts: [
      'Specification v1.0 published under an open documentation license.',
    ],
    analysisPoints: [
      'Enterprise compliance teams may adopt the schema for internal audits.',
    ],
    uncertaintyNotes: [
      'Regulatory adoption timelines vary by jurisdiction.',
    ],
    originalUrl: 'https://example.org/sample/ai-standards-v1',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  {
    id: 'news-ai-compute-std-2',
    eventId: 'evt-ai-compute-governance',
    headline: 'Open Engineering Consortium Endorses New Provenance Audit Specification',
    category: 'TECHNOLOGY',
    sourceName: 'Computing Research Wire (Sample)',
    sourceType: 'RESEARCH_WIRE',
    publishedAtIso: '2026-12-01T17:10:00Z',
    eventAtIso: '2026-12-01T14:00:00Z',
    summary:
      'Multiple research institutions confirmed adoption of the provenance audit schema for reproducible benchmarks.',
    confirmedFacts: [
      'Consortium members published reference validation schemas.',
    ],
    analysisPoints: [],
    uncertaintyNotes: [
      'Tooling ecosystem compatibility is still maturing.',
    ],
    originalUrl: 'https://example.org/sample/consortium-endorses-audit',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
];

export const SAMPLE_SOCIAL_POSTS: PublicSocialPost[] = [
  {
    id: 'soc-1',
    eventId: 'evt-central-bank-liquidity',
    platform: 'X_PUBLIC',
    authorHandle: '@MacroResearchNotes_Sample',
    postedAtIso: '2026-11-28T07:45:00Z',
    originalUrl: 'https://example.org/sample/social/x-macro-notes',
    content:
      'Observing bond desk commentary following today’s central bank liquidity review — watch overnight call rate spreads.',
    contextNote: 'Public commentary reacting to Reserve Policy Bulletin release.',
    verificationNote: 'UNVERIFIED_PUBLIC_POST',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  // Duplicate social repost
  {
    id: 'soc-1-dup',
    eventId: 'evt-central-bank-liquidity',
    platform: 'MASTODON_PUBLIC',
    authorHandle: '@EconAggregator_Sample',
    postedAtIso: '2026-11-28T08:10:00Z',
    originalUrl: 'https://example.org/sample/social/x-macro-notes',
    content:
      'Observing bond desk commentary following today’s central bank liquidity review — watch overnight call rate spreads.',
    contextNote: 'Automated repost of public macro thread.',
    verificationNote: 'UNVERIFIED_PUBLIC_POST',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  // Event 5: UNVERIFIED_CLAIM (public social only, zero verified news articles)
  {
    id: 'soc-unverified-grid',
    eventId: 'evt-unverified-grid-rumor',
    platform: 'REDDIT_PUBLIC',
    authorHandle: 'u/EnergyGridObserver_Sample',
    postedAtIso: '2026-12-02T10:30:00Z',
    originalUrl: 'https://example.org/sample/social/reddit-grid-rumor',
    content:
      'Unconfirmed regional forum post claiming temporary substation maintenance may affect industrial power tariffs next week.',
    contextNote: 'Unverified public discussion; no official utility or news outlet corroboration.',
    verificationNote: 'UNVERIFIED_PUBLIC_POST',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
  {
    id: 'soc-maritime-2',
    eventId: 'evt-maritime-corridor-disruption',
    platform: 'YOUTUBE_PUBLIC',
    authorHandle: 'MaritimeLogisticsBrief_Sample',
    postedAtIso: '2026-11-29T15:00:00Z',
    originalUrl: 'https://example.org/sample/social/yt-maritime-brief',
    content:
      'Public video breakdown comparing AIS vessel wait times against port authority statements.',
    contextNote: 'Public analyst commentary; figures remain unverified.',
    verificationNote: 'UNVERIFIED_PUBLIC_POST',
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
  },
];

export function buildNewsSourceStatus(): NewsSourceStatus {
  return {
    adapterId: 'illustrative-sample-news-adapter',
    label: 'Illustrative Sample News & Public Research Dataset (Offline / Read-Only)',
    isLiveConnected: false,
    origin: 'ILLUSTRATIVE_SAMPLE_DATA',
    lastUpdatedIso: '2026-12-02T10:30:00Z',
    availabilityNote:
      'No external live news or social media API is connected. Displaying clearly labeled ILLUSTRATIVE_SAMPLE_DATA records.',
    requiredCredentialsNote:
      'Optional live integration requires read-only public API credentials (e.g. NEWS_API_KEY or permitted public RSS/social read tokens) configured server-side; never expose secrets in client code.',
  };
}

export function attemptExternalNewsFetch(apiKeyConfigured = false): ExternalNewsFetchResult {
  if (!apiKeyConfigured) {
    return {
      available: false,
      reason:
        'External news API unavailable or credentials not configured. Falling back to ILLUSTRATIVE_SAMPLE_DATA without fabricating live headlines.',
      articles: [],
      socialPosts: [],
    };
  }
  return {
    available: false,
    reason:
      'Browser sandbox / READ_ONLY_EDUCATIONAL mode restricts outbound unverified live scraping; use permitted server-side feeds.',
    articles: [],
    socialPosts: [],
  };
}

export const defaultNewsSourceAdapter: NewsSourceAdapter = {
  id: 'illustrative-sample-news-adapter',
  label: 'Illustrative Sample News & Public Research Adapter',
  isLive: false,
  getStatus: buildNewsSourceStatus,
  loadRecords: () => ({
    articles: SAMPLE_NEWS_ARTICLES.map((a) => ({ ...a })),
    socialPosts: SAMPLE_SOCIAL_POSTS.map((p) => ({ ...p })),
  }),
};
