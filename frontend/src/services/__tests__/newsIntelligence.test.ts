// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEventResearchMarkdown,
  buildNewsSnapshotCsv,
  NewsHistoryStore,
  parseNewsHistorySafely,
} from '../newsIntelligence/newsHistoryService.ts';
import { buildNewsIntelligenceSnapshot } from '../newsIntelligence/newsIntelligenceService.ts';
import { attemptExternalNewsFetch } from '../newsIntelligence/newsSourceService.ts';
import {
  classifyEventVerification,
  detectDuplicateArticles,
  detectDuplicateSocialPosts,
} from '../newsIntelligence/newsVerificationService.ts';
import { askResearchAssistant } from '../researchAssistant/researchAssistantService.ts';
import { buildResearchAssistantContext } from '../researchAssistant/researchContextService.ts';

test('News verification detects duplicates, enforces multi-source rules, and groups chronological timelines', () => {
  const snapshot = buildNewsIntelligenceSnapshot();
  assert.equal(snapshot.sourceStatus.isLiveConnected, false);
  assert.equal(snapshot.sourceStatus.origin, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.ok(snapshot.duplicateArticlesDetected >= 1);
  assert.ok(snapshot.duplicatePostsDetected >= 1);

  const byId = new Map(snapshot.events.map((e) => [e.eventId, e]));
  assert.equal(
    byId.get('evt-central-bank-liquidity').verificationStatus,
    'CONFIRMED_BY_MULTIPLE_SOURCES'
  );
  assert.equal(
    byId.get('evt-maritime-corridor-disruption').verificationStatus,
    'CONFLICTING_REPORTS'
  );
  assert.equal(
    byId.get('evt-semiconductor-incentive-draft').verificationStatus,
    'SINGLE_SOURCE_REPORT'
  );
  assert.equal(
    byId.get('evt-unverified-grid-rumor').verificationStatus,
    'UNVERIFIED_CLAIM'
  );

  // Verify chronological timeline sorting
  for (const evt of snapshot.events) {
    for (let i = 1; i < evt.timeline.length; i += 1) {
      assert.ok(
        Date.parse(evt.timeline[i - 1].timestampIso) <= Date.parse(evt.timeline[i].timestampIso)
      );
    }
  }

  // Single verified source + public social post must NEVER be labeled CONFIRMED_BY_MULTIPLE_SOURCES
  const singleRes = classifyEventVerification(
    [
      {
        id: 'a1',
        eventId: 'e1',
        headline: 'Single Source',
        category: 'GLOBAL_EVENTS',
        sourceName: 'Outlet A',
        sourceType: 'VERIFIED_NEWS_OUTLET',
        publishedAtIso: '2026-12-01T00:00:00Z',
        summary: 'Summary',
        confirmedFacts: [],
        analysisPoints: [],
        uncertaintyNotes: [],
        originalUrl: 'https://example.org/a1',
        origin: 'ILLUSTRATIVE_SAMPLE_DATA',
      },
    ],
    [
      {
        id: 'p1',
        eventId: 'e1',
        platform: 'X_PUBLIC',
        authorHandle: '@user',
        postedAtIso: '2026-12-01T01:00:00Z',
        originalUrl: 'https://example.org/p1',
        content: 'Post',
        contextNote: 'Ctx',
        verificationNote: 'UNVERIFIED_PUBLIC_POST',
        origin: 'ILLUSTRATIVE_SAMPLE_DATA',
      },
    ]
  );
  assert.equal(singleRes.status, 'SINGLE_SOURCE_REPORT');
});

test('News filters, unavailable external APIs, history store recovery, exports, and Research Assistant integration work cleanly', () => {
  // Filters
  const techOnly = buildNewsIntelligenceSnapshot({ category: 'TECHNOLOGY' });
  assert.ok(techOnly.events.length >= 1);
  assert.ok(techOnly.events.every((e) => e.category === 'TECHNOLOGY'));

  const conflictOnly = buildNewsIntelligenceSnapshot({
    verificationStatus: 'CONFLICTING_REPORTS',
  });
  assert.equal(conflictOnly.events.length, 1);

  // Unavailable API fallback
  const apiRes = attemptExternalNewsFetch(false);
  assert.equal(apiRes.available, false);
  assert.equal(apiRes.articles.length, 0);

  // Corrupted history recovery & exports
  for (const bad of [null, '', '{broken', '[]']) {
    assert.deepEqual(parseNewsHistorySafely(bad), []);
  }
  const store = new NewsHistoryStore(false);
  store.record('API_UNAVAILABLE', 'Checked offline feed');
  assert.equal(store.getEntries().length, 1);
  store.clear();
  assert.equal(store.getEntries().length, 0);

  const full = buildNewsIntelligenceSnapshot();
  const md = buildEventResearchMarkdown(full);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('Confirmed Facts'));
  const csv = buildNewsSnapshotCsv(full);
  assert.ok(csv.includes('NEWS_ARTICLE'));
  assert.ok(csv.includes('UNVERIFIED_PUBLIC_POST'));

  // Research Assistant integration
  const ctx = buildResearchAssistantContext('NIFTY_1D_120');
  const res = askResearchAssistant(
    'What global news and policy events are tracked?',
    ctx
  );
  assert.equal(res.isSupported, true);
  assert.ok(res.topicsMatched.includes('NEWS_EVENTS'));
  assert.ok(res.directAnswer.includes('ILLUSTRATIVE_SAMPLE_DATA'));
  assert.ok(res.evidenceLinks.some((l) => l.targetPage === 'news_intelligence'));
});
