import { escapeCsvCell } from '../../lib/dataQualityEngine.ts';
import type {
  DatasetComparisonReport,
  ExplainableResearchInsight,
  HistoricalPattern,
  IntelligenceHistoryEntry,
  KnowledgeBaseEntry,
  PatternDiscoveryRun,
  PatternSimilarityComparison,
  ResearchKnowledgeGraph,
} from './types.ts';

export function buildComparisonMarkdown(report: DatasetComparisonReport): string {
  return [
    '# NEXTRADE AI — CROSS-DATASET COMPARISON REPORT',
    '',
    `- **Mode:** READ_ONLY_EDUCATIONAL`,
    `- **Compatibility Status:** ${report.compatibilityStatus}`,
    `- **Dataset A:** ${report.datasetARef} (${report.provenanceA}, ${report.timeframeA}, ${report.dateRangeA}, ${report.barCountA} bars)`,
    `- **Dataset B:** ${report.datasetBRef} (${report.provenanceB}, ${report.timeframeB}, ${report.dateRangeB}, ${report.barCountB} bars)`,
    `- **Generated At:** ${report.createdAtIso}`,
    '',
    '## Summary',
    `- ${report.summary}`,
    '',
    ...(report.compatibilityWarnings.length > 0
      ? [
          '## Compatibility Warnings',
          ...report.compatibilityWarnings.map((w) => `- ${w}`),
          '',
        ]
      : []),
    '## Measured Differences & Similarities',
    ...report.measuredDifferences.map((d) => `- **Difference:** ${d}`),
    ...report.similarities.map((s) => `- **Similarity:** ${s}`),
    '',
    ...(report.unavailableMetrics.length > 0
      ? ['## Unavailable Metrics', ...report.unavailableMetrics.map((u) => `- ${u}`), '']
      : []),
    '## Comparison Metrics',
    ...report.rows.map(
      (r) => `- **[${r.category}] ${r.metric}:** A=${r.valueA} | B=${r.valueB} (${r.differenceNote})`
    ),
    '',
    '## Methodology',
    `- ${report.methodology}`,
    '',
    '## Educational Interpretation (Generated Commentary)',
    ...report.educationalInterpretation.map((e) => `- ${e}`),
    '',
    '## Limitations & Uncertainty',
    ...report.limitationsAndUncertainty.map((l) => `- ${l}`),
  ].join('\n');
}

export function buildComparisonCsv(report: DatasetComparisonReport): string {
  const esc = escapeCsvCell;
  const header = [
    'compatibility_status',
    'dataset_a',
    'dataset_b',
    'category',
    'metric',
    'value_a',
    'value_b',
    'difference_note',
  ].join(',');
  const rows = report.rows.map((r) =>
    [
      esc(report.compatibilityStatus),
      esc(report.datasetARef),
      esc(report.datasetBRef),
      esc(r.category),
      esc(r.metric),
      esc(r.valueA),
      esc(r.valueB),
      esc(r.differenceNote),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildInsightsMarkdown(insights: ExplainableResearchInsight[]): string {
  return [
    '# NEXTRADE AI — EXPLAINABLE RESEARCH INSIGHTS',
    '',
    '- **Mode:** READ_ONLY_EDUCATIONAL',
    `- **Total Insights:** ${insights.length}`,
    '',
    ...insights.flatMap((ins) => [
      `## [${ins.category}] ${ins.title}`,
      `- **ID:** ${ins.id} | **Sufficiency:** ${ins.evidenceSufficiency}`,
      `- **Dataset:** ${ins.datasetRef} (${ins.provenance})`,
      `- **Calculation:** ${ins.calculationRef}`,
      `- **Methodology:** ${ins.methodology}`,
      '- **Measured Observations:**',
      ...ins.measuredObservations.map((m) => `  - ${m}`),
      '- **Calculation Findings:**',
      ...ins.calculationFindings.map((c) => `  - ${c}`),
      ...(ins.observedRelationships.length > 0
        ? [
            '- **Observed Relationships (Non-Causal):**',
            ...ins.observedRelationships.map((r) => `  - ${r}`),
          ]
        : []),
      `- **Generated Educational Explanation:** ${ins.generatedExplanation}`,
      `- **Uncertainty:** ${ins.uncertaintyExplanation}`,
      '- **Limitations:**',
      ...ins.limitationsAndUncertainty.map((l) => `  - ${l}`),
      '',
    ]),
  ].join('\n');
}

export function buildInsightsCsv(insights: ExplainableResearchInsight[]): string {
  const esc = escapeCsvCell;
  const header = [
    'id',
    'category',
    'evidence_sufficiency',
    'title',
    'dataset_ref',
    'provenance',
    'calculation_ref',
    'methodology',
    'measured_observations',
    'calculation_findings',
    'observed_relationships',
    'generated_explanation',
    'uncertainty',
    'created_at',
  ].join(',');
  const rows = insights.map((i) =>
    [
      esc(i.id),
      esc(i.category),
      esc(i.evidenceSufficiency),
      esc(i.title),
      esc(i.datasetRef),
      esc(i.provenance),
      esc(i.calculationRef),
      esc(i.methodology),
      esc(i.measuredObservations.join(' | ')),
      esc(i.calculationFindings.join(' | ')),
      esc(i.observedRelationships.join(' | ')),
      esc(i.generatedExplanation),
      esc(i.uncertaintyExplanation),
      esc(i.createdAtIso),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildKnowledgeBaseCsv(entries: KnowledgeBaseEntry[]): string {
  const esc = escapeCsvCell;
  const header = [
    'id',
    'title',
    'category',
    'tags',
    'dataset_ref',
    'provenance',
    'calculation_ref',
    'summary',
    'created_at',
  ].join(',');
  const rows = entries.map((e) =>
    [
      esc(e.id),
      esc(e.title),
      esc(e.category),
      esc(e.tags.join(';')),
      esc(e.datasetRef),
      esc(e.provenance),
      esc(e.calculationRef),
      esc(e.summary),
      esc(e.createdAtIso),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildIntelligenceHistoryCsv(entries: IntelligenceHistoryEntry[]): string {
  const esc = escapeCsvCell;
  const header = ['timestamp', 'event_type', 'outcome', 'dataset_ref', 'provenance', 'summary'].join(',');
  const rows = entries.map((e) =>
    [
      esc(e.timestampIso),
      esc(e.eventType),
      esc(e.outcome),
      esc(e.datasetRef),
      esc(e.provenance),
      esc(e.summary),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildPatternsMarkdown(
  patterns: HistoricalPattern[],
  similarity?: PatternSimilarityComparison | null
): string {
  return [
    '# NEXTRADE AI — HISTORICAL PATTERN DISCOVERY REPORT',
    '',
    '- **Mode:** READ_ONLY_EDUCATIONAL',
    `- **Total Patterns:** ${patterns.length}`,
    '',
    '## Discovered Patterns (Measured Observations)',
    ...patterns.flatMap((p) => [
      `### ${p.title} (${p.category})`,
      `- **Dataset:** ${p.datasetRef} (${p.provenance}) | **Window:** ${p.dateRange} | **Records:** ${p.supportingRecordCount} | **Sufficiency:** ${p.evidenceSufficiency}`,
      `- **Thresholds:** ${p.thresholdsUsed}`,
      `- **Methodology:** ${p.methodology}`,
      ...p.supportingObservations.map((o) => `  - ${o}`),
      `- **Limitations:** ${p.limitations.join(' ')}`,
      '',
    ]),
    ...(similarity
      ? [
          '## Pattern Similarity Comparison',
          `- **Datasets:** ${similarity.datasetARef} vs ${similarity.datasetBRef}`,
          `- **Similarity Score:** ${similarity.similarityScorePct}% | **Quality Compatibility:** ${similarity.dataQualityCompatibility}`,
          `- **Volatility Context:** ${similarity.volatilityContext}`,
          `- **Generated Educational Explanation:** ${similarity.generatedExplanation}`,
          `- **Limitations:** ${similarity.limitations.join(' ')}`,
        ]
      : []),
  ].join('\n');
}

export function buildPatternsCsv(patterns: HistoricalPattern[]): string {
  const esc = escapeCsvCell;
  const header = [
    'id',
    'category',
    'title',
    'dataset_ref',
    'provenance',
    'start_date',
    'end_date',
    'supporting_records',
    'sufficiency',
    'thresholds',
    'methodology',
  ].join(',');
  const rows = patterns.map((p) =>
    [
      esc(p.id),
      esc(p.category),
      esc(p.title),
      esc(p.datasetRef),
      esc(p.provenance),
      esc(p.startDate),
      esc(p.endDate),
      esc(p.supportingRecordCount),
      esc(p.evidenceSufficiency),
      esc(p.thresholdsUsed),
      esc(p.methodology),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildPatternHistoryCsv(runs: PatternDiscoveryRun[]): string {
  const esc = escapeCsvCell;
  const header = ['run_id', 'created_at', 'dataset_ref', 'provenance', 'date_range', 'pattern_count', 'summary'].join(',');
  const rows = runs.map((r) =>
    [
      esc(r.id),
      esc(r.createdAtIso),
      esc(r.datasetRef),
      esc(r.provenance),
      esc(r.dateRange),
      esc(r.patternCount),
      esc(r.summary),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}


export function buildKnowledgeGraphMarkdown(graph: ResearchKnowledgeGraph): string {
  return [
    '# NEXTRADE AI — RESEARCH KNOWLEDGE GRAPH REPORT',
    '',
    '- **Mode:** READ_ONLY_EDUCATIONAL',
    `- **Rebuilt At:** ${graph.rebuiltAtIso}`,
    `- **Total Nodes:** ${graph.nodes.length} | **Total Relationships:** ${graph.edges.length}`,
    '',
    '## Graph Nodes',
    ...graph.nodes.map(
      (n) => `- **[${n.type}] ${n.label}** (${n.datasetRef}, ${n.provenance}) — ${n.subtitle}`
    ),
    '',
    '## Evidence-Backed Relationships (Non-Causal)',
    ...graph.edges.map(
      (e) =>
        `- **${e.sourceId}** —[${e.relationship}]→ **${e.targetId}** (${e.provenance}) | Evidence: ${e.evidenceRef}`
    ),
  ].join('\n');
}

export function buildKnowledgeGraphNodesCsv(graph: ResearchKnowledgeGraph): string {
  const esc = escapeCsvCell;
  const header = ['id', 'type', 'label', 'category', 'dataset_ref', 'provenance', 'subtitle'].join(',');
  const rows = graph.nodes.map((n) =>
    [
      esc(n.id),
      esc(n.type),
      esc(n.label),
      esc(n.category),
      esc(n.datasetRef),
      esc(n.provenance),
      esc(n.subtitle),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildKnowledgeGraphEdgesCsv(graph: ResearchKnowledgeGraph): string {
  const esc = escapeCsvCell;
  const header = ['id', 'source_id', 'relationship', 'target_id', 'provenance', 'evidence_ref', 'note'].join(',');
  const rows = graph.edges.map((e) =>
    [
      esc(e.id),
      esc(e.sourceId),
      esc(e.relationship),
      esc(e.targetId),
      esc(e.provenance),
      esc(e.evidenceRef),
      esc(e.note),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
