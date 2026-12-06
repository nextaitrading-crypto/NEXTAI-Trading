import type { DataQualityReport } from '../../lib/dataQualityEngine.ts';
import type { NewsIntelligenceSnapshot } from '../newsIntelligence/types.ts';
import type { HistoricalMarketResearchReport } from '../research/historicalMarketResearchService.ts';
import type { TechnicalIndicatorResearchReport } from '../research/technicalIndicatorResearchService.ts';
import type { ResearchDatasetBundle, ResearchDatasetPresetId, ResearchReport } from '../research/types.ts';
import type { VolatilityResearchReport } from '../research/volatilityResearchService.ts';
import type {
  DatasetComparisonReport,
  ExplainableResearchInsight,
  HistoricalPattern,
  ResearchKnowledgeGraph,
} from '../researchIntelligence/types.ts';

export type ResearchAssistantProviderMode = 'DETERMINISTIC_LOCAL_ENGINE';

export type AssistantQuestionTopic =
  | 'PRICE_BEHAVIOR'
  | 'TECHNICAL_INDICATORS'
  | 'VOLATILITY'
  | 'DRAWDOWN'
  | 'PATTERNS'
  | 'COMPARISON'
  | 'DATA_QUALITY'
  | 'RESEARCH_REPORTS'
  | 'KNOWLEDGE_GRAPH'
  | 'NEWS_EVENTS'
  | 'UNSUPPORTED';

export type EvidenceSourceType =
  | 'DATASET'
  | 'HISTORICAL_ANALYSIS'
  | 'TECHNICAL_INDICATORS'
  | 'VOLATILITY_RESEARCH'
  | 'PATTERN_DISCOVERY'
  | 'DATASET_COMPARISON'
  | 'EXPLAINABLE_INSIGHTS'
  | 'KNOWLEDGE_GRAPH'
  | 'RESEARCH_REPORTS'
  | 'NEWS_INTELLIGENCE';

export type EvidenceTier = 'PRIMARY' | 'SUPPORTING';

export interface RankedEvidenceItem {
  id: string;
  sourceType: EvidenceSourceType;
  evidenceTier: EvidenceTier;
  title: string;
  summary: string;
  datasetRef: string;
  calculationRef: string;
  timeRangeOrSampleSize: string;
  relevanceScore: number;
  relevanceReason: string;
  selectionReason: string;
  limitations: string;
  evidenceSufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';
}

export interface EvidenceConflictItem {
  id: string;
  title: string;
  observationA: string;
  observationB: string;
  explanation: string;
}

export type AnswerStructureType =
  | 'SINGLE_TOPIC_SUMMARY'
  | 'MULTI_SOURCE_COMPARISON'
  | 'AMBIGUITY_CLARIFICATION'
  | 'LIMITATION_DISCLOSURE';

export interface EvidenceSufficiencySummary {
  overallLevel: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';
  rationale: string;
}

export interface ConversationMemoryContext {
  activeDatasetId: ResearchDatasetPresetId;
  lastTopic: AssistantQuestionTopic | null;
  recentTopics: AssistantQuestionTopic[];
  referencedIndicators: string[];
  referencedPatterns: string[];
  referencedInsights: string[];
  lastQuestionSummary?: string;
}

export interface QuestionClassificationResult {
  primaryTopic: AssistantQuestionTopic;
  matchedTopics: AssistantQuestionTopic[];
  isFollowUp: boolean;
  isAmbiguous: boolean;
  ambiguityReason?: string;
  explicitDatasetSwitch?: ResearchDatasetPresetId;
  detectedIndicators: string[];
  normalizedQuery: string;
}

export interface AssistantEvidenceLink {
  label: string;
  targetPage: 'research_insights' | 'research_intelligence' | 'historical_backtest' | 'news_intelligence';
  targetSubSection?: string;
}

export interface AssistantStructuredResponse {
  topic: AssistantQuestionTopic;
  topicsMatched: AssistantQuestionTopic[];
  answerStructureType: AnswerStructureType;
  isSupported: boolean;
  isFollowUp: boolean;
  resolvedContextSummary?: string;
  clarificationPrompt?: string;
  providerMode: ResearchAssistantProviderMode;
  directAnswer: string;
  measuredObservations: string[];
  calculationFindings: string[];
  methodologyNotes: string[];
  generatedExplanation: string;
  conflictingEvidence: EvidenceConflictItem[];
  missingOrInsufficientEvidence: string[];
  evidenceSufficiencySummary: EvidenceSufficiencySummary;
  rankedEvidence: RankedEvidenceItem[];
  followUpSuggestions: string[];
  datasetReferences: string[];
  calculationReferences: string[];
  limitationsAndUncertainty: string[];
  evidenceLinks: AssistantEvidenceLink[];
}

export interface ResearchChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  structured?: AssistantStructuredResponse;
  createdAtIso: string;
}

export interface ResearchConversation {
  id: string;
  title: string;
  datasetId: ResearchDatasetPresetId;
  memory?: ConversationMemoryContext;
  createdAtIso: string;
  updatedAtIso: string;
  messages: ResearchChatMessage[];
}

export interface ResearchAssistantContext {
  datasetId: ResearchDatasetPresetId;
  datasetRef: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  bundle: ResearchDatasetBundle;
  qualityReport: DataQualityReport;
  marketResearch: HistoricalMarketResearchReport;
  indicatorResearch: TechnicalIndicatorResearchReport;
  volatilityResearch: VolatilityResearchReport;
  comparisonReport: DatasetComparisonReport;
  patterns: HistoricalPattern[];
  insights: ExplainableResearchInsight[];
  savedReports: ResearchReport[];
  knowledgeGraph: ResearchKnowledgeGraph;
  newsSnapshot: NewsIntelligenceSnapshot;
}

export interface ResearchAssistantAdapter {
  id: string;
  label: string;
  providerMode: ResearchAssistantProviderMode;
  generateResponse(
    question: string,
    context: ResearchAssistantContext,
    conversation?: ResearchConversation
  ): AssistantStructuredResponse;
}
