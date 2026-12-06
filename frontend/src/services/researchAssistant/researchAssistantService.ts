import {
  detectConflictingEvidence,
  retrieveRankedEvidence,
} from './evidenceRetrievalService.ts';
import {
  classifyResearchQuestionWithContext,
  generateFollowUpSuggestions,
} from './researchMessageService.ts';
import type {
  AnswerStructureType,
  AssistantEvidenceLink,
  AssistantQuestionTopic,
  AssistantStructuredResponse,
  ConversationMemoryContext,
  EvidenceSufficiencySummary,
  RankedEvidenceItem,
  ResearchAssistantAdapter,
  ResearchAssistantContext,
  ResearchConversation,
} from './types.ts';

function fmt(val: number | null, suffix = '', digits = 2): string {
  if (val === null || !Number.isFinite(val)) return 'Unavailable';
  return `${val.toFixed(digits)}${suffix}`;
}

interface TopicSlice {
  directSummary: string;
  measured: string[];
  calculations: string[];
  methodology: string[];
  explanation: string;
  datasetRefs: string[];
  calcRefs: string[];
  limitations: string[];
  missingEvidence: string[];
  links: AssistantEvidenceLink[];
}

function buildTopicSlice(
  topic: AssistantQuestionTopic,
  context: ResearchAssistantContext
): TopicSlice {
  const {
    datasetRef,
    provenance,
    qualityReport,
    marketResearch,
    indicatorResearch,
    volatilityResearch,
    comparisonReport,
    patterns,
    savedReports,
    knowledgeGraph,
    newsSnapshot,
  } = context;

  switch (topic) {
    case 'PRICE_BEHAVIOR':
      return {
        directSummary: `Over ${marketResearch.dateRangeLabel} (${marketResearch.priceBehavior.barCount} bars), the dataset exhibits ${marketResearch.trendAnalysis.classification} with a ${marketResearch.priceBehavior.totalChangePct >= 0 ? '+' : ''}${marketResearch.priceBehavior.totalChangePct.toFixed(2)}% period return.`,
        measured: [
          `Window: ${marketResearch.dateRangeLabel} (${marketResearch.priceBehavior.barCount} bars)`,
          `Period Return: ${marketResearch.priceBehavior.totalChangePct >= 0 ? '+' : ''}${marketResearch.priceBehavior.totalChangePct.toFixed(2)}% | High: ${marketResearch.priceBehavior.periodHigh.toFixed(2)} | Low: ${marketResearch.priceBehavior.periodLow.toFixed(2)}`,
          `Up / Down / Flat Bars: ${marketResearch.priceBehavior.upBars} / ${marketResearch.priceBehavior.downBars} / ${marketResearch.priceBehavior.flatBars}`,
        ],
        calculations: [
          `Deterministic Trend Classification: ${marketResearch.trendAnalysis.classification}`,
          `High-Low Range: ${marketResearch.priceBehavior.priceRangePct.toFixed(2)}% | Events Flagged: ${marketResearch.events.length}`,
        ],
        methodology: [
          `Historical Market Research (${marketResearch.dateRangeLabel}, ${marketResearch.priceBehavior.barCount} bars): ${marketResearch.trendAnalysis.methodology} Observed relationships describe historical bar structure only, not causation.`,
        ],
        explanation: `The selected sample shows ${marketResearch.trendAnalysis.classification} over ${marketResearch.priceBehavior.barCount} bars. These descriptive metrics summarize past OHLCV movement and do not imply continuation.`,
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['analyzeHistoricalMarketResearch (Phase 58.2)'],
        limitations: [],
        missingEvidence:
          marketResearch.priceBehavior.barCount < 20
            ? ['Short observation window (< 20 bars) limits multi-week trend classification.']
            : [],
        links: [
          {
            label: 'View Historical Market Research',
            targetPage: 'research_insights',
            targetSubSection: 'historical',
          },
        ],
      };

    case 'TECHNICAL_INDICATORS': {
      const last = indicatorResearch.series[indicatorResearch.series.length - 1];
      const missingInd: string[] = [];
      if (last?.sma50 === null) missingInd.push('SMA(50) requires at least 50 valid bars (warmup incomplete).');
      if (last?.ema50 === null) missingInd.push('EMA(50) requires at least 50 valid bars (warmup incomplete).');
      if (last?.bbBandwidthPct === null) missingInd.push('Bollinger Bandwidth(20,2) unavailable on < 20 valid bars.');
      return {
        directSummary: `Latest indicator readings on ${indicatorResearch.validInputBars} valid bars (${indicatorResearch.dateRangeLabel}): ${indicatorResearch.indicators.RSI.latestSummary}; ${indicatorResearch.indicators.BOLLINGER.latestSummary}.`,
        measured: [
          `Valid Bars: ${indicatorResearch.validInputBars} (${indicatorResearch.dateRangeLabel}, Skipped Invalid: ${indicatorResearch.skippedInvalidBars})`,
          `Latest Close: ${last ? last.close.toFixed(2) : 'N/A'} | BB Bandwidth: ${fmt(last?.bbBandwidthPct ?? null, '%')}`,
        ],
        calculations: [
          indicatorResearch.indicators.SMA.latestSummary,
          indicatorResearch.indicators.EMA.latestSummary,
          indicatorResearch.indicators.RSI.latestSummary,
          indicatorResearch.indicators.MACD.latestSummary,
          indicatorResearch.indicators.BOLLINGER.latestSummary,
          indicatorResearch.indicators.ATR.latestSummary,
        ],
        methodology: [
          `Indicators (${indicatorResearch.validInputBars} bars): SMA/EMA track moving averages (20/50), RSI(14) measures up/down close momentum, MACD(12,26,9) tracks EMA differences, Bollinger(20,2) measures 2-sigma bands, and ATR(14) measures true range. Indicator alignments reflect correlation, not causal triggers.`,
        ],
        explanation: `${indicatorResearch.indicators.EMA.educationalInterpretation} ${indicatorResearch.indicators.RSI.educationalInterpretation}`,
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['analyzeTechnicalIndicatorResearch (Phase 58.3)'],
        limitations: [indicatorResearch.indicators.EMA.limitations],
        missingEvidence: missingInd,
        links: [
          {
            label: 'Open Technical Indicator Research',
            targetPage: 'research_insights',
            targetSubSection: 'indicators',
          },
        ],
      };
    }

    case 'VOLATILITY':
    case 'DRAWDOWN': {
      const missingVol: string[] = [];
      if (volatilityResearch.latestRolling60Pct === null) {
        missingVol.push('Rolling 60-bar annualized volatility requires at least 61 bars.');
      }
      if (volatilityResearch.closeToCloseAnnualizedPct === null) {
        missingVol.push('Close-to-close volatility is unavailable due to insufficient valid bars.');
      }
      return {
        directSummary: `Volatility regime is ${volatilityResearch.regime} (C2C: ${fmt(volatilityResearch.closeToCloseAnnualizedPct, '%')}, Parkinson: ${fmt(volatilityResearch.parkinsonAnnualizedPct, '%')}) with max historical drawdown of ${volatilityResearch.maxDrawdownPct.toFixed(2)}% over ${volatilityResearch.dateRangeLabel}.`,
        measured: [
          `Max Historical Drawdown: ${volatilityResearch.maxDrawdownPct.toFixed(2)}% (Peak: ${volatilityResearch.maxDrawdownPeakTimestamp?.slice(0, 10) || 'N/A'} -> Trough: ${volatilityResearch.maxDrawdownTroughTimestamp?.slice(0, 10) || 'N/A'})`,
          `Drawdown Episodes (<= -0.5%): ${volatilityResearch.drawdownEpisodes.length} over ${volatilityResearch.dateRangeLabel}`,
          `Largest Gain: ${volatilityResearch.largestGain ? `+${volatilityResearch.largestGain.pct.toFixed(2)}%` : 'N/A'} | Drop: ${volatilityResearch.largestDrop ? `${volatilityResearch.largestDrop.pct.toFixed(2)}%` : 'N/A'}`,
        ],
        calculations: [
          `Close-to-Close Annualized Vol: ${fmt(volatilityResearch.closeToCloseAnnualizedPct, '%')} | Parkinson Range Vol: ${fmt(volatilityResearch.parkinsonAnnualizedPct, '%')}`,
          `Rolling 20 / 30 / 60 Vol: ${fmt(volatilityResearch.latestRolling20Pct, '%')} / ${fmt(volatilityResearch.latestRolling30Pct, '%')} / ${fmt(volatilityResearch.latestRolling60Pct, '%')}`,
          `Dataset-Relative Regime: ${volatilityResearch.regime} (${fmt(volatilityResearch.volatilityPercentile, '%', 1)} percentile)`,
        ],
        methodology: [
          `Volatility & Drawdown (${volatilityResearch.dateRangeLabel}, ${context.bundle.bars.length} bars): Close-to-close uses log-return standard deviation; Parkinson uses intrabar High/Low range; drawdown measures peak-to-trough decline. Co-movement between volatility and drawdowns is observational, not causal.`,
        ],
        explanation: `${volatilityResearch.regimeThresholdNote} ${volatilityResearch.rangeExpansionNote}`,
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['analyzeVolatilityResearch (Phase 58.4)'],
        limitations: [...volatilityResearch.limitations],
        missingEvidence: missingVol,
        links: [
          {
            label: 'Open Volatility & Risk Analysis',
            targetPage: 'research_insights',
            targetSubSection: 'volatility',
          },
        ],
      };
    }

    case 'PATTERNS': {
      const insufficientCount = patterns.filter((p) => p.evidenceSufficiency !== 'SUFFICIENT').length;
      return {
        directSummary: `Detected ${patterns.length} historical pattern structures (${patterns.length - insufficientCount} SUFFICIENT, ${insufficientCount} partial/insufficient) over ${marketResearch.dateRangeLabel}.`,
        measured:
          patterns.length > 0
            ? patterns
                .slice(0, 5)
                .map((p) => `[${p.category}] ${p.title} (${p.supportingRecordCount} records, ${p.startDate.slice(0, 10)} → ${p.endDate.slice(0, 10)}, ${p.evidenceSufficiency})`)
            : ['Zero historical patterns met deterministic detection thresholds.'],
        calculations: [
          `Total Pattern Categories Detected: ${patterns.length}`,
          `Sufficient Patterns: ${patterns.length - insufficientCount}/${patterns.length}`,
        ],
        methodology: [
          `Pattern Discovery (${marketResearch.dateRangeLabel}, ${context.bundle.bars.length} bars): Deterministic rule thresholds scan trend persistence, volatility expansion/compression, drawdowns, and indicator bounds. Historical co-occurrence does not imply causal predictability.`,
        ],
        explanation:
          'Discovered patterns summarize historical bar alignments, volatility regimes, and indicator ranges; they do not predict future recurrence.',
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['discoverHistoricalPatterns (Phase 59.3)'],
        limitations: [],
        missingEvidence:
          insufficientCount > 0
            ? [`${insufficientCount} detected pattern(s) are marked PARTIAL or INSUFFICIENT_EVIDENCE due to sample size or threshold constraints.`]
            : [],
        links: [
          {
            label: 'Open Historical Pattern Discovery',
            targetPage: 'research_intelligence',
            targetSubSection: 'patterns',
          },
        ],
      };
    }

    case 'COMPARISON':
      return {
        directSummary: `${comparisonReport.datasetARef} vs ${comparisonReport.datasetBRef} is classified as ${comparisonReport.compatibilityStatus} (${comparisonReport.compatibilityWarnings.length} compatibility warning(s)).`,
        measured: comparisonReport.measuredDifferences,
        calculations: [
          `Compatibility Status: ${comparisonReport.compatibilityStatus} (${comparisonReport.compatibilityWarnings.length} warning(s))`,
          ...comparisonReport.compatibilityWarnings,
          ...comparisonReport.similarities,
        ],
        methodology: [
          'Cross-Dataset Comparison: Evaluates provenance, timeframe compatibility, date overlap, record counts, and normalized percentage metrics before comparing indicators or volatility. Differences reflect sample composition rather than causal drivers.',
        ],
        explanation: comparisonReport.educationalInterpretation.join(' '),
        datasetRefs: [
          `${comparisonReport.datasetARef} (${comparisonReport.provenanceA})`,
          `${comparisonReport.datasetBRef} (${comparisonReport.provenanceB})`,
        ],
        calcRefs: ['compareResearchDatasets (Phase 59.2)'],
        limitations: [...comparisonReport.limitationsAndUncertainty],
        missingEvidence:
          comparisonReport.compatibilityStatus !== 'COMPATIBLE'
            ? [`Cross-dataset compatibility is ${comparisonReport.compatibilityStatus}; direct bar-by-bar alignment is constrained.`]
            : [],
        links: [
          {
            label: 'Open Cross-Dataset Comparison',
            targetPage: 'research_intelligence',
            targetSubSection: 'comparison',
          },
        ],
      };

    case 'DATA_QUALITY':
      return {
        directSummary: `Phase 57 Data Quality Score is ${qualityReport.score}/100 (Grade ${qualityReport.grade}) across ${qualityReport.validation.validRows}/${qualityReport.validation.totalRows} valid rows (${marketResearch.dateRangeLabel}) with ${qualityReport.anomalies.length} flagged anomaly(ies).`,
        measured: [
          `Valid / Total Rows: ${qualityReport.validation.validRows} / ${qualityReport.validation.totalRows} (${marketResearch.dateRangeLabel})`,
          `Duplicates: ${qualityReport.validation.duplicateCount} | Invalid: ${qualityReport.validation.invalidRowCount} | Missing Intervals: ${qualityReport.validation.missingIntervalCount}`,
        ],
        calculations: [
          `Phase 57 Quality Score: ${qualityReport.score}/100 (${qualityReport.grade})`,
          `Anomalies: ${qualityReport.anomalies.length} (CRIT: ${qualityReport.severityDistribution.CRITICAL}, HIGH: ${qualityReport.severityDistribution.HIGH}, MED: ${qualityReport.severityDistribution.MEDIUM}, LOW: ${qualityReport.severityDistribution.LOW})`,
        ],
        methodology: [
          `Data Quality (${qualityReport.validation.totalRows} rows): Scores completeness, timestamp monotonicity, OHLC consistency, duplicate count, and statistical outliers. Quality score measures dataset hygiene only.`,
        ],
        explanation:
          qualityReport.score >= 85
            ? 'This dataset meets Phase 57 educational quality thresholds for downstream indicator and volatility analysis.'
            : 'Flagged anomalies or validation deductions should be reviewed before relying on derived research metrics.',
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['analyzeDatasetQuality (Phase 57)'],
        limitations: [],
        missingEvidence:
          qualityReport.validation.missingIntervalCount > 0 || qualityReport.validation.invalidRowCount > 0
            ? [`${qualityReport.validation.missingIntervalCount} missing interval(s) and ${qualityReport.validation.invalidRowCount} invalid row(s) detected.`]
            : [],
        links: [
          {
            label: 'Open Data Quality Dashboard',
            targetPage: 'historical_backtest',
          },
        ],
      };

    case 'RESEARCH_REPORTS':
      return {
        directSummary: `Research History currently holds ${savedReports.length} saved report(s); unified reports synthesize Phase 57–58 services into 11 sections.`,
        measured: [
          `Saved Research Reports in History: ${savedReports.length}`,
          ...(savedReports.length > 0
            ? savedReports.slice(0, 3).map((r) => `${r.title} (v${r.reportVersion || 1}, ${r.datasetName})`)
            : ['No saved reports archived yet in Research History.']),
        ],
        calculations: [
          'Unified reports combine Phase 58.2 Market, 58.3 Indicators, 58.4 Volatility, and Phase 57 Data Quality across 11 customizable sections.',
        ],
        methodology: [
          'Research Report Intelligence: Aggregates pre-computed Phase 57–58 outputs with explicit provenance and separation between measured facts and educational commentary.',
        ],
        explanation:
          'You can generate, customize, print, and export Markdown/CSV reports in the AI Research Reports tab.',
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['generateResearchReport (Phase 58.5)'],
        limitations: [],
        missingEvidence:
          savedReports.length === 0 ? ['No persisted reports found in Research History yet.'] : [],
        links: [
          {
            label: 'Open AI Research Reports',
            targetPage: 'research_insights',
            targetSubSection: 'reports',
          },
        ],
      };

    case 'KNOWLEDGE_GRAPH':
      return {
        directSummary: `The Research Knowledge Graph contains ${knowledgeGraph.nodes.length} nodes and ${knowledgeGraph.edges.length} evidence-backed relationships.`,
        measured: [
          `Knowledge Graph Nodes: ${knowledgeGraph.nodes.length}`,
          `Evidence-Backed Relationships: ${knowledgeGraph.edges.length}`,
        ],
        calculations: [
          `Rebuilt At: ${knowledgeGraph.rebuiltAtIso}`,
          'Connects Datasets, Data Quality, Indicators, Volatility, Patterns, Insights, Comparisons, and Reports.',
        ],
        methodology: [
          'Knowledge Graph Engine: Builds deterministic typed edges from verified dataset/calculation references. Edges express analytical provenance, never causal proof.',
        ],
        explanation:
          'The Research Knowledge Graph links every derived pattern, insight, and report back to its source dataset and calculation evidence without implying causation.',
        datasetRefs: [`${datasetRef} (${provenance})`],
        calcRefs: ['buildResearchKnowledgeGraph (Phase 59.5)'],
        limitations: [],
        missingEvidence:
          knowledgeGraph.edges.length === 0 ? ['No graph edges available for the active context.'] : [],
        links: [
          {
            label: 'Open Research Knowledge Graph',
            targetPage: 'research_intelligence',
            targetSubSection: 'graph',
          },
        ],
      };

    case 'NEWS_EVENTS':
    default: {
      const confirmedCount = newsSnapshot.events.filter(
        (e) => e.verificationStatus === 'CONFIRMED_BY_MULTIPLE_SOURCES'
      ).length;
      const conflictingCount = newsSnapshot.events.filter(
        (e) => e.verificationStatus === 'CONFLICTING_REPORTS'
      ).length;
      const unverifiedCount = newsSnapshot.events.filter(
        (e) => e.verificationStatus === 'UNVERIFIED_CLAIM'
      ).length;

      return {
        directSummary: `News Intelligence tracks ${newsSnapshot.events.length} grouped events (${confirmedCount} multi-source confirmed, ${conflictingCount} conflicting, ${unverifiedCount} unverified public claims) from ${newsSnapshot.sourceStatus.origin} (last updated ${newsSnapshot.sourceStatus.lastUpdatedIso}).`,
        measured: [
          `News Articles: ${newsSnapshot.articles.length} (${newsSnapshot.duplicateArticlesDetected} duplicates flagged) | Public Social Posts: ${newsSnapshot.socialPosts.length} (${newsSnapshot.duplicatePostsDetected} duplicates flagged)`,
          ...newsSnapshot.events.slice(0, 4).map(
            (e) =>
              `[${e.verificationStatus}] ${e.title} (${e.distinctVerifiedSourceCount} verified sources, latest ${e.timeline[e.timeline.length - 1]?.timestampIso || 'N/A'})`
          ),
        ],
        calculations: [
          `Verification Breakdown: ${confirmedCount} CONFIRMED_BY_MULTIPLE_SOURCES, ${conflictingCount} CONFLICTING_REPORTS, ${unverifiedCount} UNVERIFIED_CLAIM`,
          `News Source Status: ${newsSnapshot.sourceStatus.isLiveConnected ? 'LIVE_CONNECTED' : 'OFFLINE_ILLUSTRATIVE_SAMPLE'} (${newsSnapshot.sourceStatus.origin})`,
        ],
        methodology: [
          'News & Event Intelligence (Phase 60.4): Groups articles and public social posts by eventId, flags duplicates, and enforces >= 2 distinct verified news sources before marking CONFIRMED_BY_MULTIPLE_SOURCES. News observations are strictly separated from historical OHLCV dataset calculations.',
        ],
        explanation:
          'Collected news and public social commentary provide qualitative macro/policy context and are kept separate from historical price/indicator calculations; unverified social posts are never promoted to confirmed news.',
        datasetRefs: [
          `${newsSnapshot.sourceStatus.label} (${newsSnapshot.sourceStatus.origin})`,
          `${datasetRef} (${provenance})`,
        ],
        calcRefs: ['buildNewsIntelligenceSnapshot (Phase 60.4)', 'groupReportsIntoEvents (Phase 60.4)'],
        limitations: [newsSnapshot.sourceStatus.availabilityNote],
        missingEvidence: !newsSnapshot.sourceStatus.isLiveConnected
          ? [
              'Live external news API is not connected; responses use ILLUSTRATIVE_SAMPLE_DATA only.',
            ]
          : [],
        links: [
          {
            label: 'Open News & Global Events Intelligence',
            targetPage: 'news_intelligence',
          },
        ],
      };
    }
  }
}

function summarizeEvidenceSufficiency(
  rankedEvidence: RankedEvidenceItem[],
  missingEvidence: string[]
): EvidenceSufficiencySummary {
  if (rankedEvidence.length === 0) {
    return {
      overallLevel: 'INSUFFICIENT',
      rationale:
        'Evidence sufficiency (not a prediction or trading confidence score): No supporting analytical evidence items are available for this query.',
    };
  }
  const primary = rankedEvidence.filter((e) => e.evidenceTier === 'PRIMARY');
  const hasInsufficientPrimary = primary.some((e) => e.evidenceSufficiency === 'INSUFFICIENT');
  const hasPartialOrMissing =
    missingEvidence.length > 0 || rankedEvidence.some((e) => e.evidenceSufficiency !== 'SUFFICIENT');

  if (hasInsufficientPrimary) {
    return {
      overallLevel: 'INSUFFICIENT',
      rationale:
        'Evidence sufficiency (not a prediction or trading confidence score): One or more primary evidence sources lack sufficient valid historical bars.',
    };
  }
  if (hasPartialOrMissing) {
    return {
      overallLevel: 'PARTIAL',
      rationale:
        'Evidence sufficiency (not a prediction or trading confidence score): Primary evidence is available, with disclosed warmup gaps, compatibility warnings, or partial pattern support.',
    };
  }
  return {
    overallLevel: 'SUFFICIENT',
    rationale:
      'Evidence sufficiency (not a prediction or trading confidence score): All primary and supporting historical sources meet deterministic sample-size and quality thresholds.',
  };
}

export class DeterministicResearchAssistantAdapter implements ResearchAssistantAdapter {
  id = 'deterministic-local-research-engine';
  label = 'Deterministic Local Research Engine (READ_ONLY_EDUCATIONAL)';
  providerMode = 'DETERMINISTIC_LOCAL_ENGINE' as const;

  generateResponse(
    question: string,
    context: ResearchAssistantContext,
    conversation?: ResearchConversation
  ): AssistantStructuredResponse {
    const classification = classifyResearchQuestionWithContext(question, conversation?.memory);
    const { datasetRef, provenance, qualityReport } = context;

    const baseLimitations = [
      `Strict READ_ONLY_EDUCATIONAL mode (${provenance}): no live feeds, broker connections, or trading signals.`,
      'Responses are generated deterministically from local Phase 57–59 services; no external AI model is connected.',
    ];

    if (!qualityReport.validation.isValid || context.bundle.bars.length === 0) {
      const ranked = retrieveRankedEvidence(classification, context, conversation?.memory, 3);
      const missing = [
        'Zero valid OHLCV bars available for indicators, volatility, or pattern discovery.',
      ];
      return {
        topic: 'DATA_QUALITY',
        topicsMatched: ['DATA_QUALITY'],
        answerStructureType: 'LIMITATION_DISCLOSURE',
        isSupported: false,
        isFollowUp: classification.isFollowUp,
        providerMode: this.providerMode,
        directAnswer:
          'Unable to compute quantitative research findings because the active dataset failed validation or has zero valid bars.',
        measuredObservations: [
          `Valid / Total Rows: ${qualityReport.validation.validRows} / ${qualityReport.validation.totalRows}`,
          `Phase 57 Quality Score: ${qualityReport.score}/100 (${qualityReport.grade})`,
        ],
        calculationFindings: [
          'Dataset failed validation or contains 0 valid bars; downstream calculations are withheld.',
        ],
        methodologyNotes: [
          'Validation Gate (Phase 57): Downstream indicator, volatility, and pattern calculations are withheld when valid bar count is 0.',
        ],
        generatedExplanation:
          '[Generated Educational Commentary — Not a Verified Market Fact] Cannot answer quantitative research questions until a valid historical or illustrative OHLCV dataset is loaded.',
        conflictingEvidence: [],
        missingOrInsufficientEvidence: missing,
        evidenceSufficiencySummary: {
          overallLevel: 'INSUFFICIENT',
          rationale:
            'Evidence sufficiency (not a prediction or trading confidence score): Active dataset has 0 valid bars.',
        },
        rankedEvidence: ranked,
        followUpSuggestions: [
          'What is the Phase 57 data quality score and anomaly status?',
        ],
        datasetReferences: [`${datasetRef} (${provenance})`],
        calculationReferences: ['analyzeDatasetQuality (Phase 57)'],
        limitationsAndUncertainty: [
          'Zero valid bars available for indicator, volatility, or pattern calculations.',
          'READ_ONLY_EDUCATIONAL mode.',
        ],
        evidenceLinks: [
          {
            label: 'Open Historical & Data Quality',
            targetPage: 'research_insights',
            targetSubSection: 'historical',
          },
        ],
      };
    }

    if (classification.primaryTopic === 'UNSUPPORTED') {
      return {
        topic: 'UNSUPPORTED',
        topicsMatched: ['UNSUPPORTED'],
        answerStructureType: 'LIMITATION_DISCLOSURE',
        isSupported: false,
        isFollowUp: false,
        providerMode: this.providerMode,
        directAnswer:
          'Request declined: live market quotes, future price forecasts, buy/sell recommendations, and order execution are disabled under READ_ONLY_EDUCATIONAL mode.',
        measuredObservations: [
          `Active Context: ${datasetRef} (${provenance}, ${context.bundle.bars.length} bars)`,
        ],
        calculationFindings: [
          'This question falls outside supported historical research topics or requests live prices, forecasts, buy/sell signals, or execution.',
        ],
        methodologyNotes: [
          'Scope Filter: Only deterministic historical research topics on local/uploaded OHLCV datasets are permitted.',
        ],
        generatedExplanation:
          '[Generated Educational Commentary — Not a Verified Market Fact] I am a READ_ONLY_EDUCATIONAL Research Assistant operating on local historical and illustrative datasets. I cannot predict future prices, provide buy/sell recommendations, access live market feeds, or execute trades. Try asking about historical price behavior, technical indicators, volatility, drawdowns, patterns, dataset comparisons, data quality, reports, or the knowledge graph.',
        conflictingEvidence: [],
        missingOrInsufficientEvidence: [
          'Live market data, forward predictions, and execution APIs are intentionally unavailable.',
        ],
        evidenceSufficiencySummary: {
          overallLevel: 'INSUFFICIENT',
          rationale:
            'Evidence sufficiency (not a prediction or trading confidence score): Query falls outside supported historical research scope.',
        },
        rankedEvidence: [],
        followUpSuggestions: generateFollowUpSuggestions(['UNSUPPORTED'], context, false),
        datasetReferences: [`${datasetRef} (${provenance})`],
        calculationReferences: ['classifyResearchQuestionWithContext (Phase 60.3)'],
        limitationsAndUncertainty: [
          'Unsupported query scope under strict READ_ONLY_EDUCATIONAL constraints.',
          ...baseLimitations,
        ],
        evidenceLinks: [
          {
            label: 'Explore Research Overview',
            targetPage: 'research_insights',
            targetSubSection: 'overview',
          },
        ],
      };
    }

    if (classification.isAmbiguous) {
      return {
        topic: classification.primaryTopic,
        topicsMatched: classification.matchedTopics,
        answerStructureType: 'AMBIGUITY_CLARIFICATION',
        isSupported: true,
        isFollowUp: false,
        clarificationPrompt: classification.ambiguityReason,
        providerMode: this.providerMode,
        directAnswer: `Clarification needed before running a focused analysis on ${datasetRef}. Active dataset was kept unchanged (${context.datasetId}).`,
        measuredObservations: [
          `Active Dataset (Unchanged): ${datasetRef} (${provenance}, ${context.bundle.bars.length} bars)`,
        ],
        calculationFindings: [
          `Available modules for this dataset: Historical Price (${context.marketResearch.trendAnalysis.classification}), Data Quality (${qualityReport.score}/100), Volatility (${volatilityStatusLabel(context)}).`,
        ],
        methodologyNotes: [
          'Ambiguity Guard: When a dataset switch or target metric is ambiguous, the assistant preserves the current dataset rather than guessing silently.',
        ],
        generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] ${classification.ambiguityReason || 'Please specify the research topic or dataset you want to inspect.'}`,
        conflictingEvidence: [],
        missingOrInsufficientEvidence: [],
        evidenceSufficiencySummary: {
          overallLevel: 'PARTIAL',
          rationale:
            'Evidence sufficiency (not a prediction or trading confidence score): Clarification requested because target metric or dataset was underspecified.',
        },
        rankedEvidence: retrieveRankedEvidence(classification, context, conversation?.memory, 3),
        followUpSuggestions: generateFollowUpSuggestions(['PRICE_BEHAVIOR'], context, true),
        datasetReferences: [`${datasetRef} (${provenance})`],
        calculationReferences: ['classifyResearchQuestionWithContext (Phase 60.3)'],
        limitationsAndUncertainty: baseLimitations,
        evidenceLinks: [
          {
            label: 'Open Research Overview',
            targetPage: 'research_insights',
            targetSubSection: 'overview',
          },
        ],
      };
    }

    const slices = classification.matchedTopics.map((t) => buildTopicSlice(t, context));
    const rankedEvidence = retrieveRankedEvidence(
      classification,
      context,
      conversation?.memory,
      6
    );
    const conflictingEvidence = detectConflictingEvidence(context);

    // Deduplicate observations and ensure calculationFindings do not repeat measuredObservations
    const measuredObservations = Array.from(new Set(slices.flatMap((s) => s.measured))).slice(0, 8);
    const measuredSet = new Set(measuredObservations.map((m) => m.trim().toLowerCase()));
    const calculationFindings = Array.from(new Set(slices.flatMap((s) => s.calculations)))
      .filter((c) => !measuredSet.has(c.trim().toLowerCase()))
      .slice(0, 8);

    const methodologyNotes = Array.from(new Set(slices.flatMap((s) => s.methodology))).slice(0, 4);
    const datasetReferences = Array.from(new Set(slices.flatMap((s) => s.datasetRefs)));
    const calculationReferences = Array.from(new Set(slices.flatMap((s) => s.calcRefs)));
    const missingOrInsufficientEvidence = Array.from(
      new Set(slices.flatMap((s) => s.missingEvidence))
    );
    const limitationsAndUncertainty = Array.from(
      new Set([...baseLimitations, ...slices.flatMap((s) => s.limitations)])
    );

    const seenLinks = new Set<string>();
    const evidenceLinks: AssistantEvidenceLink[] = [];
    for (const lnk of slices.flatMap((s) => s.links)) {
      if (!seenLinks.has(lnk.label)) {
        seenLinks.add(lnk.label);
        evidenceLinks.push(lnk);
      }
    }

    const answerStructureType: AnswerStructureType =
      slices.length > 1 ? 'MULTI_SOURCE_COMPARISON' : 'SINGLE_TOPIC_SUMMARY';

    const directAnswer =
      slices.length > 1
        ? `Multi-source synthesis (${classification.matchedTopics.join(' + ')}): ${slices
            .map((s) => s.directSummary)
            .join(' ')}`
        : slices[0].directSummary;

    const resolvedContextSummary = classification.isFollowUp
      ? `Follow-up resolved using conversation context: dataset=${context.datasetId}${
          conversation?.memory?.lastTopic ? `, priorTopic=${conversation.memory.lastTopic}` : ''
        }${
          classification.detectedIndicators.length > 0
            ? `, indicators=${classification.detectedIndicators.join(',')}`
            : ''
        }`
      : undefined;

    return {
      topic: classification.primaryTopic,
      topicsMatched: classification.matchedTopics,
      answerStructureType,
      isSupported: true,
      isFollowUp: classification.isFollowUp,
      resolvedContextSummary,
      providerMode: this.providerMode,
      directAnswer,
      measuredObservations,
      calculationFindings,
      methodologyNotes,
      generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] ${slices
        .map((s) => s.explanation)
        .join(' ')}`,
      conflictingEvidence,
      missingOrInsufficientEvidence,
      evidenceSufficiencySummary: summarizeEvidenceSufficiency(
        rankedEvidence,
        missingOrInsufficientEvidence
      ),
      rankedEvidence,
      followUpSuggestions: generateFollowUpSuggestions(
        classification.matchedTopics,
        context,
        true
      ),
      datasetReferences,
      calculationReferences,
      limitationsAndUncertainty,
      evidenceLinks,
    };
  }
}

function volatilityStatusLabel(context: ResearchAssistantContext): string {
  return `${context.volatilityResearch.regime}, MaxDD ${context.volatilityResearch.maxDrawdownPct.toFixed(2)}%`;
}

export const defaultResearchAssistantAdapter = new DeterministicResearchAssistantAdapter();

export function askResearchAssistant(
  question: string,
  context: ResearchAssistantContext,
  adapter: ResearchAssistantAdapter = defaultResearchAssistantAdapter,
  conversation?: ResearchConversation
): AssistantStructuredResponse {
  return adapter.generateResponse(question, context, conversation);
}

export function computeUpdatedConversationMemory(
  prevMemory: ConversationMemoryContext | undefined,
  context: ResearchAssistantContext,
  response: AssistantStructuredResponse,
  question: string
): ConversationMemoryContext {
  const classification = classifyResearchQuestionWithContext(question, prevMemory);
  const recent = prevMemory?.recentTopics ? [...prevMemory.recentTopics] : [];
  if (response.isSupported && !recent.includes(response.topic)) {
    recent.unshift(response.topic);
  }
  const mergedIndicators = Array.from(
    new Set([...(prevMemory?.referencedIndicators || []), ...classification.detectedIndicators])
  ).slice(0, 6);

  return {
    activeDatasetId: context.datasetId,
    lastTopic: response.isSupported ? response.topic : prevMemory?.lastTopic || null,
    recentTopics: recent.slice(0, 5),
    referencedIndicators: mergedIndicators,
    referencedPatterns: context.patterns.slice(0, 3).map((p) => p.title),
    referencedInsights: context.insights.slice(0, 3).map((i) => i.title),
    lastQuestionSummary: question.slice(0, 80),
  };
}
