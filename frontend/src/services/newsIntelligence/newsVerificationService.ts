import type {
  EventTimelineEntry,
  GlobalEventCluster,
  NewsArticleItem,
  NewsCategory,
  PublicSocialPost,
  VerificationStatus,
} from './types.ts';

function normalizeKey(text: string): string {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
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
    const uKey = article.originalUrl.trim().toLowerCase();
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
    const uKey = post.originalUrl.trim().toLowerCase();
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
  const combinedText = articles
    .map((a) => `${a.headline} ${a.summary} ${a.uncertaintyNotes.join(' ')}`.toLowerCase())
    .join(' ');
  return /\b(disputes?|conflicting|counter-statement|divergent|contradict)\b/.test(combinedText);
}

export function classifyEventVerification(
  articles: NewsArticleItem[],
  socialPosts: PublicSocialPost[]
): { status: VerificationStatus; distinctVerifiedSourceCount: number } {
  const uniqueArticles = articles.filter((a) => !a.isDuplicate);
  const distinctSources = new Set(uniqueArticles.map((a) => a.sourceName.trim().toLowerCase()));
  const distinctCount = distinctSources.size;

  if (distinctCount === 0) {
    return {
      status: 'UNVERIFIED_CLAIM',
      distinctVerifiedSourceCount: 0,
    };
  }

  if (distinctCount >= 2 && hasConflictingContent(uniqueArticles)) {
    return {
      status: 'CONFLICTING_REPORTS',
      distinctVerifiedSourceCount: distinctCount,
    };
  }

  if (distinctCount >= 2) {
    return {
      status: 'CONFIRMED_BY_MULTIPLE_SOURCES',
      distinctVerifiedSourceCount: distinctCount,
    };
  }

  // Never label CONFIRMED_BY_MULTIPLE_SOURCES with only 1 verified source (even if social posts exist)
  if (socialPosts.length > 0 && distinctCount === 1) {
    return {
      status: 'SINGLE_SOURCE_REPORT',
      distinctVerifiedSourceCount: 1,
    };
  }

  return {
    status: 'SINGLE_SOURCE_REPORT',
    distinctVerifiedSourceCount: 1,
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
    const { status, distinctVerifiedSourceCount } = classifyEventVerification(articles, socialPosts);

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
        label: a.isDuplicate ? `[Duplicate] ${a.headline}` : a.headline,
        sourceName: a.sourceName,
        isVerifiedReport: true,
        detail: a.summary,
      })),
      ...socialPosts.map((p) => ({
        timestampIso: p.postedAtIso,
        label: `[Unverified Public Post] ${p.platform} (${p.authorHandle})`,
        sourceName: `${p.platform} ${p.authorHandle}`,
        isVerifiedReport: false,
        detail: p.content,
      })),
    ].sort((a, b) => Date.parse(a.timestampIso) - Date.parse(b.timestampIso));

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
      duplicateCount,
      origin: primaryArticle?.origin || primaryPost?.origin || 'ILLUSTRATIVE_SAMPLE_DATA',
    };
  });

  // Sort events newest first by latest timeline entry
  events.sort((a, b) => {
    const latestA = a.timeline[a.timeline.length - 1]?.timestampIso || '';
    const latestB = b.timeline[b.timeline.length - 1]?.timestampIso || '';
    return Date.parse(latestB) - Date.parse(latestA);
  });

  return {
    events,
    articles: dedupArticles.items,
    socialPosts: dedupPosts.items,
    duplicateArticlesDetected: dedupArticles.duplicateCount,
    duplicatePostsDetected: dedupPosts.duplicateCount,
  };
}
