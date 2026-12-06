import type {
  AssistantQuestionTopic,
  ConversationMemoryContext,
  EvidenceConflictItem,
  EvidenceSourceType,
  EvidenceTier,
  QuestionClassificationResult,
  RankedEvidenceItem,
  ResearchAssistantContext,
} from './types.ts';

function topicToSourceTypes(topic: AssistantQuestionTopic): EvidenceSourceType[] {
  switch (topic) {
    case 'PRICE_BEHAVIOR':
      return ['HISTORICAL_ANALYSIS', 'DATASET', 'EXPLAINABLE_INSIGHTS'];
    case 'TECHNICAL_INDICATORS':
      return ['TECHNICAL_INDICATORS', 'EXPLAINABLE_INSIGHTS', 'PATTERN_DISCOVERY'];
    case 'VOLATILITY':
    case 'DRAWDOWN':
      return ['VOLATILITY_RESEARCH', 'EXPLAINABLE_INSIGHTS', 'PATTERN_DISCOVERY'];
    case 'PATTERNS':
      return ['PATTERN_DISCOVERY', 'EXPLAINABLE_INSIGHTS', 'HISTORICAL_ANALYSIS'];
    case 'COMPARISON':
      return ['DATASET_COMPARISON', 'DATASET', 'EXPLAINABLE_INSIGHTS'];
    case 'DATA_QUALITY':
      return ['DATASET', 'DATASET_COMPARISON', 'EXPLAINABLE_INSIGHTS'];
    case 'RESEARCH_REPORTS':
      return ['RESEARCH_REPORTS', 'HISTORICAL_ANALYSIS', 'VOLATILITY_RESEARCH'];
    case 'KNOWLEDGE_GRAPH':
      return ['KNOWLEDGE_GRAPH', 'EXPLAINABLE_INSIGHTS', 'PATTERN_DISCOVERY'];
    case 'NEWS_EVENTS':
      return ['NEWS_INTELLIGENCE', 'EXPLAINABLE_INSIGHTS', 'DATASET'];
    default:
      return ['DATASET'];
  }
}

function scoreCandidate(
  sourceType: EvidenceSourceType,
  textToSearch: string,
  sufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT',
  classification: QuestionClassificationResult,
  memory?: ConversationMemoryContext
): { score: number; reason: string; tier: EvidenceTier; selectionReason: string } {
  let score = 10;
  const reasons: string[] = [];
  let tier: EvidenceTier = 'SUPPORTING';

  const primarySources = topicToSourceTypes(classification.primaryTopic);
  const secondarySources = classification.matchedTopics
    .slice(1)
    .flatMap((t) => topicToSourceTypes(t));

  if (primarySources[0] === sourceType) {
    score += 45;
    tier = 'PRIMARY';
    reasons.push(`Primary match for ${classification.primaryTopic}`);
  } else if (primarySources.includes(sourceType)) {
    score += 30;
    reasons.push(`Supporting source for ${classification.primaryTopic}`);
  } else if (secondarySources.includes(sourceType)) {
    score += 25;
    if (secondarySources[0] === sourceType && classification.matchedTopics.length > 1) {
      tier = 'PRIMARY';
    }
    reasons.push('Multi-source topic match');
  }

  const lower = textToSearch.toLowerCase();
  const tokens = classification.normalizedQuery
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
  let keywordHits = 0;
  for (const tok of tokens) {
    if (lower.includes(tok)) keywordHits += 1;
  }
  const kwBonus = Math.min(25, keywordHits * 5);
  if (kwBonus > 0) {
    score += kwBonus;
    reasons.push(`${keywordHits} query keyword match(es)`);
  }

  if (classification.isFollowUp && memory?.lastTopic) {
    const priorSources = topicToSourceTypes(memory.lastTopic);
    if (priorSources.includes(sourceType)) {
      score += 12;
      reasons.push(`Follow-up continuity from ${memory.lastTopic}`);
    }
  }

  if (sufficiency === 'SUFFICIENT') {
    score += 8;
  } else if (sufficiency === 'PARTIAL') {
    score += 4;
  }

  const reasonText = reasons.length > 0 ? reasons.join('; ') : 'Baseline context reference';
  const selectionReason =
    tier === 'PRIMARY'
      ? `Selected as PRIMARY evidence because it directly computes metrics for ${classification.matchedTopics.join(', ')}.`
      : `Selected as SUPPORTING evidence to cross-check ${reasonText.toLowerCase()}.`;

  return {
    score: Math.min(100, score),
    reason: reasonText,
    tier,
    selectionReason,
  };
}

export function retrieveRankedEvidence(
  classification: QuestionClassificationResult,
  context: ResearchAssistantContext,
  memory?: ConversationMemoryContext,
  limit = 6
): RankedEvidenceItem[] {
  const {
    datasetRef,
    qualityReport,
    marketResearch,
    indicatorResearch,
    volatilityResearch,
    comparisonReport,
    patterns,
    insights,
    knowledgeGraph,
    savedReports,
    newsSnapshot,
  } = context;

  const candidates: Array<{
    id: string;
    sourceType: EvidenceSourceType;
    title: string;
    summary: string;
    datasetRef: string;
    calculationRef: string;
    timeRangeOrSampleSize: string;
    limitations: string;
    sufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';
  }> = [
    {
      id: 'ev-dataset-quality',
      sourceType: 'DATASET',
      title: `Dataset Quality & Validation (${qualityReport.score}/100, ${qualityReport.grade})`,
      summary: `Valid ${qualityReport.validation.validRows}/${qualityReport.validation.totalRows} bars; anomalies: ${qualityReport.anomalies.length}; duplicates: ${qualityReport.validation.duplicateCount}.`,
      datasetRef,
      calculationRef: 'analyzeDatasetQuality (Phase 57)',
      timeRangeOrSampleSize: `${qualityReport.validation.validRows}/${qualityReport.validation.totalRows} valid rows (${marketResearch.dateRangeLabel})`,
      limitations: `Reflects schema/completeness checks for ${context.provenance} only.`,
      sufficiency: qualityReport.validation.isValid ? 'SUFFICIENT' : 'INSUFFICIENT',
    },
    {
      id: 'ev-historical-market',
      sourceType: 'HISTORICAL_ANALYSIS',
      title: `Historical Market Structure (${marketResearch.trendAnalysis.classification})`,
      summary: `Window ${marketResearch.dateRangeLabel}: return ${marketResearch.priceBehavior.totalChangePct.toFixed(2)}%, range ${marketResearch.priceBehavior.priceRangePct.toFixed(2)}%, up/down ${marketResearch.priceBehavior.upBars}/${marketResearch.priceBehavior.downBars}.`,
      datasetRef,
      calculationRef: 'analyzeHistoricalMarketResearch (Phase 58.2)',
      timeRangeOrSampleSize: `${marketResearch.dateRangeLabel} (${marketResearch.priceBehavior.barCount} bars)`,
      limitations: 'Descriptive historical summary; trend structure does not imply continuation.',
      sufficiency: marketResearch.priceBehavior.barCount >= 20 ? 'SUFFICIENT' : 'PARTIAL',
    },
    {
      id: 'ev-technical-indicators',
      sourceType: 'TECHNICAL_INDICATORS',
      title: 'Technical Indicators (SMA, EMA, RSI, MACD, Bollinger, ATR)',
      summary: `${indicatorResearch.indicators.RSI.latestSummary} | ${indicatorResearch.indicators.BOLLINGER.latestSummary} | ${indicatorResearch.indicators.MACD.latestSummary}`,
      datasetRef,
      calculationRef: 'analyzeTechnicalIndicatorResearch (Phase 58.3)',
      timeRangeOrSampleSize: `${indicatorResearch.validInputBars} valid bars (${indicatorResearch.dateRangeLabel})`,
      limitations: indicatorResearch.indicators.EMA.limitations,
      sufficiency:
        indicatorResearch.validInputBars >= 50
          ? 'SUFFICIENT'
          : indicatorResearch.validInputBars >= 20
            ? 'PARTIAL'
            : 'INSUFFICIENT',
    },
    {
      id: 'ev-volatility-risk',
      sourceType: 'VOLATILITY_RESEARCH',
      title: `Volatility & Drawdown (${volatilityResearch.regime})`,
      summary: `Max drawdown ${volatilityResearch.maxDrawdownPct.toFixed(2)}%; C2C vol ${volatilityResearch.closeToCloseAnnualizedPct?.toFixed(2) ?? 'N/A'}%; Parkinson ${volatilityResearch.parkinsonAnnualizedPct?.toFixed(2) ?? 'N/A'}%.`,
      datasetRef,
      calculationRef: 'analyzeVolatilityResearch (Phase 58.4)',
      timeRangeOrSampleSize: `${volatilityResearch.dateRangeLabel} (${context.bundle.bars.length} bars)`,
      limitations: volatilityResearch.limitations[0] || 'Regime is dataset-relative, not market-wide.',
      sufficiency: volatilityResearch.closeToCloseAnnualizedPct !== null ? 'SUFFICIENT' : 'PARTIAL',
    },
    {
      id: 'ev-dataset-comparison',
      sourceType: 'DATASET_COMPARISON',
      title: `Cross-Dataset Comparison (${comparisonReport.compatibilityStatus})`,
      summary: `${comparisonReport.datasetARef} vs ${comparisonReport.datasetBRef}: ${comparisonReport.measuredDifferences[0] || 'Comparison metrics available.'}`,
      datasetRef: `${comparisonReport.datasetARef} vs ${comparisonReport.datasetBRef}`,
      calculationRef: 'compareResearchDatasets (Phase 59.2)',
      timeRangeOrSampleSize: `2 datasets (${comparisonReport.compatibilityStatus})`,
      limitations:
        comparisonReport.compatibilityWarnings[0] || 'Cross-timeframe differences limit direct alignment.',
      sufficiency:
        comparisonReport.compatibilityStatus === 'INSUFFICIENT_DATA' ? 'INSUFFICIENT' : 'SUFFICIENT',
    },
    {
      id: 'ev-knowledge-graph',
      sourceType: 'KNOWLEDGE_GRAPH',
      title: `Research Knowledge Graph (${knowledgeGraph.nodes.length} nodes, ${knowledgeGraph.edges.length} edges)`,
      summary: 'Deterministic lineage connecting datasets, quality assessments, indicators, volatility, patterns, insights, and reports.',
      datasetRef,
      calculationRef: 'buildResearchKnowledgeGraph (Phase 59.5)',
      timeRangeOrSampleSize: `${knowledgeGraph.nodes.length} nodes / ${knowledgeGraph.edges.length} edges`,
      limitations: 'Lineage edges represent analytical provenance, not causal proof.',
      sufficiency: knowledgeGraph.nodes.length > 0 ? 'SUFFICIENT' : 'INSUFFICIENT',
    },
    {
      id: 'ev-research-reports',
      sourceType: 'RESEARCH_REPORTS',
      title: `Research History (${savedReports.length} saved reports)`,
      summary:
        savedReports.length > 0
          ? `Latest report: ${savedReports[0].title} (v${savedReports[0].reportVersion || 1}).`
          : 'No archived research reports saved yet in Research History.',
      datasetRef,
      calculationRef: 'generateResearchReport (Phase 58.5)',
      timeRangeOrSampleSize: `${savedReports.length} archived report(s)`,
      limitations: 'Reports reflect snapshots at generation time.',
      sufficiency: savedReports.length > 0 ? 'SUFFICIENT' : 'PARTIAL',
    },
    {
      id: 'ev-news-intelligence',
      sourceType: 'NEWS_INTELLIGENCE',
      title: `News & Global Events (${newsSnapshot.events.length} grouped events, ${newsSnapshot.sourceStatus.origin})`,
      summary: `${newsSnapshot.articles.length} news articles (${newsSnapshot.duplicateArticlesDetected} duplicates) and ${newsSnapshot.socialPosts.length} public social posts.`,
      datasetRef: newsSnapshot.sourceStatus.label,
      calculationRef: 'buildNewsIntelligenceSnapshot (Phase 60.4)',
      timeRangeOrSampleSize: `Last updated ${newsSnapshot.sourceStatus.lastUpdatedIso.slice(0, 10)} (${newsSnapshot.events.length} events)`,
      limitations: newsSnapshot.sourceStatus.availabilityNote,
      sufficiency: newsSnapshot.events.length > 0 ? 'SUFFICIENT' : 'INSUFFICIENT',
    },
  ];

  patterns.slice(0, 3).forEach((p) => {
    candidates.push({
      id: `ev-pattern-${p.id}`,
      sourceType: 'PATTERN_DISCOVERY',
      title: `Pattern: ${p.title} (${p.category})`,
      summary: `${p.supportingRecordCount} supporting records (${p.evidenceSufficiency}): ${p.supportingObservations[0] || p.methodology}`,
      datasetRef,
      calculationRef: 'discoverHistoricalPatterns (Phase 59.3)',
      timeRangeOrSampleSize: `${p.startDate.slice(0, 10)} → ${p.endDate.slice(0, 10)} (${p.supportingRecordCount} records)`,
      limitations: p.limitations[0] || 'Historical pattern detection does not forecast future occurrences.',
      sufficiency:
        p.evidenceSufficiency === 'SUFFICIENT'
          ? 'SUFFICIENT'
          : p.evidenceSufficiency === 'PARTIAL'
            ? 'PARTIAL'
            : 'INSUFFICIENT',
    });
  });

  insights.slice(0, 3).forEach((ins) => {
    candidates.push({
      id: `ev-insight-${ins.id}`,
      sourceType: 'EXPLAINABLE_INSIGHTS',
      title: `Insight: ${ins.title} (${ins.category})`,
      summary: ins.measuredObservations[0] || ins.generatedExplanation,
      datasetRef,
      calculationRef: 'generateExplainableInsights (Phase 59.4)',
      timeRangeOrSampleSize: `${ins.measuredObservations.length} observation(s)`,
      limitations: ins.limitationsAndUncertainty[0] || 'Observational insight only.',
      sufficiency:
        ins.evidenceSufficiency === 'SUFFICIENT'
          ? 'SUFFICIENT'
          : ins.evidenceSufficiency === 'PARTIAL'
            ? 'PARTIAL'
            : 'INSUFFICIENT',
    });
  });

  const ranked: RankedEvidenceItem[] = candidates.map((c) => {
    const scored = scoreCandidate(
      c.sourceType,
      `${c.title} ${c.summary}`,
      c.sufficiency,
      classification,
      memory
    );
    return {
      id: c.id,
      sourceType: c.sourceType,
      evidenceTier: scored.tier,
      title: c.title,
      summary: c.summary,
      datasetRef: c.datasetRef,
      calculationRef: c.calculationRef,
      timeRangeOrSampleSize: c.timeRangeOrSampleSize,
      relevanceScore: scored.score,
      relevanceReason: scored.reason,
      selectionReason: scored.selectionReason,
      limitations: c.limitations,
      evidenceSufficiency: c.sufficiency,
    };
  });

  ranked.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
    return a.id.localeCompare(b.id);
  });

  return ranked.slice(0, limit);
}

export function detectConflictingEvidence(
  context: ResearchAssistantContext
): EvidenceConflictItem[] {
  const conflicts: EvidenceConflictItem[] = [];
  const { marketResearch, volatilityResearch, indicatorResearch, comparisonReport, qualityReport, patterns } =
    context;

  // 1. Positive trend structure vs High/Extreme volatility or drawdown
  if (
    marketResearch.trendAnalysis.classification === 'UPTREND_STRUCTURE' &&
    (volatilityResearch.regime === 'HIGH' ||
      volatilityResearch.regime === 'EXTREME' ||
      volatilityResearch.maxDrawdownPct <= -2.5)
  ) {
    conflicts.push({
      id: 'conflict-trend-vs-vol',
      title: 'Positive Period Trend vs Elevated Volatility / Drawdown',
      observationA: `Historical Market Research classifies trend as ${marketResearch.trendAnalysis.classification} (${marketResearch.priceBehavior.totalChangePct.toFixed(2)}% net change).`,
      observationB: `Volatility & Risk records ${volatilityResearch.regime} volatility regime (${volatilityResearch.volatilityPercentile?.toFixed(1) ?? 'N/A'}% percentile) and ${volatilityResearch.maxDrawdownPct.toFixed(2)}% max drawdown.`,
      explanation:
        'Positive net period return coexisted with elevated intrawindow dispersion or pullbacks; net trend direction does not imply low historical risk.',
    });
  }

  // 2. RSI extreme vs MACD histogram divergence
  const lastInd = indicatorResearch.series[indicatorResearch.series.length - 1];
  if (lastInd && lastInd.rsi14 !== null && lastInd.macdHistogram !== null) {
    if (lastInd.rsi14 >= 70 && lastInd.macdHistogram < 0) {
      conflicts.push({
        id: 'conflict-rsi-vs-macd-bearish-hist',
        title: 'Elevated RSI(14) vs Negative MACD Histogram',
        observationA: `RSI(14) is elevated at ${lastInd.rsi14.toFixed(2)} (>= 70 threshold).`,
        observationB: `MACD Histogram is negative (${lastInd.macdHistogram.toFixed(2)}), showing slowing short-term momentum.`,
        explanation:
          'Oscillator level and momentum-difference indicators can diverge at turning points; neither serves as a predictive signal.',
      });
    } else if (lastInd.rsi14 <= 30 && lastInd.macdHistogram > 0) {
      conflicts.push({
        id: 'conflict-rsi-vs-macd-bullish-hist',
        title: 'Low RSI(14) vs Positive MACD Histogram',
        observationA: `RSI(14) is low at ${lastInd.rsi14.toFixed(2)} (<= 30 threshold).`,
        observationB: `MACD Histogram is positive (${lastInd.macdHistogram.toFixed(2)}).`,
        explanation:
          'Level-based RSI and EMA-difference MACD measure different lookback dynamics and can show opposing signs.',
      });
    }
  }

  // 3. High data quality vs Limited cross-dataset compatibility
  if (
    qualityReport.score >= 85 &&
    (comparisonReport.compatibilityStatus === 'LIMITED' ||
      comparisonReport.compatibilityStatus === 'PARTIALLY_COMPATIBLE')
  ) {
    conflicts.push({
      id: 'conflict-quality-vs-compat',
      title: 'High Single-Dataset Quality vs Cross-Dataset Compatibility Warning',
      observationA: `Active dataset passes Phase 57 Data Quality at ${qualityReport.score}/100 (${qualityReport.grade}).`,
      observationB: `Comparison with ${comparisonReport.datasetBRef} is ${comparisonReport.compatibilityStatus} (${comparisonReport.compatibilityWarnings.length} warning(s)).`,
      explanation:
        'Clean single-dataset OHLCV rows do not guarantee timeframe or window compatibility when comparing against a secondary dataset.',
    });
  }

  // 4. Pattern sufficiency mixed
  const sufficientCount = patterns.filter((p) => p.evidenceSufficiency === 'SUFFICIENT').length;
  const insufficientCount = patterns.filter((p) => p.evidenceSufficiency !== 'SUFFICIENT').length;
  if (sufficientCount > 0 && insufficientCount > 0) {
    conflicts.push({
      id: 'conflict-pattern-sufficiency',
      title: 'Mixed Evidence Sufficiency Across Discovered Patterns',
      observationA: `${sufficientCount} pattern category(ies) meet SUFFICIENT record thresholds.`,
      observationB: `${insufficientCount} pattern category(ies) are PARTIAL or INSUFFICIENT.`,
      explanation:
        'Some structural observations have dense bar support while others lack enough occurrences in this window.',
    });
  }

  return conflicts;
}
