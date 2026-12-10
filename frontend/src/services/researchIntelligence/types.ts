import type { EvidenceConsistencySummary } from '../research/evidenceConsistencyService.ts';
import type { ResearchDatasetPresetId } from '../research/types.ts';

export type IntelligenceSectionId =
  | 'overview'
  | 'comparison'
  | 'patterns'
  | 'insights'
  | 'knowledge'
  | 'graph'
  | 'history';

export type EvidenceSufficiency = 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';

export type DatasetCompatibilityStatus =
  | 'COMPATIBLE'
  | 'PARTIALLY_COMPATIBLE'
  | 'LIMITED'
  | 'INSUFFICIENT_DATA';

export interface ComparisonMetricRow {
  category:
    | 'PRICE_BEHAVIOR'
    | 'TECHNICAL_INDICATORS'
    | 'VOLATILITY'
    | 'VOLUME'
    | 'DATA_QUALITY';
  metric: string;
  valueA: string;
  valueB: string;
  differenceNote: string;
}

export interface DatasetComparisonReport {
  id: string;
  datasetARef: string;
  datasetBRef: string;
  provenanceA: string;
  provenanceB: string;
  dateRangeA: string;
  dateRangeB: string;
  barCountA: number;
  barCountB: number;
  timeframeA: string;
  timeframeB: string;
  compatibilityStatus: DatasetCompatibilityStatus;
  compatibilityWarnings: string[];
  unavailableMetrics: string[];
  summary: string;
  measuredDifferences: string[];
  similarities: string[];
  methodology: string;
  educationalInterpretation: string[];
  limitationsAndUncertainty: string[];
  normalizedSeriesA: number[];
  normalizedSeriesB: number[];
  drawdownSeriesA: number[];
  drawdownSeriesB: number[];
  volatilityBars: Array<{ label: string; valueA: number | null; valueB: number | null }>;
  qualityBars: Array<{ label: string; valueA: number; valueB: number }>;
  rows: ComparisonMetricRow[];
  createdAtIso: string;
}

export type PatternCategory =
  | 'TREND_PERSISTENCE'
  | 'VOLATILITY_COMPRESSION'
  | 'VOLATILITY_EXPANSION'
  | 'DRAWDOWN_RECOVERY'
  | 'VOLUME_CONCENTRATION'
  | 'PRICE_RANGE_BEHAVIOR'
  | 'MOVING_AVERAGE_RELATIONSHIP'
  | 'RSI_RANGE_BEHAVIOR'
  | 'BOLLINGER_BANDWIDTH'
  | 'INSUFFICIENT_EVIDENCE';

export interface HistoricalPattern {
  id: string;
  category: PatternCategory;
  title: string;
  datasetRef: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  dateRange: string;
  startDate: string;
  endDate: string;
  supportingRecordCount: number;
  thresholdsUsed: string;
  supportingObservations: string[];
  methodology: string;
  evidenceSufficiency: EvidenceSufficiency;
  limitations: string[];
}

export interface PatternSimilarityComparison {
  datasetARef: string;
  datasetBRef: string;
  provenanceA: string;
  provenanceB: string;
  similarityScorePct: number;
  sharedCategories: PatternCategory[];
  durationDiffBars: number;
  volatilityContext: string;
  dataQualityCompatibility: DatasetCompatibilityStatus;
  missingEvidenceWarnings: string[];
  methodology: string;
  generatedExplanation: string;
  limitations: string[];
}

export interface PatternDiscoveryRun {
  id: string;
  datasetRef: string;
  provenance: string;
  dateRange: string;
  patternCount: number;
  patterns: HistoricalPattern[];
  summary: string;
  createdAtIso: string;
}

export type InsightCategory =
  | 'HISTORICAL_PRICE_BEHAVIOR'
  | 'TECHNICAL_INDICATOR_BEHAVIOR'
  | 'VOLATILITY_AND_RISK'
  | 'HISTORICAL_PATTERNS'
  | 'CROSS_DATASET_DIFFERENCES'
  | 'DATA_QUALITY_WARNINGS';

export interface ExplainableResearchInsight {
  id: string;
  category: InsightCategory;
  title: string;
  datasetRef: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  calculationRef: string;
  methodology: string;
  evidenceSufficiency: EvidenceSufficiency;
  consistencySummary?: EvidenceConsistencySummary;
  uncertaintyExplanation: string;
  measuredObservations: string[];
  calculationFindings: string[];
  observedRelationships: string[];
  generatedExplanation: string;
  evidenceReferences: string[];
  limitationsAndUncertainty: string[];
  createdAtIso: string;
}

export type KnowledgeCategory =
  | 'PATTERN'
  | 'INSIGHT'
  | 'COMPARISON'
  | 'DATA_QUALITY'
  | 'METHODOLOGY';

export interface KnowledgeBaseEntry {
  id: string;
  title: string;
  category: KnowledgeCategory;
  tags: string[];
  summary: string;
  details: string[];
  datasetRef: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  calculationRef: string;
  createdAtIso: string;
}

export type IntelligenceEventType =
  | 'DATASET_COMPARISON'
  | 'PATTERN_DISCOVERY'
  | 'INSIGHT_GENERATION'
  | 'KNOWLEDGE_SAVED';

export type IntelligenceOutcome = 'SUCCESS' | 'WARNING' | 'INSUFFICIENT';

export interface IntelligenceHistoryEntry {
  id: string;
  eventType: IntelligenceEventType;
  outcome: IntelligenceOutcome;
  datasetRef: string;
  provenance: string;
  summary: string;
  timestampIso: string;
}

export interface IntelligenceWorkspaceState {
  activeSection: IntelligenceSectionId;
  datasetAId: ResearchDatasetPresetId;
  datasetBId: ResearchDatasetPresetId;
  patternDatasetId: ResearchDatasetPresetId;
  insightDatasetId: ResearchDatasetPresetId;
}

export type KnowledgeGraphNodeType =
  | 'DATASET'
  | 'DATA_QUALITY'
  | 'INDICATOR'
  | 'VOLATILITY'
  | 'PATTERN'
  | 'INSIGHT'
  | 'COMPARISON'
  | 'REPORT';

export type KnowledgeGraphRelationType =
  | 'HAS_QUALITY_ASSESSMENT'
  | 'CONTAINS_PATTERN'
  | 'OBSERVED_IN_DATASET'
  | 'SUPPORTED_BY_DATASET'
  | 'REFERENCES_INDICATOR'
  | 'REFERENCES_VOLATILITY'
  | 'COMPARES_DATASETS'
  | 'INCLUDES_INSIGHT';

export interface KnowledgeGraphNode {
  id: string;
  type: KnowledgeGraphNodeType;
  label: string;
  subtitle: string;
  datasetRef: string;
  provenance: string;
  category: string;
  metadata: string[];
}

export interface KnowledgeGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relationship: KnowledgeGraphRelationType;
  evidenceRef: string;
  provenance: string;
  note: string;
}

export interface ResearchKnowledgeGraph {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  rebuiltAtIso: string;
}

export interface GraphFilterState {
  searchQuery: string;
  nodeTypeFilter: 'ALL' | KnowledgeGraphNodeType;
  relationshipFilter: 'ALL' | KnowledgeGraphRelationType;
  selectedNodeId: string | null;
}
