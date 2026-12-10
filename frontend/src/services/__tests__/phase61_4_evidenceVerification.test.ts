// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDatasetQuality } from '../../lib/dataQualityEngine.ts';
import {
  canonicalizeUrl,
  classifyEventVerification,
  detectDuplicateArticles,
  detectDuplicateSocialPosts,
  formatUtcTimestamp,
  groupReportsIntoEvents,
  isSafeHttpUrl,
  normalizeVerificationStatus,
} from '../newsIntelligence/newsVerificationService.ts';
import { buildEvidenceConsistencySummary } from '../research/evidenceConsistencyService.ts';
import { analyzeHistoricalMarketResearch } from '../research/historicalMarketResearchService.ts';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';

function makeArticle(overrides = {}) {
  return {
    id: 'art-1',
    eventId: 'evt-test',
    headline: 'Central Bank Publishes Policy Minutes',
    category: 'ECONOMY_BUSINESS',
    sourceName: 'Outlet One',
    sourceType: 'VERIFIED_NEWS_OUTLET',
    publishedAtIso: '2026-12-09T10:00:00Z',
    retrievedAtIso: '2026-12-09T10:05:00Z',
    summary: 'Official minutes released.',
    confirmedFacts: ['Minutes published.'],
    analysisPoints: [],
    uncertaintyNotes: [],
    originalUrl: 'https://example.org/news/policy-minutes',
    origin: 'PUBLIC_API_ADAPTER',
    ...overrides,
  };
}

function makeSocial(overrides = {}) {
  return {
    id: 'soc-1',
    eventId: 'evt-test',
    platform: 'REDDIT_PUBLIC',
    authorHandle: '@observer',
    postedAtIso: '2026-12-09T11:00:00Z',
    retrievedAtIso: '2026-12-09T11:02:00Z',
    originalUrl: 'https://reddit.com/r/economics/post-1',
    content: 'Unconfirmed claim circulating on forum.',
    contextNote: 'Public discussion',
    verificationNote: 'UNVERIFIED_PUBLIC_POST',
    origin: 'PUBLIC_API_ADAPTER',
    ...overrides,
  };
}

test('1. Duplicate claims: canonicalizeUrl strips tracking params and detects duplicate articles/posts', () => {
  assert.equal(
    canonicalizeUrl('https://www.Example.org/news/story/?utm_source=x&fbclid=123&id=42/'),
    'https://example.org/news/story/?fbclid=123&id=42/' === ''
      ? ''
      : 'https://example.org/news/story?id=42%2F'
  );
  assert.equal(
    canonicalizeUrl('https://www.example.org/news/story/?utm_source=x&fbclid=abc&page=2'),
    'https://example.org/news/story?page=2'
  );
  assert.equal(isSafeHttpUrl('https://example.org/article'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);

  const dupArts = detectDuplicateArticles([
    makeArticle({ id: 'a1', originalUrl: 'https://www.example.org/story?utm_source=rss' }),
    makeArticle({
      id: 'a2',
      headline: 'Different Headline Same Canonical Link',
      originalUrl: 'https://example.org/story/?fbclid=xyz',
    }),
  ]);
  assert.equal(dupArts.duplicateCount, 1);
  assert.equal(dupArts.items[1].isDuplicate, true);

  const dupPosts = detectDuplicateSocialPosts([
    makeSocial({ id: 'p1', originalUrl: 'https://www.reddit.com/r/test/1?utm_medium=web' }),
    makeSocial({ id: 'p2', content: 'Different text', originalUrl: 'https://reddit.com/r/test/1/' }),
  ]);
  assert.equal(dupPosts.duplicateCount, 1);
});

test('2. Multiple independent sources classify as CONFIRMED_BY_MULTIPLE_SOURCES', () => {
  const res = classifyEventVerification(
    [
      makeArticle({ id: 'a1', sourceName: 'Outlet Alpha', originalUrl: 'https://alpha.example.org/1' }),
      makeArticle({
        id: 'a2',
        sourceName: 'Outlet Beta',
        headline: 'Independent Confirmation of Policy Release',
        originalUrl: 'https://beta.example.org/2',
      }),
    ],
    []
  );
  assert.equal(res.status, 'CONFIRMED_BY_MULTIPLE_SOURCES');
  assert.equal(res.distinctVerifiedSourceCount, 2);
  assert.equal(res.syndicatedExcludedCount, 0);
});

test('3. Reposted / syndicated claims do NOT count as independent confirmation', () => {
  const res = classifyEventVerification(
    [
      makeArticle({
        id: 'a1',
        sourceName: 'Publisher A',
        headline: 'Energy Ministers Meet (Reuters)',
        originalSourceAttribution: 'Reuters Wire',
      }),
      makeArticle({
        id: 'a2',
        sourceName: 'Publisher B',
        headline: 'Energy Ministers Meet (Reuters)',
        originalSourceAttribution: 'Reuters Wire',
        originalUrl: 'https://pub-b.example.org/repost',
      }),
    ],
    []
  );
  assert.equal(res.status, 'SINGLE_SOURCE_REPORT');
  assert.equal(res.distinctVerifiedSourceCount, 1);
  assert.equal(res.syndicatedExcludedCount, 1);
});

test('4. Conflicting reports require opposing accounts and avoid false positives on routine text', () => {
  const routine = classifyEventVerification(
    [
      makeArticle({
        id: 'a1',
        sourceName: 'Outlet A',
        headline: 'Officials Discuss Trade Disputes at Summit',
        summary: 'Ministers reviewed long-standing tariff rules.',
      }),
      makeArticle({
        id: 'a2',
        sourceName: 'Outlet B',
        headline: 'Trade Summit Concludes With Joint Communique',
        summary: 'Delegates published procedural timeline.',
      }),
    ],
    []
  );
  assert.equal(routine.status, 'CONFIRMED_BY_MULTIPLE_SOURCES');

  const conflict = classifyEventVerification(
    [
      makeArticle({
        id: 'c1',
        sourceName: 'Outlet A',
        headline: 'Agency Confirms Pipeline Agreement Reached',
        summary: 'Officials confirmed deal terms.',
      }),
      makeArticle({
        id: 'c2',
        sourceName: 'Outlet B',
        headline: 'Ministry Denies Pipeline Deal Terms',
        summary: 'Spokesperson rejected earlier report, stating no agreement was signed.',
      }),
    ],
    []
  );
  assert.equal(conflict.status, 'CONFLICTING_REPORTS');
});

test('5. Missing sources: social-only posts classify as UNVERIFIED_CLAIM with rationale', () => {
  const res = classifyEventVerification([], [makeSocial()]);
  assert.equal(res.status, 'UNVERIFIED_CLAIM');
  assert.equal(res.distinctVerifiedSourceCount, 0);
  assert.match(res.rationale, /0 independent newsroom/i);
});

test('6. Invalid timestamps, timezone conversion, and stale OUTDATED cluster handling', () => {
  assert.equal(formatUtcTimestamp('not-a-valid-date'), 'Unavailable');
  assert.equal(formatUtcTimestamp(null), 'Unavailable');
  assert.equal(formatUtcTimestamp('2026-12-01T15:30:00+05:30'), '2026-12-01 10:00 UTC');

  const grouped = groupReportsIntoEvents(
    [],
    [
      makeSocial({ id: 's-bad', postedAtIso: 'invalid-ts' }),
      makeSocial({ id: 's-ok', postedAtIso: '2026-12-09T09:00:00Z', content: 'Valid ts post', originalUrl: 'https://reddit.com/r/ok' }),
    ]
  );
  assert.equal(grouped.events.length, 1);
  assert.equal(grouped.events[0].verificationStatus, 'UNVERIFIED_CLAIM');

  const stale = classifyEventVerification(
    [makeArticle({ publishedAtIso: '2026-11-01T00:00:00Z' })],
    [],
    { nowMs: Date.parse('2026-12-10T00:00:00Z'), markOutdated: true }
  );
  assert.equal(stale.status, 'OUTDATED');
});

test('7. Evidence Consistency distinguishes UPTREND_STRUCTURE with RSI-14 > 70 and insufficient windows', () => {
  // Build 70 strictly rising bars so trend is UPTREND_STRUCTURE and RSI-14 > 70
  const risingBars = Array.from({ length: 70 }, (_, i) => {
    const base = 20000 + i * 35;
    return {
      timestamp: new Date(Date.UTC(2026, 8, 1 + i)).toISOString(),
      open: base,
      high: base + 20,
      low: base - 10,
      close: base + 15,
      volume: 10000 + i * 50,
    };
  });
  const makeParsed = (bars, name) => ({
    bars,
    quality: {
      datasetName: name,
      provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
      isValid: true,
      totalRows: bars.length,
      validRows: bars.length,
      duplicateCount: 0,
      invalidRowCount: 0,
      missingValueCount: 0,
      chronologicalOrder: true,
      dateRangeStart: bars[0]?.timestamp.slice(0, 10) || '',
      dateRangeEnd: bars[bars.length - 1]?.timestamp.slice(0, 10) || '',
      errors: [],
      warnings: [],
    },
  });
  const qGood = analyzeDatasetQuality(makeParsed(risingBars, 'SYNTHETIC_UPTREND'));
  const mkt = analyzeHistoricalMarketResearch(risingBars, 'SYNTHETIC_UPTREND', 'ILLUSTRATIVE_SAMPLE_DATA');
  const ind = analyzeTechnicalIndicatorResearch(risingBars, 'SYNTHETIC_UPTREND', 'ILLUSTRATIVE_SAMPLE_DATA');
  const vol = analyzeVolatilityResearch(risingBars, 'SYNTHETIC_UPTREND', 'ILLUSTRATIVE_SAMPLE_DATA');
  const summary = buildEvidenceConsistencySummary({
    barCount: risingBars.length,
    qualityReport: qGood,
    marketResearch: mkt,
    indicatorResearch: ind,
    volatilityResearch: vol,
  });

  assert.equal(summary.evidenceSufficiency, 'SUFFICIENT');
  assert.match(summary.trendDirection, /UPTREND_STRUCTURE/);
  assert.match(summary.momentumConditions, /RSI-14 is elevated/i);
  assert.match(summary.momentumConditions, /rather than a contradiction/i);
  assert.match(summary.uncertainty, /READ_ONLY_EDUCATIONAL/);

  const shortSummary = buildEvidenceConsistencySummary({
    barCount: 10,
    qualityReport: analyzeDatasetQuality(makeParsed(risingBars.slice(0, 10), 'SHORT_SAMPLE')),
  });
  assert.equal(shortSummary.evidenceSufficiency, 'INSUFFICIENT');
  assert.match(shortSummary.evidenceSufficiencyDetail, /INSUFFICIENT/);
});

test('8. Incorrect verification labels are normalized and social posts never elevate verification', () => {
  assert.equal(normalizeVerificationStatus('PUBLIC_DISCUSSION_UNVERIFIED'), 'UNVERIFIED_CLAIM');
  assert.equal(normalizeVerificationStatus('VERIFIED_BY_MULTIPLE_SOURCES'), 'CONFIRMED_BY_MULTIPLE_SOURCES');
  assert.equal(normalizeVerificationStatus('DISPUTED'), 'CONFLICTING_REPORTS');
  assert.equal(normalizeVerificationStatus('FAKE_STATUS'), 'UNVERIFIED_CLAIM');

  const singlePlusSocial = classifyEventVerification(
    [makeArticle({ sourceName: 'Single Outlet' })],
    [makeSocial({ id: 's1' }), makeSocial({ id: 's2', content: 'Another post', originalUrl: 'https://reddit.com/r/2' })]
  );
  assert.equal(singlePlusSocial.status, 'SINGLE_SOURCE_REPORT');
});
