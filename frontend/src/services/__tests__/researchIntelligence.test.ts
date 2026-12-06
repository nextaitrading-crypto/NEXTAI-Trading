// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import { compareResearchDatasets } from '../researchIntelligence/datasetComparisonService.ts';
import { discoverHistoricalPatterns } from '../researchIntelligence/patternDiscoveryService.ts';
import { generateExplainableInsights } from '../researchIntelligence/researchInsightService.ts';
import {
  KnowledgeBaseStore,
  parseKnowledgeBaseSafely,
} from '../researchIntelligence/knowledgeBaseService.ts';
import {
  IntelligenceHistoryStore,
  parseIntelligenceHistorySafely,
} from '../researchIntelligence/intelligenceHistoryService.ts';
import {
  IntelligenceWorkspaceStore,
  parseIntelligenceWorkspaceSafely,
} from '../researchIntelligence/intelligenceWorkspaceService.ts';
import {
  buildComparisonCsv,
  buildComparisonMarkdown,
  buildInsightsCsv,
  buildInsightsMarkdown,
  buildIntelligenceHistoryCsv,
  buildKnowledgeBaseCsv,
} from '../researchIntelligence/intelligenceExportService.ts';

test('compareResearchDatasets detects compatibility warnings, provenance, and unavailable metrics', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');

  const cmp = compareResearchDatasets(b1d, b15m, '2026-12-04T00:00:00.000Z');
  assert.equal(cmp.provenanceA, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.equal(cmp.provenanceB, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.ok(cmp.compatibilityWarnings.length >= 2);
  assert.ok(cmp.rows.length >= 10);

  // Short/invalid dataset surfaces unavailable metrics
  const bad = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const cmpBad = compareResearchDatasets(b1d, bad);
  assert.ok(cmpBad.unavailableMetrics.length >= 3);
  assert.ok(cmpBad.compatibilityWarnings.some((w) => w.includes('Data quality or invalid-row counts differ')));

  const md = buildComparisonMarkdown(cmp);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('Compatibility Warnings'));
  const csv = buildComparisonCsv(cmp);
  assert.ok(csv.includes('compatibility_status,dataset_a,dataset_b,category,metric,value_a,value_b,difference_note'));
});

test('discoverHistoricalPatterns and generateExplainableInsights enforce evidence sufficiency and provenance', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const patterns = discoverHistoricalPatterns(b1d);
  assert.ok(patterns.length >= 3);
  assert.ok(patterns.every((p) => p.provenance === 'ILLUSTRATIVE_SAMPLE_DATA'));

  const insights = generateExplainableInsights(b1d, undefined, '2026-12-04T00:00:00.000Z');
  assert.equal(insights.length, 5);
  assert.ok(insights.every((i) => i.generatedExplanation.includes('Not a Verified Market Fact')));
  assert.ok(insights.every((i) => i.evidenceReferences.length >= 2));

  // Insufficient/invalid dataset
  const bad = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const badPatterns = discoverHistoricalPatterns(bad);
  assert.equal(badPatterns[0].category, 'INSUFFICIENT_EVIDENCE');
  assert.equal(badPatterns[0].evidenceSufficiency, 'INSUFFICIENT');

  const badInsights = generateExplainableInsights(bad);
  assert.equal(badInsights[0].provenance, 'USER_UPLOADED_CSV');
  assert.ok(badInsights[0].title.includes('Insufficient Valid Data'));
});

test('KnowledgeBaseStore, IntelligenceHistoryStore, and IntelligenceWorkspaceStore recover from corrupted JSON and export formula-safe CSV/MD', () => {
  for (const bad of [null, '', '{broken', '[]', '[{"partial":true}]']) {
    assert.deepEqual(parseKnowledgeBaseSafely(bad), []);
    assert.deepEqual(parseIntelligenceHistorySafely(bad), []);
    const wsFallback = parseIntelligenceWorkspaceSafely(bad);
    assert.equal(wsFallback.activeSection, 'overview');
  }

  const ws = new IntelligenceWorkspaceStore(false);
  ws.setActiveSection('patterns');
  assert.equal(ws.getState().activeSection, 'patterns');

  const kb = new KnowledgeBaseStore(false);
  kb.saveEntry({
    id: 'kb-1',
    title: '=CMD() Pattern',
    category: 'PATTERN',
    tags: ['trend'],
    summary: 'Observed uptrend',
    details: ['Detail 1'],
    datasetRef: 'NIFTY_1D_120 (v1)',
    provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
    calculationRef: 'discoverHistoricalPatterns',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });
  assert.equal(kb.getEntries().length, 1);

  const kbCsv = buildKnowledgeBaseCsv(kb.getEntries());
  assert.ok(kbCsv.includes(`"'=CMD() Pattern"`));

  const hist = new IntelligenceHistoryStore(false);
  hist.recordEvent('PATTERN_DISCOVERY', 'SUCCESS', 'NIFTY_1D_120', 'ILLUSTRATIVE_SAMPLE_DATA', 'Ran scan');
  const histCsv = buildIntelligenceHistoryCsv(hist.getEntries());
  assert.ok(histCsv.includes('PATTERN_DISCOVERY'));

  const insights = generateExplainableInsights(buildResearchDatasetBundle('NIFTY_1D_120'));
  assert.ok(buildInsightsMarkdown(insights).includes('EXPLAINABLE RESEARCH INSIGHTS'));
  assert.ok(buildInsightsCsv(insights).includes('calculation_ref'));

  kb.deleteEntry('kb-1');
  assert.equal(kb.getEntries().length, 0);
});
