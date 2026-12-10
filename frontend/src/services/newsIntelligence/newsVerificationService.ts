import type {
  EventTimelineEntry,
  GlobalEventCluster,
  NewsArticleItem,
  NewsCategory,
  PublicSocialPost,
  VerificationStatus,
} from './types.ts';

const STRIP_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ocid',
  'ref',
  'source',
  'rss',
]);

const SYNDICATION_MARKERS = [
  'reuters/',
  '(reuters)',
  'associated press',
  '(ap)',
  'originally published by',
  'syndicated from',
  'republished from',
  'repost of',
  '(pti)',
  '(ani)',
  '(afp)',
];

function normalizeKey(text: string): string {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isSafeHttpUrl(rawUrl?: string | null): boolean {
  const raw = String(rawUrl || '').trim();
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function canonicalizeUrl(rawUrl?: string | null): string {
  const raw = String(rawUrl || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
    const kept: Array<[string, string]> = [];
    parsed.searchParams.forEach((v, k) => {
      const kl = k.toLowerCase();
      if (!STRIP_QUERY_PARAMS.has(kl) && !kl.startsWith('utm_')) {
        kept.push([k, v]);
      }
    });
    kept.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    const qs = new URLSearchParams(kept).toString();
    return `${parsed.protocol.toLowerCase()}//${host}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return '';
  }
}

export function formatUtcTimestamp(iso?: string | null): string {
  const raw = String(iso || '').trim();
  if (!raw) return 'Unavailable';
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return 'Unavailable';
  return `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function normalizeVerificationStatus(rawStatus?: string | null): VerificationStatus {
  const norm = String(rawStatus || '').trim().toUpperCase();
  switch (norm) {
    case 'CONFIRMED_BY_MULTIPLE_SOURCES':
    case 'VERIFIED_BY_MULTIPLE_SOURCES':
      return 'CONFIRMED_BY_MULTIPLE_SOURCES';
    case 'CONFLICTING_REPORTS':
    case 'DISPUTED':
      return 'CONFLICTING_REPORTS';
    case 'SINGLE_SOURCE_REPORT':
      return 'SINGLE_SOURCE_REPORT';
    case 'DEVELOPING':
      return 'DEVELOPING';
    case 'OUTDATED':
      return 'OUTDATED';
    case 'UNVERIFIED_CLAIM':
    case 'PUBLIC_DISCUSSION_UNVERIFIED':
    default:
      return 'UNVERIFIED_CLAIM';
  }
}

function safeTimestampMs(iso?: string | null): number {
  const ms = Date.parse(String(iso || ''));
  return Number.isFinite(ms) ? ms : Number.MAX_SAFE_INTEGER;
}

export function isStaleCluster(
  articles: NewsArticleItem[],
  nowMs = Date.now(),
  maxAgeDays = 14
): boolean {
  const validMs = articles
    .map((a) => Date.parse(a.publishedAtIso))
    .filter((ms) => Number.isFinite(ms));
  if (validMs.length === 0) return false;
  const latest = Math.max(...validMs);
  return nowMs - latest > maxAgeDays * 86_400_000;
}

export function isSyndicatedOrReposted(article: NewsArticleItem): boolean {
  const text = `${article.headline} ${article.summary} ${article.originalSourceAttribution || ''}`.toLowerCase();
  return SYNDICATION_MARKERS.some((marker) => text.includes(marker));
}

export function detectDuplicateArticles(articles: NewsArticleItem[]): {
  items: NewsArticleItem[];
  duplicateCount: number;
} {
  const seenHeadlines = new Map<string, string>();
  const seenUrls = new Map<string, string>();
  let duplicateCount = 0;

  const items = articles.map((article) => {
    const hKey = `${article.eventId}::${normalizeKey(article.headline)}`;
    const uKey = canonicalizeUrl(article.originalUrl) || article.originalUrl.trim().toLowerCase();
    const dupId = seenHeadlines.get(hKey) || seenUrls.get(uKey);

    if (dupId) {
      duplicateCount += 1;
      return {
        ...article,
        isDuplicate: true,
        duplicateOfId: dupId,
      };
    }

    seenHeadlines.set(hKey, article.id);
    if (uKey) seenUrls.set(uKey, article.id);
    return {
      ...article,
      isDuplicate: false,
      duplicateOfId: undefined,
    };
  });

  return { items, duplicateCount };
}

export function detectDuplicateSocialPosts(posts: PublicSocialPost[]): {
  items: PublicSocialPost[];
  duplicateCount: number;
} {
  const seenContent = new Map<string, string>();
  const seenUrls = new Map<string, string>();
  let duplicateCount = 0;

  const items = posts.map((post) => {
    const cKey = `${post.eventId}::${normalizeKey(post.content)}`;
    const uKey = canonicalizeUrl(post.originalUrl) || post.originalUrl.trim().toLowerCase();
    const dupId = seenContent.get(cKey) || seenUrls.get(uKey);

    if (dupId) {
      duplicateCount += 1;
      return {
        ...post,
        isDuplicate: true,
        duplicateOfId: dupId,
      };
    }

    seenContent.set(cKey, post.id);
    if (uKey) seenUrls.set(uKey, post.id);
    return {
      ...post,
      isDuplicate: false,
      duplicateOfId: undefined,
    };
  });

  return { items, duplicateCount };
}

function hasConflictingContent(articles: NewsArticleItem[]): boolean {
  if (articles.length < 2) return false;
  const distinctArticles = articles.filter((a) => !a.isDuplicate);
  if (distinctArticles.length < 2) return false;

  const positiveMarkers = [
    'confirms',
    'confirmed',
    'approves',
    'approved',
    'agrees',
    'reached deal',
    '18-hour',
    '18 hour',
    'elevated',
  ];
  const negativeMarkers = [
    'denies',
    'denied',
    'rejects',
    'rejected',
    'disputing',
    'disputed',
    'counter-statement',
    'contradicts',
    'contradict',
    'no agreement',
    'false',
  ];

  const posSources = new Set<string>();
  const negSources = new Set<string>();
  let explicitConflictNoteCount = 0;

  for (const a of distinctArticles) {
    const src = a.sourceName.trim().toLowerCase();
    const body = `${a.headline} ${a.summary}`.toLowerCase();
    const notes = a.uncertaintyNotes.join(' ').toLowerCase();
    if (positiveMarkers.some((m) => body.includes(m))) posSources.add(src);
    if (negativeMarkers.some((m) => body.includes(m))) negSources.add(src);
    if (/\b(conflicting accounts|counter-statement|disputing earlier|contradict)\b/.test(notes)) {
      explicitConflictNoteCount += 1;
    }
  }

  const combinedDistinct = new Set([...posSources, ...negSources]);
  return (posSources.size > 0 && negSources.size > 0 && combinedDistinct.size >= 2) || explicitConflictNoteCount >= 1;
}

export function classifyEventVerification(
  articles: NewsArticleItem[],
  socialPosts: PublicSocialPost[],
  options?: { nowMs?: number; markOutdated?: boolean }
): {
  status: VerificationStatus;
  distinctVerifiedSourceCount: number;
  syndicatedExcludedCount: number;
  rationale: string;
} {
  const uniqueArticles = articles.filter((a) => !a.isDuplicate);
  const distinctSources = new Set<string>();
  const seenWireFingerprints = new Set<string>();
  const seenAttributions = new Set<string>();
  let syndicatedExcludedCount = 0;

  for (const a of uniqueArticles) {
    const src = a.sourceName.trim().toLowerCase();
    const hlKey = normalizeKey(a.headline);
    const attr = (a.originalSourceAttribution || '').trim().toLowerCase();
    const syndicated = isSyndicatedOrReposted(a);

    if (attr && seenAttributions.has(attr)) {
      syndicatedExcludedCount += 1;
      continue;
    }
    if (syndicated && seenWireFingerprints.has(hlKey)) {
      syndicatedExcludedCount += 1;
      continue;
    }
    if (syndicated) {
      seenWireFingerprints.add(hlKey);
    }
    if (attr) {
      seenAttributions.add(attr);
    }
    if (src) {
      distinctSources.add(src);
    }
  }

  const distinctCount = distinctSources.size;

  if (distinctCount === 0) {
    return {
      status: 'UNVERIFIED_CLAIM',
      distinctVerifiedSourceCount: 0,
      syndicatedExcludedCount,
      rationale: `Unverified public discussion only (${socialPosts.filter((p) => !p.isDuplicate).length} social post(s), 0 independent newsroom or official sources).`,
    };
  }

  if (distinctCount >= 2 && hasConflictingContent(uniqueArticles)) {
    return {
      status: 'CONFLICTING_REPORTS',
      distinctVerifiedSourceCount: distinctCount,
      syndicatedExcludedCount,
      rationale: `Opposing claim accounts detected across ${distinctCount} independent source(s); competing links and statements are preserved.`,
    };
  }

  if (options?.markOutdated && isStaleCluster(uniqueArticles, options.nowMs)) {
    return {
      status: 'OUTDATED',
      distinctVerifiedSourceCount: distinctCount,
      syndicatedExcludedCount,
      rationale: `Latest available report is over 14 days old with no recent updates (${distinctCount} source(s)).`,
    };
  }

  if (distinctCount >= 2) {
    return {
      status: 'CONFIRMED_BY_MULTIPLE_SOURCES',
      distinctVerifiedSourceCount: distinctCount,
      syndicatedExcludedCount,
      rationale:
        `Corroborated by ${distinctCount} independent source(s)` +
        (syndicatedExcludedCount > 0 ? ` (${syndicatedExcludedCount} syndicated/reposted item(s) excluded).` : '.'),
    };
  }

  // Never label CONFIRMED_BY_MULTIPLE_SOURCES with only 1 verified source (even if social posts or reposts exist)
  return {
    status: 'SINGLE_SOURCE_REPORT',
    distinctVerifiedSourceCount: 1,
    syndicatedExcludedCount,
    rationale:
      `Reported by 1 independent source without multi-source corroboration` +
      (syndicatedExcludedCount > 0 ? ` (${syndicatedExcludedCount} syndicated/reposted copy excluded).` : '.'),
  };
}

function deriveWhyItMatters(category: NewsCategory): string {
  switch (category) {
    case 'ECONOMY_BUSINESS':
    case 'FINANCIAL_MARKETS':
      return 'Macroeconomic and liquidity developments provide context for historical rate, inflation, and market-structure studies.';
    case 'GOVERNMENT_POLICY':
      return 'Policy drafts and regulatory consultations shape sector incentives and institutional compliance timelines.';
    case 'GEOPOLITICAL':
      return 'Corridor and trade disruptions can influence historical supply-chain timing and logistics commentary.';
    case 'TECHNOLOGY':
      return 'Open technical standards affect reproducibility, provenance auditing, and system governance.';
    case 'GLOBAL_EVENTS':
    default:
      return 'Global developments establish chronological context for cross-market and historical research.';
  }
}

export function groupReportsIntoEvents(
  rawArticles: NewsArticleItem[],
  rawPosts: PublicSocialPost[]
): {
  events: GlobalEventCluster[];
  articles: NewsArticleItem[];
  socialPosts: PublicSocialPost[];
  duplicateArticlesDetected: number;
  duplicatePostsDetected: number;
} {
  const dedupArticles = detectDuplicateArticles(rawArticles);
  const dedupPosts = detectDuplicateSocialPosts(rawPosts);

  const eventIds = Array.from(
    new Set([
      ...dedupArticles.items.map((a) => a.eventId),
      ...dedupPosts.items.map((p) => p.eventId),
    ])
  );

  const events: GlobalEventCluster[] = eventIds.map((eventId) => {
    const articles = dedupArticles.items.filter((a) => a.eventId === eventId);
    const socialPosts = dedupPosts.items.filter((p) => p.eventId === eventId);
    const { status, distinctVerifiedSourceCount, syndicatedExcludedCount, rationale } = classifyEventVerification(
      articles,
      socialPosts
    );

    const primaryArticle = articles[0];
    const primaryPost = socialPosts[0];
    const title = primaryArticle
      ? primaryArticle.headline
      : `Unverified Public Discussion: ${primaryPost?.authorHandle || eventId}`;
    const category: NewsCategory = primaryArticle?.category || 'GLOBAL_EVENTS';

    const confirmedFacts = Array.from(
      new Set(articles.filter((a) => !a.isDuplicate).flatMap((a) => a.confirmedFacts))
    );
    const analysisAndSpeculation = Array.from(
      new Set([
        ...articles.filter((a) => !a.isDuplicate).flatMap((a) => a.analysisPoints),
        ...socialPosts
          .filter((p) => !p.isDuplicate)
          .map((p) => `[Public Post — ${p.platform} ${p.authorHandle}] ${p.content}`),
      ])
    );
    const uncertaintyItems = Array.from(
      new Set(articles.filter((a) => !a.isDuplicate).flatMap((a) => a.uncertaintyNotes))
    );

    const conflictingAccounts =
      status === 'CONFLICTING_REPORTS'
        ? articles
            .filter((a) => !a.isDuplicate)
            .map((a) => `${a.sourceName} (${a.publishedAtIso}): ${a.summary}`)
        : [];

    const timeline: EventTimelineEntry[] = [
      ...articles.map((a) => ({
        timestampIso: a.publishedAtIso,
        retrievedAtIso: a.retrievedAtIso,
        label: a.isDuplicate ? `[Duplicate] ${a.headline}` : a.headline,
        sourceName: a.sourceName,
        isVerifiedReport: true,
        detail: a.summary,
      })),
      ...socialPosts.map((p) => ({
        timestampIso: p.postedAtIso,
        retrievedAtIso: p.retrievedAtIso,
        label: `[Unverified Public Post] ${p.platform} (${p.authorHandle})`,
        sourceName: `${p.platform} ${p.authorHandle}`,
        isVerifiedReport: false,
        detail: p.content,
      })),
    ].sort((a, b) => safeTimestampMs(a.timestampIso) - safeTimestampMs(b.timestampIso));

    const whatHappened = primaryArticle
      ? primaryArticle.summary
      : primaryPost?.content || 'No verified report available.';
    const whatRemainsUncertain =
      uncertaintyItems.length > 0
        ? uncertaintyItems.join(' ')
        : status === 'UNVERIFIED_CLAIM'
          ? 'Claim originates solely from public social media without verified news corroboration.'
          : 'Follow-up developments and downstream impacts remain subject to future official updates.';

    const duplicateCount =
      articles.filter((a) => a.isDuplicate).length + socialPosts.filter((p) => p.isDuplicate).length;

    return {
      eventId,
      title,
      category,
      verificationStatus: status,
      verificationRationale: rationale,
      whatHappened,
      whyItMatters: deriveWhyItMatters(category),
      whatRemainsUncertain,
      confirmedFacts,
      analysisAndSpeculation,
      conflictingAccounts,
      timeline,
      articles,
      socialPosts,
      distinctVerifiedSourceCount,
      syndicatedExcludedCount,
      duplicateCount,
      origin: primaryArticle?.origin || primaryPost?.origin || 'ILLUSTRATIVE_SAMPLE_DATA',
    };
  });

  // Sort events newest first by latest timeline entry
  events.sort((a, b) => {
    const latestA = a.timeline[a.timeline.length - 1]?.timestampIso || '';
    const latestB = b.timeline[b.timeline.length - 1]?.timestampIso || '';
    const msA = Date.parse(latestA);
    const msB = Date.parse(latestB);
    return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
  });

  return {
    events,
    articles: dedupArticles.items,
    socialPosts: dedupPosts.items,
    duplicateArticlesDetected: dedupArticles.duplicateCount,
    duplicatePostsDetected: dedupPosts.duplicateCount,
  };
}
