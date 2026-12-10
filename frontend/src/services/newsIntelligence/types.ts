export type NewsCategory =
  | 'GLOBAL_EVENTS'
  | 'ECONOMY_BUSINESS'
  | 'GOVERNMENT_POLICY'
  | 'GEOPOLITICAL'
  | 'TECHNOLOGY'
  | 'FINANCIAL_MARKETS';

export type VerificationStatus =
  | 'CONFIRMED_BY_MULTIPLE_SOURCES'
  | 'SINGLE_SOURCE_REPORT'
  | 'UNVERIFIED_CLAIM'
  | 'CONFLICTING_REPORTS'
  | 'DEVELOPING'
  | 'OUTDATED';

export type NewsSourceOrigin = 'ILLUSTRATIVE_SAMPLE_DATA' | 'PUBLIC_API_ADAPTER';

export type NewsSectionId =
  | 'overview'
  | 'timeline'
  | 'economic_policy'
  | 'social_research'
  | 'verification'
  | 'reports'
  | 'history';

export interface NewsArticleItem {
  id: string;
  eventId: string;
  headline: string;
  category: NewsCategory;
  sourceName: string;
  sourceType: 'VERIFIED_NEWS_OUTLET' | 'OFFICIAL_RELEASE' | 'RESEARCH_WIRE';
  publishedAtIso: string;
  retrievedAtIso?: string;
  eventAtIso?: string;
  originalSourceAttribution?: string;
  summary: string;
  confirmedFacts: string[];
  analysisPoints: string[];
  uncertaintyNotes: string[];
  originalUrl: string;
  origin: NewsSourceOrigin;
  isDuplicate?: boolean;
  duplicateOfId?: string;
}

export interface PublicSocialPost {
  id: string;
  eventId: string;
  platform: 'X_PUBLIC' | 'REDDIT_PUBLIC' | 'MASTODON_PUBLIC' | 'YOUTUBE_PUBLIC';
  authorHandle: string;
  postedAtIso: string;
  retrievedAtIso?: string;
  originalUrl: string;
  content: string;
  contextNote: string;
  verificationNote: 'UNVERIFIED_PUBLIC_POST';
  isDuplicate?: boolean;
  duplicateOfId?: string;
  origin: NewsSourceOrigin;
}

export interface EventTimelineEntry {
  timestampIso: string;
  retrievedAtIso?: string;
  label: string;
  sourceName: string;
  isVerifiedReport: boolean;
  detail: string;
}

export interface GlobalEventCluster {
  eventId: string;
  title: string;
  category: NewsCategory;
  verificationStatus: VerificationStatus;
  verificationRationale?: string;
  whatHappened: string;
  whyItMatters: string;
  whatRemainsUncertain: string;
  confirmedFacts: string[];
  analysisAndSpeculation: string[];
  conflictingAccounts: string[];
  timeline: EventTimelineEntry[];
  articles: NewsArticleItem[];
  socialPosts: PublicSocialPost[];
  distinctVerifiedSourceCount: number;
  syndicatedExcludedCount?: number;
  duplicateCount: number;
  origin: NewsSourceOrigin;
}

export interface NewsSourceStatus {
  adapterId: string;
  label: string;
  isLiveConnected: boolean;
  origin: NewsSourceOrigin;
  lastUpdatedIso: string;
  availabilityNote: string;
  requiredCredentialsNote: string;
}

export interface NewsFilterOptions {
  category?: NewsCategory | 'ALL';
  verificationStatus?: VerificationStatus | 'ALL';
  searchQuery?: string;
  startDate?: string;
  endDate?: string;
}

export interface NewsHistoryEntry {
  id: string;
  eventType: 'SNAPSHOT_REFRESH' | 'VERIFICATION_AUDIT' | 'REPORT_EXPORTED' | 'API_UNAVAILABLE';
  summary: string;
  origin: NewsSourceOrigin;
  timestampIso: string;
}

export interface NewsIntelligenceSnapshot {
  sourceStatus: NewsSourceStatus;
  articles: NewsArticleItem[];
  socialPosts: PublicSocialPost[];
  events: GlobalEventCluster[];
  duplicateArticlesDetected: number;
  duplicatePostsDetected: number;
}
