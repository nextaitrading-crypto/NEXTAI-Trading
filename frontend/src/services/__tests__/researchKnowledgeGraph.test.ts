// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResearchDatasetBundle } from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import { compareResearchDatasets } from '../researchIntelligence/datasetComparisonService.ts';
import { discoverHistoricalPatterns } from '../researchIntelligence/patternDiscoveryService.ts';
import { generateExplainableInsights } from '../researchIntelligence/researchInsightService.ts';
import {
  buildResearchKnowledgeGraph,
  parseGraphFilterStateSafely,
} from '../researchIntelligence/knowledgeGraphService.ts';
import {
  buildKnowledgeGraphEdgesCsv,
  buildKnowledgeGraphMarkdown,
  buildKnowledgeGraphNodesCsv,
} from '../researchIntelligence/intelligenceExportService.ts';

test('buildResearchKnowledgeGraph connects all 8 node types with evidence-backed relationships', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const b15m = buildResearchDatasetBundle('NIFTY_15M_90');
  const cmp = compareResearchDatasets(b1d, b15m);
  const patterns = discoverHistoricalPatterns(b1d);
  const insights = generateExplainableInsights(b1d, b15m);
  const rep = generateResearchReport(b1d);

  const graph = buildResearchKnowledgeGraph({
    bundles: [b1d, b15m],
    comparisons: [cmp],
    patterns,
    insights,
    reports: [rep],
    rebuiltAtIso: '2026-12-04T00:00:00.000Z',
  });

  const nodeTypes = new Set(graph.nodes.map((n) => n.type));
  for (const t of [
    'DATASET',
    'DATA_QUALITY',
    'INDICATOR',
    'VOLATILITY',
    'PATTERN',
    'INSIGHT',
    'COMPARISON',
    'REPORT',
  ]) {
    assert.ok(nodeTypes.has(t), `Missing node type ${t}`);
  }

  const relTypes = new Set(graph.edges.map((e) => e.relationship));
  for (const r of [
    'HAS_QUALITY_ASSESSMENT',
    'CONTAINS_PATTERN',
    'OBSERVED_IN_DATASET',
    'SUPPORTED_BY_DATASET',
    'REFERENCES_INDICATOR',
    'REFERENCES_VOLATILITY',
    'COMPARES_DATASETS',
    'INCLUDES_INSIGHT',
  ]) {
    assert.ok(relTypes.has(r), `Missing relationship ${r}`);
  }

  assert.ok(graph.edges.every((e) => e.evidenceRef && e.provenance));
});

test('buildResearchKnowledgeGraph deduplicates nodes, guards missing references, and recovers filters safely', () => {
  const b1d = buildResearchDatasetBundle('NIFTY_1D_120');
  const patterns = discoverHistoricalPatterns(b1d);
  const orphanPattern = {
    ...patterns[0],
    id: 'orphan-1',
    datasetRef: 'NON_EXISTENT_DATASET (v99)',
  };

  const graph = buildResearchKnowledgeGraph({
    bundles: [b1d, b1d], // duplicate bundle
    comparisons: [],
    patterns: [patterns[0], patterns[0], orphanPattern],
    insights: [],
    reports: [],
  });

  // Duplicate dataset & pattern must be deduplicated
  assert.equal(graph.nodes.filter((n) => n.type === 'DATASET').length, 1);
  // Orphan pattern must NOT produce orphan edges
  assert.equal(
    graph.edges.some((e) => e.targetId === 'pat-orphan-1' || e.sourceId === 'pat-orphan-1'),
    false
  );

  // Corrupted filter recovery
  for (const bad of [null, '', '{broken', '[]', '{"nodeTypeFilter":"BAD","relationshipFilter":"BAD"}']) {
    const f = parseGraphFilterStateSafely(bad);
    assert.equal(f.nodeTypeFilter, 'ALL');
    assert.equal(f.relationshipFilter, 'ALL');
    assert.equal(f.selectedNodeId, null);
  }

  const md = buildKnowledgeGraphMarkdown(graph);
  assert.ok(md.includes('RESEARCH KNOWLEDGE GRAPH REPORT'));
  const nodesCsv = buildKnowledgeGraphNodesCsv(graph);
  assert.ok(nodesCsv.includes('id,type,label,category,dataset_ref,provenance'));
  const edgesCsv = buildKnowledgeGraphEdgesCsv(graph);
  assert.ok(edgesCsv.includes('id,source_id,relationship,target_id,provenance'));
});
