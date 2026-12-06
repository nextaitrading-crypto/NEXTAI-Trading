import {
  defaultNewsSourceAdapter,
  type NewsSourceAdapter,
} from './newsSourceService.ts';
import { groupReportsIntoEvents } from './newsVerificationService.ts';
import type {
  NewsFilterOptions,
  NewsIntelligenceSnapshot,
} from './types.ts';

function matchesDateRange(iso: string, startDate?: string, endDate?: string): boolean {
  const day = iso.slice(0, 10);
  if (startDate && day < startDate) return false;
  if (endDate && day > endDate) return false;
  return true;
}

export function buildNewsIntelligenceSnapshot(
  filters: NewsFilterOptions = {},
  adapter: NewsSourceAdapter = defaultNewsSourceAdapter
): NewsIntelligenceSnapshot {
  const sourceStatus = adapter.getStatus();
  const { articles: rawArticles, socialPosts: rawPosts } = adapter.loadRecords();
  const grouped = groupReportsIntoEvents(rawArticles, rawPosts);

  const q = (filters.searchQuery || '').trim().toLowerCase();

  const filteredEvents = grouped.events.filter((evt) => {
    if (filters.category && filters.category !== 'ALL' && evt.category !== filters.category) {
      return false;
    }
    if (
      filters.verificationStatus &&
      filters.verificationStatus !== 'ALL' &&
      evt.verificationStatus !== filters.verificationStatus
    ) {
      return false;
    }
    if (filters.startDate || filters.endDate) {
      const hasMatchingTime = evt.timeline.some((t) =>
        matchesDateRange(t.timestampIso, filters.startDate, filters.endDate)
      );
      if (!hasMatchingTime) return false;
    }
    if (q) {
      const hay = [
        evt.title,
        evt.whatHappened,
        evt.category,
        evt.verificationStatus,
        ...evt.articles.map((a) => `${a.headline} ${a.sourceName} ${a.summary}`),
        ...evt.socialPosts.map((p) => `${p.authorHandle} ${p.content}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const allowedEventIds = new Set(filteredEvents.map((e) => e.eventId));

  const articles = grouped.articles.filter((a) => {
    if (!allowedEventIds.has(a.eventId)) return false;
    if (!matchesDateRange(a.publishedAtIso, filters.startDate, filters.endDate)) return false;
    if (q) {
      const hay = `${a.headline} ${a.sourceName} ${a.summary}`.toLowerCase();
      if (!hay.includes(q) && !filteredEvents.some((e) => e.eventId === a.eventId)) {
        return false;
      }
    }
    return true;
  });

  const socialPosts = grouped.socialPosts.filter((p) => {
    if (!allowedEventIds.has(p.eventId)) return false;
    if (!matchesDateRange(p.postedAtIso, filters.startDate, filters.endDate)) return false;
    return true;
  });

  return {
    sourceStatus,
    articles,
    socialPosts,
    events: filteredEvents,
    duplicateArticlesDetected: grouped.duplicateArticlesDetected,
    duplicatePostsDetected: grouped.duplicatePostsDetected,
  };
}
