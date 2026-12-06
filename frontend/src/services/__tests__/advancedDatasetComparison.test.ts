// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import { compareResearchDatasets } from '../researchIntelligence/datasetComparisonService.ts';
import {
  ComparisonHistoryStore,
  parseComparisonHistorySafely,
} from '../researchIntelligence/comparisonHistoryService.ts';
import {
  buildComparisonCsv,
  buildComparisonMarkdown,
} from '../researchIntelligence/intelligenceExportService.ts';

test('compareResearchDatasets classifies COMPATIBLE, LIMITED (different timeframes), and INSUFFICIENT_DATA', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');

  // Same dataset -> COMPATIBLE
  const same = compareResearchDatasets(b1d, b1d);
  assert.equal(same.compatibilityStatus, 'COMPATIBLE');
  assert.equal(same.normalizedSeriesA[0], 100);
  assert.equal(same.drawdownSeriesA.length, 120);

  // Different timeframes (1D+ vs 15m) -> LIMITED
  const diffTf = compareResearchDatasets(b1d, b15m);
  assert.equal(diffTf.compatibilityStatus, 'LIMITED');
  assert.ok(diffTf.compatibilityWarnings.some((w) => w.includes('Timeframes differ')));
  assert.ok(diffTf.rows.some((r) => r.category === 'VOLUME'));
  assert.ok(diffTf.rows.some((r) => r.metric.includes('Bollinger')));

  // Invalid CSV -> INSUFFICIENT_DATA
  const bad = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const insuff = compareResearchDatasets(b1d, bad);
  assert.equal(insuff.compatibilityStatus, 'INSUFFICIENT_DATA');
  assert.ok(insuff.unavailableMetrics.length >= 3);
});

test('ComparisonHistoryStore persists/deletes, recovers from corrupted JSON, and exports Markdown/CSV', () => {
  for (const bad of [null, '', '{broken', '[]', '[{"id":"1"}]']) {
    assert.deepEqual(parseComparisonHistorySafely(bad), []);
  }

  const store = new ComparisonHistoryStore(false);
  const cmp = compareResearchDatasets(
    buildResearchDatasetBundle('NIFTY_1D_120'),
    buildResearchDatasetBundle('NIFTY_15M_90')
  );
  store.saveComparison(cmp);
  assert.equal(store.getReports().length, 1);

  const md = buildComparisonMarkdown(cmp);
  assert.ok(md.includes('Compatibility Status:'));
  assert.ok(md.includes('Educational Interpretation'));

  const csv = buildComparisonCsv(cmp);
  assert.ok(csv.includes('compatibility_status,dataset_a,dataset_b'));
  assert.ok(csv.includes('LIMITED'));

  store.deleteComparison(cmp.id);
  assert.equal(store.getReports().length, 0);
});
