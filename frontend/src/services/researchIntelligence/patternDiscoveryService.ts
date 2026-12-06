import {
  analyzeHistoricalMarketResearch,
  filterBarsByDateRange,
} from '../research/historicalMarketResearchService.ts';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';
import type { ResearchDatasetBundle } from '../research/types.ts';
import type {
  DatasetCompatibilityStatus,
  HistoricalPattern,
  PatternCategory,
  PatternSimilarityComparison,
} from './types.ts';

export function discoverHistoricalPatterns(
  bundle: ResearchDatasetBundle,
  options?: { startDate?: string; endDate?: string }
): HistoricalPattern[] {
  const { qualityReport } = bundle;
  const datasetRef = `${qualityReport.provenance.datasetName} (${qualityReport.provenance.version})`;
  const provenance = qualityReport.provenance.origin;
  const filteredBars = filterBarsByDateRange(bundle.bars, options?.startDate, options?.endDate);
  const startDate =
    filteredBars.length > 0
      ? filteredBars[0].timestamp.slice(0, 10)
      : qualityReport.provenance.dateRange;
  const endDate =
    filteredBars.length > 0
      ? filteredBars[filteredBars.length - 1].timestamp.slice(0, 10)
      : qualityReport.provenance.dateRange;
  const dateRange =
    filteredBars.length > 0 ? `${startDate} → ${endDate}` : qualityReport.provenance.dateRange;

  if (!qualityReport.validation.isValid || filteredBars.length < 21) {
    return [
      {
        id: `pat-insuff-${qualityReport.provenance.version}`,
        category: 'INSUFFICIENT_EVIDENCE',
        title: 'Insufficient Valid History for Pattern Discovery',
        datasetRef,
        provenance,
        dateRange,
        startDate,
        endDate,
        supportingRecordCount: filteredBars.length,
        thresholdsUsed: 'Minimum 21 validated OHLCV bars required.',
        supportingObservations: [
          `Valid bars in selected window: ${filteredBars.length} (minimum 21 required).`,
          `Validation status: ${qualityReport.validation.isValid ? 'VALID' : 'FAILED'}.`,
        ],
        methodology:
          'Deterministic historical pattern scanner requiring >= 21 validated OHLCV bars.',
        evidenceSufficiency: 'INSUFFICIENT',
        limitations: [
          'Pattern discovery withheld until sufficient validated bars are present.',
          'READ_ONLY_EDUCATIONAL: historical pattern observations never constitute trading signals.',
        ],
      },
    ];
  }

  const mkt = analyzeHistoricalMarketResearch(
    filteredBars,
    qualityReport.provenance.datasetName,
    provenance
  );
  const ind = analyzeTechnicalIndicatorResearch(
    filteredBars,
    qualityReport.provenance.datasetName,
    provenance
  );
  const vol = analyzeVolatilityResearch(
    filteredBars,
    qualityReport.provenance.datasetName,
    provenance
  );
  const patterns: HistoricalPattern[] = [];

  // 1. Trend Persistence
  patterns.push({
    id: `pat-trend-${qualityReport.provenance.version}`,
    category: 'TREND_PERSISTENCE',
    title: `Historical Trend Structure: ${mkt.trendAnalysis.classification}`,
    datasetRef,
    provenance,
    dateRange,
    startDate,
    endDate,
    supportingRecordCount: filteredBars.length,
    thresholdsUsed: 'Period return >= +2.0% / <= -2.0%, EMA-20 vs EMA-50, and % closes above EMA-20',
    supportingObservations: mkt.trendAnalysis.supportingObservations,
    methodology: mkt.trendAnalysis.methodology,
    evidenceSufficiency: filteredBars.length >= 50 ? 'SUFFICIENT' : 'PARTIAL',
    limitations: [
      'Trend classification describes past bar alignment only and does not forecast continuation.',
      filteredBars.length < 50
        ? 'Partial evidence: EMA-50 requires >= 50 bars.'
        : 'Sample is backward-looking only.',
    ],
  });

  // 2. Volatility Expansion or Compression
  const isExpansion = vol.regime === 'HIGH' || vol.regime === 'EXTREME';
  patterns.push({
    id: `pat-vol-${qualityReport.provenance.version}`,
    category: isExpansion ? 'VOLATILITY_EXPANSION' : 'VOLATILITY_COMPRESSION',
    title: isExpansion
      ? `Dataset-Relative Volatility Expansion (${vol.regime})`
      : `Dataset-Relative Volatility Moderation (${vol.regime})`,
    datasetRef,
    provenance,
    dateRange,
    startDate,
    endDate,
    supportingRecordCount: filteredBars.length - 20,
    thresholdsUsed: '20-bar rolling vol percentile: <25% LOW, 25–75% MODERATE, 75–90% HIGH, >=90% EXTREME',
    supportingObservations: [
      vol.regimeThresholdNote,
      `Close-to-Close Annualized Vol: ${vol.closeToCloseAnnualizedPct?.toFixed(2) ?? 'N/A'}% | Parkinson Range Vol: ${vol.parkinsonAnnualizedPct?.toFixed(2) ?? 'N/A'}%`,
      vol.rangeExpansionNote,
    ],
    methodology:
      'Compares latest 20-bar rolling annualized log-return volatility against its empirical percentile within the selected window.',
    evidenceSufficiency: filteredBars.length >= 40 ? 'SUFFICIENT' : 'PARTIAL',
    limitations: [
      'Regime labels are relative to the selected dataset sample, not cross-market benchmarks.',
      'Volatility clustering in historical bars does not predict future dispersion.',
    ],
  });

  // 3. Drawdown & Recovery
  patterns.push({
    id: `pat-dd-${qualityReport.provenance.version}`,
    category: 'DRAWDOWN_RECOVERY',
    title: `Historical Drawdown & Recovery Profile (Max ${vol.maxDrawdownPct.toFixed(2)}%)`,
    datasetRef,
    provenance,
    dateRange,
    startDate,
    endDate,
    supportingRecordCount: filteredBars.length,
    thresholdsUsed: 'Running close peak-to-trough drawdown <= -0.5% episode threshold',
    supportingObservations: [
      `Maximum peak-to-trough drawdown: ${vol.maxDrawdownPct.toFixed(2)}% (Peak: ${vol.maxDrawdownPeakTimestamp?.slice(0, 10) || 'N/A'} -> Trough: ${vol.maxDrawdownTroughTimestamp?.slice(0, 10) || 'N/A'}).`,
      `Recorded drawdown episodes (<= -0.5%): ${vol.drawdownEpisodes.length}.`,
      ...(vol.drawdownEpisodes[0]
        ? [
            `Notable episode: ${vol.drawdownEpisodes[0].maxDropPct.toFixed(2)}% (${
              vol.drawdownEpisodes[0].recoveryTimestamp
                ? `recovered in ${vol.drawdownEpisodes[0].barsToRecover} bars`
                : 'unrecovered in sample'
            }).`,
          ]
        : []),
    ],
    methodology:
      'Tracks running closing peak and computes percentage drawdown (close - peak) / peak across the window.',
    evidenceSufficiency: 'SUFFICIENT',
    limitations: ['Drawdowns are measured on close prices only without intrabar execution slippage.'],
  });

  // 4. Price-Range Behavior
  patterns.push({
    id: `pat-rng-${qualityReport.provenance.version}`,
    category: 'PRICE_RANGE_BEHAVIOR',
    title: `Historical Price-Range Dispersion (${mkt.priceBehavior.priceRangePct.toFixed(2)}% Span)`,
    datasetRef,
    provenance,
    dateRange,
    startDate,
    endDate,
    supportingRecordCount: filteredBars.length,
    thresholdsUsed: 'Period High–Low range % and intrabar (H-L)/O >= 2.5% wide-range events',
    supportingObservations: [
      `Period High: ${mkt.priceBehavior.periodHigh.toFixed(2)} | Period Low: ${mkt.priceBehavior.periodLow.toFixed(2)} | Range: ${mkt.priceBehavior.priceRangePct.toFixed(2)}%`,
      `Max Single-Bar Gain: +${mkt.priceBehavior.maxSingleBarGainPct.toFixed(2)}% | Max Drop: ${mkt.priceBehavior.maxSingleBarDropPct.toFixed(2)}%`,
    ],
    methodology: 'Evaluates full-window high-low span and single-bar extremes.',
    evidenceSufficiency: 'SUFFICIENT',
    limitations: ['Price-range bounds reflect historical extremes only.'],
  });

  // 5. Moving-Average Relationship (when >= 50 bars)
  const lastInd = ind.series[ind.series.length - 1];
  if (ind.indicators.EMA.validPoints > 0 && lastInd?.ema20 !== null && lastInd?.ema50 !== null) {
    const spreadPct = ((lastInd.ema20 - lastInd.ema50) / lastInd.ema50) * 100;
    patterns.push({
      id: `pat-ma-${qualityReport.provenance.version}`,
      category: 'MOVING_AVERAGE_RELATIONSHIP',
      title: `Moving-Average Alignment (EMA20 vs EMA50: ${spreadPct >= 0 ? '+' : ''}${spreadPct.toFixed(2)}%)`,
      datasetRef,
      provenance,
      dateRange,
      startDate,
      endDate,
      supportingRecordCount: ind.indicators.EMA.validPoints,
      thresholdsUsed: 'EMA(20) vs EMA(50) percentage spread; requires >= 50 bars',
      supportingObservations: [
        ind.indicators.EMA.latestSummary,
        ind.indicators.SMA.latestSummary,
      ],
      methodology: ind.indicators.EMA.methodology,
      evidenceSufficiency: 'SUFFICIENT',
      limitations: [ind.indicators.EMA.limitations],
    });
  }

  // 6. RSI Range Behavior (when >= 15 bars)
  if (ind.indicators.RSI.validPoints > 0 && lastInd?.rsi14 !== null) {
    patterns.push({
      id: `pat-rsi-${qualityReport.provenance.version}`,
      category: 'RSI_RANGE_BEHAVIOR',
      title: `RSI-14 Historical Range Profile (Latest: ${lastInd.rsi14.toFixed(2)})`,
      datasetRef,
      provenance,
      dateRange,
      startDate,
      endDate,
      supportingRecordCount: ind.indicators.RSI.validPoints,
      thresholdsUsed: 'RSI(14) historical counts < 30 and > 70; requires >= 15 bars',
      supportingObservations: [
        ind.indicators.RSI.latestSummary,
        ind.indicators.RSI.educationalInterpretation,
      ],
      methodology: ind.indicators.RSI.methodology,
      evidenceSufficiency: 'SUFFICIENT',
      limitations: [ind.indicators.RSI.limitations],
    });
  }

  // 7. Bollinger Bandwidth Pattern (when >= 20 bars)
  if (ind.indicators.BOLLINGER.validPoints > 0 && lastInd?.bbBandwidthPct !== null) {
    patterns.push({
      id: `pat-bb-${qualityReport.provenance.version}`,
      category: 'BOLLINGER_BANDWIDTH',
      title: `Bollinger Bandwidth Structure (${lastInd.bbBandwidthPct.toFixed(2)}% Width)`,
      datasetRef,
      provenance,
      dateRange,
      startDate,
      endDate,
      supportingRecordCount: ind.indicators.BOLLINGER.validPoints,
      thresholdsUsed: 'Bollinger(20, 2) Bandwidth % and %B position; requires >= 20 bars',
      supportingObservations: [
        ind.indicators.BOLLINGER.latestSummary,
        ind.indicators.BOLLINGER.educationalInterpretation,
      ],
      methodology: ind.indicators.BOLLINGER.methodology,
      evidenceSufficiency: 'SUFFICIENT',
      limitations: [ind.indicators.BOLLINGER.limitations],
    });
  }

  // 8. Volume Concentration Pattern
  if (mkt.volumeResearch.positiveVolumeBars > 0) {
    patterns.push({
      id: `pat-volm-${qualityReport.provenance.version}`,
      category: 'VOLUME_CONCENTRATION',
      title: `Historical Volume Distribution (${mkt.volumeResearch.unusualPeriods.length} Unusual Bars)`,
      datasetRef,
      provenance,
      dateRange,
      startDate,
      endDate,
      supportingRecordCount: mkt.volumeResearch.positiveVolumeBars,
      thresholdsUsed: 'Positive volume >= 2.5x median (high) or <= 0.4x median (low)',
      supportingObservations: [
        `Median Positive Volume: ${Math.round(mkt.volumeResearch.medianVolume || 0).toLocaleString()} | Mean: ${Math.round(mkt.volumeResearch.meanVolume || 0).toLocaleString()}`,
        `Zero-volume bars: ${mkt.volumeResearch.zeroVolumeBars} | Missing-volume records: ${mkt.volumeResearch.missingVolumeBars}`,
        `Unusual volume periods: ${mkt.volumeResearch.unusualPeriods.length}`,
      ],
      methodology: mkt.volumeResearch.methodologyNote,
      evidenceSufficiency: 'SUFFICIENT',
      limitations: [
        'Volume thresholds are statistical sample ratios and do not imply institutional order-flow intent.',
      ],
    });
  }

  return patterns;
}

export function compareDiscoveredPatterns(
  bundleA: ResearchDatasetBundle,
  bundleB: ResearchDatasetBundle
): PatternSimilarityComparison {
  const patsA = discoverHistoricalPatterns(bundleA);
  const patsB = discoverHistoricalPatterns(bundleB);

  const catsA = new Set<PatternCategory>(patsA.map((p) => p.category));
  const catsB = new Set<PatternCategory>(patsB.map((p) => p.category));

  const sharedCategories = Array.from(catsA).filter((c) => catsB.has(c) && c !== 'INSUFFICIENT_EVIDENCE');
  const unionSize = new Set([...catsA, ...catsB]).size;
  const similarityScorePct = unionSize > 0 ? Math.round((sharedCategories.length / unionSize) * 100) : 0;

  const qA = bundleA.qualityReport;
  const qB = bundleB.qualityReport;
  const datasetARef = `${qA.provenance.datasetName} (${qA.provenance.version})`;
  const datasetBRef = `${qB.provenance.datasetName} (${qB.provenance.version})`;

  const missingEvidenceWarnings: string[] = [];
  if (catsA.has('INSUFFICIENT_EVIDENCE') || catsB.has('INSUFFICIENT_EVIDENCE')) {
    missingEvidenceWarnings.push('At least one dataset has insufficient valid bars (< 21) for pattern discovery.');
  }
  if (bundleA.bars.length < 50 || bundleB.bars.length < 50) {
    missingEvidenceWarnings.push('Moving-average (EMA-50) pattern comparison unavailable below 50 bars.');
  }
  if (qA.provenance.dateRange !== qB.provenance.dateRange) {
    missingEvidenceWarnings.push(`Date ranges differ (${qA.provenance.dateRange} vs ${qB.provenance.dateRange}).`);
  }

  let dataQualityCompatibility: DatasetCompatibilityStatus = 'COMPATIBLE';
  if (!qA.validation.isValid || !qB.validation.isValid || bundleA.bars.length === 0 || bundleB.bars.length === 0) {
    dataQualityCompatibility = 'INSUFFICIENT_DATA';
  } else if (bundleA.bars.length !== bundleB.bars.length || Math.abs(qA.score - qB.score) >= 20) {
    dataQualityCompatibility = 'LIMITED';
  } else if (qA.provenance.dateRange !== qB.provenance.dateRange) {
    dataQualityCompatibility = 'PARTIALLY_COMPATIBLE';
  }

  const volA = analyzeVolatilityResearch(bundleA.bars, qA.provenance.datasetName, qA.provenance.origin);
  const volB = analyzeVolatilityResearch(bundleB.bars, qB.provenance.datasetName, qB.provenance.origin);

  return {
    datasetARef,
    datasetBRef,
    provenanceA: qA.provenance.origin,
    provenanceB: qB.provenance.origin,
    similarityScorePct,
    sharedCategories,
    durationDiffBars: bundleA.bars.length - bundleB.bars.length,
    volatilityContext: `Dataset A Regime: ${volA.regime} (${volA.closeToCloseAnnualizedPct?.toFixed(2) ?? 'N/A'}%) vs Dataset B Regime: ${volB.regime} (${volB.closeToCloseAnnualizedPct?.toFixed(2) ?? 'N/A'}%)`,
    dataQualityCompatibility,
    missingEvidenceWarnings,
    methodology:
      'Deterministic Jaccard overlap across discovered historical pattern categories combined with bar-count duration delta and Phase 57 quality checks.',
    generatedExplanation: `[Generated Educational Commentary — Not a Verified Market Fact] Pattern category overlap is ${similarityScorePct}% (${sharedCategories.length} shared categories). Structural similarity across historical samples does not imply future recurrence or synchronized behavior.`,
    limitations: [
      'Pattern similarity is strictly descriptive and backward-looking; never treat similarity as proof of future recurrence.',
      'READ_ONLY_EDUCATIONAL mode: no trading signals or forecasts.',
    ],
  };
}
