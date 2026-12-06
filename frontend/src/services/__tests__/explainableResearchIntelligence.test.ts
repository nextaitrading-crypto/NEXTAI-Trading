// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import { generateExplainableInsights } from '../researchIntelligence/researchInsightService.ts';
import {
  InsightHistoryStore,
  parseInsightHistorySafely,
} from '../researchIntelligence/insightHistoryService.ts';
import {
  buildInsightsCsv,
  buildInsightsMarkdown,
} from '../researchIntelligence/intelligenceExportService.ts';

test('generateExplainableInsights produces all 6 evidence-linked categories and observed non-causal relationships', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');
  const insights = generateExplainableInsights(b1d, b15m, '2026-12-04T00:00:00.000Z');

  assert.equal(insights.length, 6);
  for (const cat of [
    'HISTORICAL_PRICE_BEHAVIOR',
    'TECHNICAL_INDICATOR_BEHAVIOR',
    'VOLATILITY_AND_RISK',
    'HISTORICAL_PATTERNS',
    'DATA_QUALITY_WARNINGS',
    'CROSS_DATASET_DIFFERENCES',
  ]) {
    assert.ok(insights.some((i) => i.category === cat));
  }

  assert.ok(
    insights.every(
      (i) =>
        i.id &&
        i.datasetRef &&
        i.calculationRef &&
        i.methodology &&
        i.evidenceSufficiency &&
        i.uncertaintyExplanation &&
        i.generatedExplanation.includes('Not a Verified Market Fact')
    )
  );
  assert.ok(insights.some((i) => i.observedRelationships.some((r) => r.includes('non-causal'))));
});

test('generateExplainableInsights handles invalid dataset and integrates relationships into ResearchReport', () => {
  const bad = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const badInsights = generateExplainableInsights(bad);
  assert.equal(badInsights.length, 1);
  assert.equal(badInsights[0].category, 'DATA_QUALITY_WARNINGS');
  assert.equal(badInsights[0].evidenceSufficiency, 'INSUFFICIENT');

  const rep = generateResearchReport(buildResearchDatasetBundle('NIFTY_1D_120'));
  assert.ok(rep.educationalInterpretation.some((line) => line.includes('Observed relationship (non-causal)')));
});

test('InsightHistoryStore persists/deletes, recovers from corrupted JSON, and exports formula-safe Markdown/CSV', () => {
  for (const bad of [null, '', '{broken', '[]', '[{"id":"1"}]']) {
    assert.deepEqual(parseInsightHistorySafely(bad), []);
  }

  const insights = generateExplainableInsights(
    buildResearchDatasetBundle('NIFTY_1D_120'),
    buildResearchDatasetBundle('NIFTY_15M_90')
  );
  const store = new InsightHistoryStore(false);
  store.saveInsights(insights);
  assert.equal(store.getInsights().length, 6);

  const md = buildInsightsMarkdown(insights);
  assert.ok(md.includes('Observed Relationships (Non-Causal)'));
  assert.ok(md.includes('CROSS_DATASET_DIFFERENCES'));

  const csv = buildInsightsCsv(insights);
  assert.ok(csv.includes('id,category,evidence_sufficiency,title'));

  store.deleteInsight(insights[0].id);
  assert.equal(store.getInsights().length, 5);
});
