// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import { compareResearchDatasets } from '../researchIntelligence/datasetComparisonService.ts';
import { discoverHistoricalPatterns } from '../researchIntelligence/patternDiscoveryService.ts';
import { generateExplainableInsights } from '../researchIntelligence/researchInsightService.ts';
import {
  buildResearchKnowledgeGraph,
  parseGraphFilterStateSafely,
} from '../researchIntelligence/knowledgeGraphService.ts';
import { parseComparisonHistorySafely } from '../researchIntelligence/comparisonHistoryService.ts';
import { parsePatternHistorySafely } from '../researchIntelligence/patternHistoryService.ts';
import { parseInsightHistorySafely } from '../researchIntelligence/insightHistoryService.ts';
import { parseKnowledgeBaseSafely } from '../researchIntelligence/knowledgeBaseService.ts';
import { parseIntelligenceHistorySafely } from '../researchIntelligence/intelligenceHistoryService.ts';
import { parseIntelligenceWorkspaceSafely } from '../researchIntelligence/intelligenceWorkspaceService.ts';
import {
  buildComparisonCsv,
  buildComparisonMarkdown,
  buildInsightsCsv,
  buildInsightsMarkdown,
  buildIntelligenceHistoryCsv,
  buildKnowledgeBaseCsv,
  buildKnowledgeGraphEdgesCsv,
  buildKnowledgeGraphMarkdown,
  buildKnowledgeGraphNodesCsv,
  buildPatternHistoryCsv,
  buildPatternsCsv,
  buildPatternsMarkdown,
} from '../researchIntelligence/intelligenceExportService.ts';

test('Evidence & Graph Integrity: CROSS_DATASET_DIFFERENCES insights link to both datasets and zero orphan edges exist', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');
  const cmp = compareResearchDatasets(b1d, b15m);
  const patterns = discoverHistoricalPatterns(b1d);
  const insights = generateExplainableInsights(b1d, b15m);
  const rep = generateResearchReport(b1d);

  const graph1 = buildResearchKnowledgeGraph({
    bundles: [b1d, b15m],
    comparisons: [cmp],
    patterns,
    insights,
    reports: [rep],
  });

  const nodeIds = new Set(graph1.nodes.map((n) => n.id));
  assert.ok(graph1.edges.every((e) => nodeIds.has(e.sourceId) && nodeIds.has(e.targetId)));

  // CROSS_DATASET_DIFFERENCES insight must have >= 2 SUPPORTED_BY_DATASET edges
  const crossInsightNode = graph1.nodes.find((n) => n.category === 'CROSS_DATASET_DIFFERENCES');
  assert.ok(crossInsightNode);
  const crossEdges = graph1.edges.filter(
    (e) => e.sourceId === crossInsightNode.id && e.relationship === 'SUPPORTED_BY_DATASET'
  );
  assert.equal(crossEdges.length, 2);

  // Rebuilding after removing comparison & report drops their nodes cleanly
  const graph2 = buildResearchKnowledgeGraph({
    bundles: [b1d, b15m],
    comparisons: [],
    patterns,
    insights,
    reports: [],
  });
  assert.equal(graph2.nodes.some((n) => n.type === 'COMPARISON' || n.type === 'REPORT'), false);
});

test('Storage Recovery & Export Security: all 7 parsers recover safely and all exports neutralize formulas without credentials', () => {
  for (const bad of [null, '', '{broken', '[]', '[{"partial":true}]']) {
    assert.equal(parseIntelligenceWorkspaceSafely(bad).activeSection, 'overview');
    assert.deepEqual(parseComparisonHistorySafely(bad), []);
    assert.deepEqual(parsePatternHistorySafely(bad), []);
    assert.deepEqual(parseInsightHistorySafely(bad), []);
    assert.deepEqual(parseKnowledgeBaseSafely(bad), []);
    assert.deepEqual(parseIntelligenceHistorySafely(bad), []);
    assert.equal(parseGraphFilterStateSafely(bad).nodeTypeFilter, 'ALL');
  }

  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');
  const cmp = compareResearchDatasets(b1d, b15m);
  const patterns = discoverHistoricalPatterns(b1d);
  const insights = generateExplainableInsights(b1d, b15m);
  const graph = buildResearchKnowledgeGraph({
    bundles: [b1d, b15m],
    comparisons: [cmp],
    patterns,
    insights,
    reports: [],
  });

  const allText = [
    buildComparisonMarkdown(cmp),
    buildComparisonCsv(cmp),
    buildPatternsMarkdown(patterns),
    buildPatternsCsv(patterns),
    buildPatternHistoryCsv([]),
    buildInsightsMarkdown(insights),
    buildInsightsCsv(insights),
    buildKnowledgeBaseCsv([
      {
        id: 'kb-sec',
        title: '=CMD()',
        category: 'INSIGHT',
        tags: ['sec'],
        summary: '+1+1',
        details: [],
        datasetRef: 'NIFTY_1D_120',
        provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
        calculationRef: 'test',
        createdAtIso: '2026-12-04T00:00:00.000Z',
      },
    ]),
    buildIntelligenceHistoryCsv([]),
    buildKnowledgeGraphMarkdown(graph),
    buildKnowledgeGraphNodesCsv(graph),
    buildKnowledgeGraphEdgesCsv(graph),
  ].join('\n');

  assert.ok(allText.includes(`"'=CMD()"`));
  assert.ok(allText.includes(`"'+1+1"`));
  assert.equal(/password|secret|api_key|bearer\s+/i.test(allText), false);
});

test('Performance: 5,000-bar parse + Patterns + Insights + Comparison + Knowledge Graph rebuild completes under 1000ms', () => {
  const header = 'timestamp,open,high,low,close,volume';
  const rows = [];
  const start = Date.parse('2010-01-01T00:00:00Z');
  for (let i = 0; i < 5000; i++) {
    const ts = new Date(start + i * 86400000).toISOString();
    const base = 1000 + (i % 45);
    rows.push(`${ts},${base},${base + 5},${base - 4},${base + 1},${12000 + (i % 1500)}`);
  }

  const t0 = performance.now();
  const largeBundle = parseResearchCsvUpload([header, ...rows].join('\n'), 'perf_5000.csv');
  const smallBundle = buildResearchDatasetBundle('NIFTY_15M_90');
  const cmp = compareResearchDatasets(largeBundle, smallBundle);
  const patterns = discoverHistoricalPatterns(largeBundle);
  const insights = generateExplainableInsights(largeBundle, smallBundle);
  const graph = buildResearchKnowledgeGraph({
    bundles: [largeBundle, smallBundle],
    comparisons: [cmp],
    patterns,
    insights,
    reports: [],
  });
  const elapsedMs = performance.now() - t0;

  assert.equal(largeBundle.bars.length, 5000);
  assert.ok(graph.nodes.length >= 15);
  assert.ok(elapsedMs < 1000, `Expected <1000ms for 5000-bar full Phase 59 pipeline, got ${elapsedMs.toFixed(1)}ms`);
});
