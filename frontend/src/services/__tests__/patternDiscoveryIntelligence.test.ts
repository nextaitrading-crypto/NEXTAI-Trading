// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import {
  compareDiscoveredPatterns,
  discoverHistoricalPatterns,
} from '../researchIntelligence/patternDiscoveryService.ts';
import {
  parsePatternHistorySafely,
  PatternHistoryStore,
} from '../researchIntelligence/patternHistoryService.ts';
import {
  buildPatternHistoryCsv,
  buildPatternsCsv,
  buildPatternsMarkdown,
} from '../researchIntelligence/intelligenceExportService.ts';

test('discoverHistoricalPatterns detects all 8 pattern categories with supporting records and date bounds', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const patterns = discoverHistoricalPatterns(b1d);

  assert.equal(patterns.length, 8);
  for (const cat of [
    'TREND_PERSISTENCE',
    'DRAWDOWN_RECOVERY',
    'PRICE_RANGE_BEHAVIOR',
    'MOVING_AVERAGE_RELATIONSHIP',
    'RSI_RANGE_BEHAVIOR',
    'BOLLINGER_BANDWIDTH',
    'VOLUME_CONCENTRATION',
  ]) {
    assert.ok(patterns.some((p) => p.category === cat));
  }
  assert.ok(patterns.every((p) => p.supportingRecordCount > 0 && p.startDate && p.endDate));

  // Narrow date range (< 21 bars) -> INSUFFICIENT_EVIDENCE
  const narrow = discoverHistoricalPatterns(b1d, {
    startDate: '2026-09-15',
    endDate: '2026-09-28',
  });
  assert.equal(narrow.length, 1);
  assert.equal(narrow[0].category, 'INSUFFICIENT_EVIDENCE');
  assert.equal(narrow[0].evidenceSufficiency, 'INSUFFICIENT');
});

test('compareDiscoveredPatterns computes similarity, duration diff, and incompatible warnings', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');
  const sim = compareDiscoveredPatterns(b1d, b15m);

  assert.ok(sim.similarityScorePct >= 50 && sim.similarityScorePct <= 100);
  assert.equal(sim.durationDiffBars, 30);
  assert.equal(sim.dataQualityCompatibility, 'LIMITED');
  assert.ok(sim.generatedExplanation.includes('Not a Verified Market Fact'));

  const bad = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const simBad = compareDiscoveredPatterns(b1d, bad);
  assert.equal(simBad.dataQualityCompatibility, 'INSUFFICIENT_DATA');
  assert.ok(simBad.missingEvidenceWarnings.length >= 2);
});

test('PatternHistoryStore recovers from corrupted JSON and exports formula-safe Markdown/CSV', () => {
  for (const bad of [null, '', '{broken', '[]', '[{"id":"1"}]']) {
    assert.deepEqual(parsePatternHistorySafely(bad), []);
  }

  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const patterns = discoverHistoricalPatterns(b1d);
  const sim = compareDiscoveredPatterns(b1d, buildResearchDatasetBundle('NIFTY_15M_90'));

  const store = new PatternHistoryStore(false);
  const run = {
    id: 'run-1',
    datasetRef: 'NIFTY_1D_120 (v1)',
    provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
    dateRange: '2026-06-01 → 2026-09-28',
    patternCount: patterns.length,
    patterns,
    summary: 'Discovered 8 patterns',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  };
  store.saveRun(run);
  assert.equal(store.getRuns().length, 1);

  const md = buildPatternsMarkdown(patterns, sim);
  assert.ok(md.includes('HISTORICAL PATTERN DISCOVERY REPORT'));
  assert.ok(md.includes('Pattern Similarity Comparison'));

  const csv = buildPatternsCsv(patterns);
  assert.ok(csv.includes('id,category,title,dataset_ref,provenance'));

  const histCsv = buildPatternHistoryCsv(store.getRuns());
  assert.ok(histCsv.includes('run_id,created_at,dataset_ref'));

  store.deleteRun('run-1');
  assert.equal(store.getRuns().length, 0);
});
