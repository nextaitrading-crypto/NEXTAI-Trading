import { buildNewsIntelligenceSnapshot } from '../newsIntelligence/newsIntelligenceService.ts';
import { analyzeHistoricalMarketResearch } from '../research/historicalMarketResearchService.ts';
import { buildResearchDatasetBundle } from '../research/researchDatasetService.ts';
import { researchHistoryService } from '../research/researchHistoryService.ts';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import type { ResearchDatasetBundle, ResearchDatasetPresetId } from '../research/types.ts';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';
import { compareResearchDatasets } from '../researchIntelligence/datasetComparisonService.ts';
import { buildResearchKnowledgeGraph } from '../researchIntelligence/knowledgeGraphService.ts';
import { discoverHistoricalPatterns } from '../researchIntelligence/patternDiscoveryService.ts';
import { generateExplainableInsights } from '../researchIntelligence/researchInsightService.ts';
import type { ResearchAssistantContext } from './types.ts';

export function buildResearchAssistantContext(
  datasetId: ResearchDatasetPresetId = 'NIFTY_1D_120',
  customBundle?: ResearchDatasetBundle
): ResearchAssistantContext {
  const bundle = customBundle || buildResearchDatasetBundle(datasetId);
  const secondary =
    datasetId === 'NIFTY_15M_90'
      ? buildResearchDatasetBundle('NIFTY_1D_120')
      : buildResearchDatasetBundle('NIFTY_15M_90');

  const qualityReport = bundle.qualityReport;
  const datasetName = qualityReport.provenance.datasetName;
  const provenance = qualityReport.provenance.origin;
  const datasetRef = `${datasetName} (${qualityReport.provenance.version})`;

  const marketResearch = analyzeHistoricalMarketResearch(bundle.bars, datasetName, provenance);
  const indicatorResearch = analyzeTechnicalIndicatorResearch(bundle.bars, datasetName, provenance);
  const volatilityResearch = analyzeVolatilityResearch(bundle.bars, datasetName, provenance);
  const comparisonReport = compareResearchDatasets(bundle, secondary);
  const patterns = discoverHistoricalPatterns(bundle);
  const insights = generateExplainableInsights(bundle, secondary);
  const savedReports = researchHistoryService.getReports();
  const knowledgeGraph = buildResearchKnowledgeGraph({
    bundles: [bundle, secondary],
    comparisons: [comparisonReport],
    patterns,
    insights,
    reports: savedReports,
  });
  const newsSnapshot = buildNewsIntelligenceSnapshot();

  return {
    datasetId,
    datasetRef,
    provenance,
    bundle,
    qualityReport,
    marketResearch,
    indicatorResearch,
    volatilityResearch,
    comparisonReport,
    patterns,
    insights,
    savedReports,
    knowledgeGraph,
    newsSnapshot,
  };
}
