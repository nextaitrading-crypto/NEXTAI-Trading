import { api } from '../api';

export interface LiveGlobalCategory {
  id: string;
  label: string;
}

export const GLOBAL_EVENT_CATEGORIES: LiveGlobalCategory[] = [
  { id: 'GLOBAL_POLITICS_DIPLOMACY', label: 'Global Politics & Diplomacy' },
  { id: 'CONFLICTS_SECURITY', label: 'Conflicts & Security' },
  { id: 'ECONOMY_CENTRAL_BANKS', label: 'Economy & Central Banks' },
  { id: 'INFLATION_MONETARY_POLICY', label: 'Inflation & Monetary Policy' },
  { id: 'TECHNOLOGY_AI', label: 'Technology & AI' },
  { id: 'CYBERSECURITY_INCIDENTS', label: 'Cybersecurity & Tech Incidents' },
  { id: 'ENERGY_COMMODITIES', label: 'Energy & Commodities' },
  { id: 'TRADE_INTERNATIONAL_BUSINESS', label: 'Trade & International Business' },
  { id: 'NATURAL_DISASTERS_CLIMATE', label: 'Natural Disasters & Climate' },
  { id: 'GOVERNMENT_REGULATORY', label: 'Government & Regulatory' },
  { id: 'INDIA_SOUTH_ASIA', label: 'India & South Asia' },
  { id: 'MAJOR_CORPORATE_ANNOUNCEMENTS', label: 'Major Corporate Announcements' },
];

export type LiveVerificationStatus =
  | 'VERIFIED_BY_MULTIPLE_SOURCES'
  | 'SINGLE_SOURCE_REPORT'
  | 'DEVELOPING'
  | 'UNVERIFIED_CLAIM'
  | 'DISPUTED'
  | 'OUTDATED';

export interface LiveNewsArticle {
  id: string;
  clusterId: string;
  providerKey: string;
  headline: string;
  publisher: string;
  originalUrl: string;
  canonicalUrl: string;
  publishedAt: string;
  retrievedAt: string;
  country: string;
  region: string;
  category: string;
  summary: string;
  originalSourceAttribution: string;
  verificationStatus: LiveVerificationStatus;
  updateCount: number;
}

export interface LiveSocialPost {
  id: string;
  providerKey: string;
  clusterId?: string | null;
  platform: string;
  author: string;
  title: string;
  content: string;
  originalUrl: string;
  category: string;
  publishedAt: string;
  retrievedAt: string;
  contextNote: string;
  claimLabel: string;
}

export interface LiveEventCluster {
  clusterId: string;
  title: string;
  category: string;
  country: string;
  region: string;
  verificationStatus: LiveVerificationStatus;
  verificationReason: string;
  automatedNote: string;
  originalSourceName: string | null;
  originalSourceUrl: string | null;
  supportingSources: Array<{ publisher: string; headline: string; url: string; attribution: string }>;
  conflictingSources: Array<{ publisher: string; headline: string; url: string }>;
  distinctSourceCount: number;
  firstPublishedAt: string;
  lastUpdatedAt: string;
  lastVerifiedAt: string;
  articles: LiveNewsArticle[];
  socialPosts: LiveSocialPost[];
}

export interface LiveProviderInfo {
  providerKey: string;
  name: string;
  providerType: string;
  endpointUrl: string;
  attribution: string;
  rateLimitNote: string;
  requiresApiKey: boolean;
  isConfigured: boolean;
  status: string;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  itemsCollectedTotal: number;
}

export interface LiveNewsWorkspacePayload {
  backendAvailable: boolean;
  errorMessage?: string;
  articles: LiveNewsArticle[];
  events: LiveEventCluster[];
  socialPosts: LiveSocialPost[];
  providers: LiveProviderInfo[];
  savedClusterIds: string[];
}

export async function loadLiveNewsWorkspace(filters?: {
  category?: string;
  region?: string;
  country?: string;
  publisher?: string;
  verificationStatus?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<LiveNewsWorkspacePayload> {
  try {
    const [feedRes, eventsRes, socialRes, provRes, prefRes] = await Promise.all([
      api.getNewsIntelFeed({
        category: filters?.category,
        region: filters?.region,
        country: filters?.country,
        publisher: filters?.publisher,
        verification_status: filters?.verificationStatus,
        search: filters?.search,
        date_from: filters?.dateFrom,
        date_to: filters?.dateTo,
        limit: 80,
      }),
      api.getNewsIntelEvents({
        category: filters?.category,
        region: filters?.region,
        verification_status: filters?.verificationStatus,
        search: filters?.search,
        limit: 40,
      }),
      api.getNewsIntelSocial({
        category: filters?.category,
        limit: 40,
      }),
      api.getNewsIntelProviders(),
      api.getNewsIntelPreferences().catch(() => ({ savedClusterIds: [] })),
    ]);

    return {
      backendAvailable: true,
      articles: Array.isArray(feedRes?.articles) ? feedRes.articles : [],
      events: Array.isArray(eventsRes?.events) ? eventsRes.events : [],
      socialPosts: Array.isArray(socialRes?.posts) ? socialRes.posts : [],
      providers: Array.isArray(provRes?.providers) ? provRes.providers : [],
      savedClusterIds: Array.isArray(prefRes?.savedClusterIds) ? prefRes.savedClusterIds : [],
    };
  } catch (err: any) {
    return {
      backendAvailable: false,
      errorMessage: err?.message || 'Live News Intelligence backend route is unavailable.',
      articles: [],
      events: [],
      socialPosts: [],
      providers: [],
      savedClusterIds: [],
    };
  }
}
