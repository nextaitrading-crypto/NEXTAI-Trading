import { analyzeHistoricalMarketResearch } from '../research/historicalMarketResearchService.ts';
import { buildEvidenceConsistencySummary } from '../research/evidenceConsistencyService.ts';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';
import type { ResearchDatasetBundle } from '../research/types.ts';
import { compareResearchDatasets } from './datasetComparisonService.ts';
import { discoverHistoricalPatterns } from './patternDiscoveryService.ts';
import type { EvidenceSufficiency, ExplainableResearchInsight } from './types.ts';

export function generateExplainableInsights(
  bundle: ResearchDatasetBundle,
  compareBundle?: ResearchDatasetBundle,
  createdAtIso = new Date().toISOString()
): ExplainableResearchInsight[] {
  const { qualityReport, bars } = bundle;
  const datasetRef = `${qualityReport.provenance.datasetName} (${qualityReport.provenance.version})`;
  const provenance = qualityReport.provenance.origin;

  if (!qualityReport.validation.isValid || bars.length === 0) {
    const invalidConsistency = buildEvidenceConsistencySummary({
      barCount: bars.length,
      qualityReport,
    });
    return [
      {
        id: `ins-dq-invalid-${Date.now()}`,
        category: 'DATA_QUALITY_WARNINGS',
        title: 'Insufficient Valid Data for Research Insights',
        datasetRef,
        provenance,
        calculationRef: 'analyzeDatasetQuality',
        methodology: 'Phase 57 OHLCV schema, timestamp, and bounds validation.',
        evidenceSufficiency: 'INSUFFICIENT',
        consistencySummary: invalidConsistency,
        uncertaintyExplanation:
          'High uncertainty: zero valid bars passed schema and OHLC integrity checks.',
        measuredObservations: [
          `Valid rows: ${qualityReport.validation.validRows}/${qualityReport.validation.totalRows}`,
          `Phase 57 Quality Score: ${qualityReport.score}/100 (${qualityReport.grade})`,
        ],
        calculationFindings: [
          'Quantitative insight generation paused due to validation failure or empty dataset.',
        ],
        observedRelationships: [],
        generatedExplanation:
          '[Generated Educational Commentary — Not a Verified Market Fact] Restoring OHLCV schema validity and chronological integrity is required before indicator, pattern, or volatility insights can be computed.',
        evidenceReferences: [`Dataset: ${datasetRef}`, 'Method: analyzeDatasetQuality'],
        limitationsAndUncertainty: [
          'No measured observations available for downstream indicators.',
          'READ_ONLY_EDUCATIONAL mode: no trading signals or predictions.',
        ],
        createdAtIso,
      },
    ];
  }

  const mkt = analyzeHistoricalMarketResearch(bars, qualityReport.provenance.datasetName, provenance);
  const ind = analyzeTechnicalIndicatorResearch(bars, qualityReport.provenance.datasetName, provenance);
  const vol = analyzeVolatilityResearch(bars, qualityReport.provenance.datasetName, provenance);
  const patterns = discoverHistoricalPatterns(bundle);
  const lastInd = ind.series.length > 0 ? ind.series[ind.series.length - 1] : null;
  const consistencySummary = buildEvidenceConsistencySummary({
    barCount: bars.length,
    qualityReport,
    marketResearch: mkt,
    indicatorResearch: ind,
    volatilityResearch: vol,
  });

  const sufficiency: EvidenceSufficiency =
    bars.length >= 61 ? 'SUFFICIENT' : bars.length >= 21 ? 'PARTIAL' : 'INSUFFICIENT';
  const uncertaintyBase =
    bars.length >= 61
      ? 'Low sample-size uncertainty within this window; all 60-bar rolling and 50-bar EMA metrics are populated.'
      : `Elevated uncertainty: ${bars.length} bars limits long-horizon metrics (EMA-50 requires >= 50, Rolling 60-Bar Vol requires >= 61).`;

  // Observed relationships (strictly non-causal co-occurrences)
  const volIndRelationships: string[] = [];
  if (
    (vol.regime === 'HIGH' || vol.regime === 'EXTREME') &&
    lastInd?.bbBandwidthPct !== null &&
    lastInd !== null
  ) {
    volIndRelationships.push(
      `Observed relationship (non-causal): Dataset-relative ${vol.regime} volatility regime co-occurs with Bollinger(20,2) Bandwidth of ${lastInd.bbBandwidthPct.toFixed(2)}%.`
    );
  }
  if (vol.drawdownEpisodes.length > 0 && lastInd?.ema20 !== null && lastInd?.ema50 !== null && lastInd !== null) {
    volIndRelationships.push(
      `Observed relationship (non-causal): ${vol.drawdownEpisodes.length} historical drawdown episode(s) co-occur alongside EMA-20 (${lastInd.ema20.toFixed(2)}) vs EMA-50 (${lastInd.ema50.toFixed(2)}) alignment.`
    );
  }

  const insights: ExplainableResearchInsight[] = [
    // 1. Historical Price Behavior
    {
      id: `ins-price-${Date.now()}-1`,
      category: 'HISTORICAL_PRICE_BEHAVIOR',
      title: `Historical Price Range & Return (${mkt.trendAnalysis.classification})`,
      datasetRef,
      provenance,
      calculationRef: 'analyzeHistoricalMarketResearch',
      methodology: mkt.trendAnalysis.methodology,
      evidenceSufficiency: bars.length >= 20 ? 'SUFFICIENT' : 'INSUFFICIENT',
      consistencySummary,
      uncertaintyExplanation: uncertaintyBase,
      measuredObservations: [
        `Period Return: ${mkt.priceBehavior.totalChangePct >= 0 ? '+' : ''}${mkt.priceBehavior.totalChangePct.toFixed(2)}% across ${bars.length} bars`,
        `Period High: ${mkt.priceBehavior.periodHigh.toFixed(2)} | Low: ${mkt.priceBehavior.periodLow.toFixed(2)} | Span: ${mkt.priceBehavior.priceRangePct.toFixed(2)}%`,
      ],
      calculationFindings: [
        `Trend Classification: ${mkt.trendAnalysis.classification}`,
        `Up / Down / Flat Bars: ${mkt.priceBehavior.upBars} / ${mkt.priceBehavior.downBars} / ${mkt.priceBehavior.flatBars}`,
      ],
      observedRelationships: [
        `Observed relationship (non-causal): ${mkt.priceBehavior.upBars} advancing vs ${mkt.priceBehavior.downBars} declining bars coincide with ${mkt.trendAnalysis.classification}.`,
      ],
      generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] The selected sample recorded a ${mkt.priceBehavior.priceRangePct.toFixed(2)}% high-low span under ${mkt.trendAnalysis.classification}; this summarizes historical movement only.`,
      evidenceReferences: [
        `Dataset: ${datasetRef} (${mkt.dateRangeLabel})`,
        'Calculation: analyzeHistoricalMarketResearch',
      ],
      limitationsAndUncertainty: [
        'Backward-looking sample statistics; excludes live execution and slippage.',
      ],
      createdAtIso,
    },

    // 2. Technical Indicator Behavior
    {
      id: `ins-ind-${Date.now()}-2`,
      category: 'TECHNICAL_INDICATOR_BEHAVIOR',
      title: `Technical Indicator Alignment (${ind.indicators.EMA.validPoints > 0 ? 'EMA20/50 Active' : 'Short Window'})`,
      datasetRef,
      provenance,
      calculationRef: 'analyzeTechnicalIndicatorResearch',
      methodology:
        'Computes SMA(20,50), EMA(20,50), RSI(14), MACD(12,26,9), Bollinger(20,2), and ATR(14) from validated OHLCV bars.',
      evidenceSufficiency: sufficiency,
      consistencySummary,
      uncertaintyExplanation: uncertaintyBase,
      measuredObservations: [
        `Latest Close: ${bars[bars.length - 1].close.toFixed(2)} (${bars.length} valid bars)`,
        `Skipped Invalid Bars: ${ind.skippedInvalidBars}`,
      ],
      calculationFindings: [
        `EMA-20: ${lastInd?.ema20?.toFixed(2) ?? 'Unavailable'} | EMA-50: ${lastInd?.ema50?.toFixed(2) ?? 'Unavailable'} | RSI-14: ${lastInd?.rsi14?.toFixed(2) ?? 'Unavailable'}`,
        `MACD Hist: ${lastInd?.macdHistogram?.toFixed(2) ?? 'Unavailable'} | BB Width: ${lastInd?.bbBandwidthPct?.toFixed(2) ?? 'Unavailable'}% | ATR-14: ${lastInd?.atr14?.toFixed(2) ?? 'Unavailable'}`,
      ],
      observedRelationships: volIndRelationships,
      generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] ${ind.indicators.EMA.educationalInterpretation} ${ind.indicators.RSI.educationalInterpretation}`,
      evidenceReferences: [
        `Dataset: ${datasetRef} (${ind.dateRangeLabel})`,
        'Calculation: analyzeTechnicalIndicatorResearch',
      ],
      limitationsAndUncertainty: [
        'Indicators are lagging mathematical transformations of past prices and never constitute buy/sell signals.',
      ],
      createdAtIso,
    },

    // 3. Volatility and Risk
    {
      id: `ins-vol-${Date.now()}-3`,
      category: 'VOLATILITY_AND_RISK',
      title: `Volatility Dispersion & Drawdown Risk (${vol.regime})`,
      datasetRef,
      provenance,
      calculationRef: 'analyzeVolatilityResearch',
      methodology: vol.formulasAndAssumptions.join(' '),
      evidenceSufficiency: sufficiency,
      consistencySummary,
      uncertaintyExplanation: uncertaintyBase,
      measuredObservations: [
        `Max Historical Drawdown: ${vol.maxDrawdownPct.toFixed(2)}%`,
        `Largest Gain: ${vol.largestGain ? `+${vol.largestGain.pct.toFixed(2)}%` : 'N/A'} | Largest Drop: ${vol.largestDrop ? `${vol.largestDrop.pct.toFixed(2)}%` : 'N/A'}`,
      ],
      calculationFindings: [
        `Close-to-Close Vol (Ann.): ${vol.closeToCloseAnnualizedPct?.toFixed(2) ?? 'Unavailable'}% | Parkinson Vol: ${vol.parkinsonAnnualizedPct?.toFixed(2) ?? 'Unavailable'}%`,
        `Dataset-Relative Regime: ${vol.regime} (${vol.volatilityPercentile !== null ? `${vol.volatilityPercentile.toFixed(1)}th percentile` : 'Percentile unavailable'})`,
      ],
      observedRelationships: volIndRelationships,
      generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] Volatility sits in the ${vol.regime} tier relative to its own rolling history. ${vol.rangeExpansionNote}`,
      evidenceReferences: [
        `Dataset: ${datasetRef} (${vol.dateRangeLabel})`,
        'Calculation: analyzeVolatilityResearch',
      ],
      limitationsAndUncertainty: vol.limitations,
      createdAtIso,
    },

    // 4. Historical Patterns
    {
      id: `ins-pat-${Date.now()}-4`,
      category: 'HISTORICAL_PATTERNS',
      title: `Discovered Historical Patterns (${patterns.length} Categories)`,
      datasetRef,
      provenance,
      calculationRef: 'discoverHistoricalPatterns',
      methodology:
        'Deterministic threshold scan across trend, volatility, drawdown, price range, MA, RSI, Bollinger, and volume patterns.',
      evidenceSufficiency: patterns.some((p) => p.evidenceSufficiency === 'INSUFFICIENT')
        ? 'INSUFFICIENT'
        : sufficiency,
      uncertaintyExplanation:
        'Pattern counts reflect deterministic thresholds on historical bars and do not imply recurrence.',
      measuredObservations: patterns.slice(0, 3).map((p) => `${p.category}: ${p.title} (${p.supportingRecordCount} records)`),
      calculationFindings: [
        `Total Discovered Categories: ${patterns.length}`,
        `Sufficiency Breakdown: ${patterns.filter((p) => p.evidenceSufficiency === 'SUFFICIENT').length} SUFFICIENT, ${patterns.filter((p) => p.evidenceSufficiency === 'PARTIAL').length} PARTIAL`,
      ],
      observedRelationships: [
        `Observed relationship (non-causal): ${patterns.map((p) => p.category).slice(0, 4).join(' + ')} co-occur within ${mkt.dateRangeLabel}.`,
      ],
      generatedExplanation:
        '[Generated Educational Commentary — Not a Verified Market Fact] Discovered patterns summarize historical structure within the chosen window and must not be treated as forward-looking forecasts.',
      evidenceReferences: [`Dataset: ${datasetRef}`, 'Calculation: discoverHistoricalPatterns'],
      limitationsAndUncertainty: [
        'Pattern discovery is backward-looking and sensitive to date-range boundaries.',
      ],
      createdAtIso,
    },

    // 5. Data Quality Warnings
    {
      id: `ins-dq-${Date.now()}-5`,
      category: 'DATA_QUALITY_WARNINGS',
      title: `Data Integrity & Quality Assessment (${qualityReport.score}/100)`,
      datasetRef,
      provenance,
      calculationRef: 'analyzeDatasetQuality',
      methodology: 'Phase 57 OHLCV validation, completeness, and statistical anomaly detection.',
      evidenceSufficiency: 'SUFFICIENT',
      uncertaintyExplanation:
        qualityReport.score >= 85
          ? 'Low data-hygiene uncertainty; dataset passed Phase 57 validation.'
          : 'Elevated uncertainty due to Phase 57 quality deductions or flagged anomalies.',
      measuredObservations: [
        `Valid / Total Bars: ${qualityReport.validation.validRows} / ${qualityReport.validation.totalRows}`,
        `Duplicates: ${qualityReport.validation.duplicateCount} | Missing Intervals: ${qualityReport.validation.missingIntervalCount}`,
      ],
      calculationFindings: [
        `Phase 57 Quality Score: ${qualityReport.score}/100 (${qualityReport.grade})`,
        `Flagged Anomalies: ${qualityReport.anomalies.length} (CRIT: ${qualityReport.severityDistribution.CRITICAL}, HIGH: ${qualityReport.severityDistribution.HIGH})`,
      ],
      observedRelationships: [
        `Observed relationship (non-causal): Quality score ${qualityReport.score}/100 supports ${sufficiency} downstream indicator coverage.`,
      ],
      generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] ${
        qualityReport.score >= 85
          ? 'Dataset quality meets educational thresholds for indicator and volatility research.'
          : 'Review flagged anomalies before relying on derived research metrics.'
      }`,
      evidenceReferences: [`Dataset: ${datasetRef}`, 'Calculation: analyzeDatasetQuality (Phase 57)'],
      limitationsAndUncertainty: [
        provenance === 'ILLUSTRATIVE_SAMPLE_DATA'
          ? 'Source is synthetic illustrative sample data.'
          : 'Source is user-uploaded CSV; accuracy depends on external data hygiene.',
      ],
      createdAtIso,
    },
  ];

  // 6. Cross-Dataset Differences (when compareBundle is provided)
  if (compareBundle) {
    const cmp = compareResearchDatasets(bundle, compareBundle, createdAtIso);
    insights.push({
      id: `ins-cmp-${Date.now()}-6`,
      category: 'CROSS_DATASET_DIFFERENCES',
      title: `Cross-Dataset Differences (${cmp.compatibilityStatus})`,
      datasetRef: `${cmp.datasetARef} vs ${cmp.datasetBRef}`,
      provenance,
      calculationRef: 'compareResearchDatasets',
      methodology: cmp.methodology,
      evidenceSufficiency:
        cmp.compatibilityStatus === 'INSUFFICIENT_DATA'
          ? 'INSUFFICIENT'
          : cmp.compatibilityStatus === 'LIMITED'
          ? 'PARTIAL'
          : 'SUFFICIENT',
      uncertaintyExplanation:
        cmp.compatibilityWarnings.join(' ') || 'Datasets share compatible timeframes and windows.',
      measuredObservations: cmp.measuredDifferences,
      calculationFindings: [
        `Compatibility Status: ${cmp.compatibilityStatus} (${cmp.compatibilityWarnings.length} warning(s))`,
        ...cmp.similarities,
      ],
      observedRelationships: [
        `Observed relationship (non-causal): Compatibility status ${cmp.compatibilityStatus} reflects ${cmp.timeframeA} vs ${cmp.timeframeB} and quality scores (${qualityReport.score} vs ${compareBundle.qualityReport.score}).`,
      ],
      generatedExplanation: cmp.educationalInterpretation.join(' '),
      evidenceReferences: [
        `Datasets: ${cmp.datasetARef} vs ${cmp.datasetBRef}`,
        'Calculation: compareResearchDatasets',
      ],
      limitationsAndUncertainty: cmp.limitationsAndUncertainty,
      createdAtIso,
    });
  }

  return insights;
}
