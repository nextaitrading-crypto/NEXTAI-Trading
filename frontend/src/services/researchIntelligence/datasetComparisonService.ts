import { analyzeHistoricalMarketResearch } from '../research/historicalMarketResearchService.ts';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';
import type { HistoricalBar } from '../../lib/historicalBacktest.ts';
import type { ResearchDatasetBundle } from '../research/types.ts';
import type {
  ComparisonMetricRow,
  DatasetCompatibilityStatus,
  DatasetComparisonReport,
} from './types.ts';

function fmt(val: number | null, suffix = '', digits = 2): string {
  if (val === null || !Number.isFinite(val)) return 'Unavailable';
  return `${val.toFixed(digits)}${suffix}`;
}

function diffStr(a: number | null, b: number | null, suffix = ''): string {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) {
    return 'Comparison unavailable (missing warmup/data)';
  }
  const delta = a - b;
  return `Δ ${delta >= 0 ? '+' : ''}${delta.toFixed(2)}${suffix} (A - B)`;
}

function inferTimeframeLabel(bars: HistoricalBar[]): string {
  if (bars.length < 2) return 'UNKNOWN';
  const diffs: number[] = [];
  for (let i = 1; i < Math.min(bars.length, 30); i++) {
    const d = bars[i].epochMs - bars[i - 1].epochMs;
    if (d > 0) diffs.push(d);
  }
  if (diffs.length === 0) return 'UNKNOWN';
  diffs.sort((a, b) => a - b);
  const medMs = diffs[Math.floor(diffs.length / 2)];
  const mins = Math.round(medMs / 60000);
  if (mins <= 5) return `${mins}m`;
  if (mins <= 60) return `${mins}m`;
  if (mins < 1440) return `${Math.round(mins / 60)}h`;
  return '1D+';
}

function buildNormalizedSeries(bars: HistoricalBar[]): number[] {
  if (bars.length === 0 || bars[0].close <= 0) return [];
  const base = bars[0].close;
  return bars.map((b) => (b.close / base) * 100);
}

export function compareResearchDatasets(
  bundleA: ResearchDatasetBundle,
  bundleB: ResearchDatasetBundle,
  createdAtIso = new Date().toISOString()
): DatasetComparisonReport {
  const qA = bundleA.qualityReport;
  const qB = bundleB.qualityReport;
  const datasetARef = `${qA.provenance.datasetName} (${qA.provenance.version})`;
  const datasetBRef = `${qB.provenance.datasetName} (${qB.provenance.version})`;

  const timeframeA = inferTimeframeLabel(bundleA.bars);
  const timeframeB = inferTimeframeLabel(bundleB.bars);

  const mktA = analyzeHistoricalMarketResearch(
    bundleA.bars,
    qA.provenance.datasetName,
    qA.provenance.origin
  );
  const mktB = analyzeHistoricalMarketResearch(
    bundleB.bars,
    qB.provenance.datasetName,
    qB.provenance.origin
  );

  const indA = analyzeTechnicalIndicatorResearch(
    bundleA.bars,
    qA.provenance.datasetName,
    qA.provenance.origin
  );
  const indB = analyzeTechnicalIndicatorResearch(
    bundleB.bars,
    qB.provenance.datasetName,
    qB.provenance.origin
  );

  const volA = analyzeVolatilityResearch(
    bundleA.bars,
    qA.provenance.datasetName,
    qA.provenance.origin
  );
  const volB = analyzeVolatilityResearch(
    bundleB.bars,
    qB.provenance.datasetName,
    qB.provenance.origin
  );

  // Compatibility assessment
  const compatibilityWarnings: string[] = [];
  if (!qA.validation.isValid || !qB.validation.isValid || bundleA.bars.length === 0 || bundleB.bars.length === 0) {
    compatibilityWarnings.push(
      `Validation or bar availability failed (Dataset A: ${bundleA.bars.length} valid bars, Dataset B: ${bundleB.bars.length} valid bars).`
    );
  }
  if (timeframeA !== timeframeB) {
    compatibilityWarnings.push(
      `Timeframes differ (${timeframeA} vs ${timeframeB}); bar-level volatility and indicator horizons are not directly equivalent.`
    );
  }
  if (qA.provenance.dateRange !== qB.provenance.dateRange) {
    compatibilityWarnings.push(
      `Date ranges differ (${qA.provenance.dateRange} vs ${qB.provenance.dateRange}); observations reflect different historical windows.`
    );
  }
  if (bundleA.bars.length !== bundleB.bars.length) {
    compatibilityWarnings.push(
      `Record counts differ (${bundleA.bars.length} vs ${bundleB.bars.length} bars); rolling warmup coverage is asymmetric.`
    );
  }
  if (qA.provenance.origin !== qB.provenance.origin) {
    compatibilityWarnings.push(
      `Provenance origins differ (${qA.provenance.origin} vs ${qB.provenance.origin}).`
    );
  }
  if (
    qA.validation.invalidRowCount > 0 ||
    qB.validation.invalidRowCount > 0 ||
    Math.abs(qA.score - qB.score) >= 15
  ) {
    compatibilityWarnings.push(
      `Data quality or invalid-row counts differ (Scores: ${qA.score}/100 vs ${qB.score}/100; Invalid rows: ${qA.validation.invalidRowCount} vs ${qB.validation.invalidRowCount}).`
    );
  }

  let compatibilityStatus: DatasetCompatibilityStatus = 'COMPATIBLE';
  if (
    !qA.validation.isValid ||
    !qB.validation.isValid ||
    bundleA.bars.length === 0 ||
    bundleB.bars.length === 0
  ) {
    compatibilityStatus = 'INSUFFICIENT_DATA';
  } else if (
    timeframeA !== timeframeB ||
    bundleA.bars.length < 34 ||
    bundleB.bars.length < 34 ||
    Math.abs(qA.score - qB.score) >= 20
  ) {
    compatibilityStatus = 'LIMITED';
  } else if (
    qA.provenance.dateRange !== qB.provenance.dateRange ||
    bundleA.bars.length !== bundleB.bars.length ||
    qA.provenance.origin !== qB.provenance.origin
  ) {
    compatibilityStatus = 'PARTIALLY_COMPATIBLE';
  }

  const lastIndA = indA.series.length > 0 ? indA.series[indA.series.length - 1] : null;
  const lastIndB = indB.series.length > 0 ? indB.series[indB.series.length - 1] : null;

  const unavailableMetrics: string[] = [];
  if (bundleA.bars.length < 50 || bundleB.bars.length < 50) {
    unavailableMetrics.push('SMA-50 / EMA-50 require >= 50 valid bars.');
  }
  if (bundleA.bars.length < 61 || bundleB.bars.length < 61) {
    unavailableMetrics.push('Rolling 60-Bar Volatility requires >= 61 valid bars.');
  }
  if (bundleA.bars.length < 34 || bundleB.bars.length < 34) {
    unavailableMetrics.push('MACD (12,26,9) requires >= 34 valid bars.');
  }
  if (bundleA.bars.length === 0 || bundleB.bars.length === 0) {
    unavailableMetrics.push('Zero valid bars in at least one selected dataset.');
  }

  const compPctA =
    qA.completenessBuckets.length > 0
      ? Math.round(
          qA.completenessBuckets.reduce((s, b) => s + b.validPct, 0) / qA.completenessBuckets.length
        )
      : 0;
  const compPctB =
    qB.completenessBuckets.length > 0
      ? Math.round(
          qB.completenessBuckets.reduce((s, b) => s + b.validPct, 0) / qB.completenessBuckets.length
        )
      : 0;

  const emaSpreadA =
    lastIndA && lastIndA.ema20 !== null && lastIndA.ema50 !== null && lastIndA.ema50 > 0
      ? ((lastIndA.ema20 - lastIndA.ema50) / lastIndA.ema50) * 100
      : null;
  const emaSpreadB =
    lastIndB && lastIndB.ema20 !== null && lastIndB.ema50 !== null && lastIndB.ema50 > 0
      ? ((lastIndB.ema20 - lastIndB.ema50) / lastIndB.ema50) * 100
      : null;

  const rows: ComparisonMetricRow[] = [
    {
      category: 'PRICE_BEHAVIOR',
      metric: 'Period Return (Normalized %)',
      valueA: `${mktA.priceBehavior.totalChangePct >= 0 ? '+' : ''}${mktA.priceBehavior.totalChangePct.toFixed(2)}%`,
      valueB: `${mktB.priceBehavior.totalChangePct >= 0 ? '+' : ''}${mktB.priceBehavior.totalChangePct.toFixed(2)}%`,
      differenceNote: diffStr(mktA.priceBehavior.totalChangePct, mktB.priceBehavior.totalChangePct, '%'),
    },
    {
      category: 'PRICE_BEHAVIOR',
      metric: 'High-Low Range (%)',
      valueA: `${mktA.priceBehavior.priceRangePct.toFixed(2)}%`,
      valueB: `${mktB.priceBehavior.priceRangePct.toFixed(2)}%`,
      differenceNote: diffStr(mktA.priceBehavior.priceRangePct, mktB.priceBehavior.priceRangePct, '%'),
    },
    {
      category: 'PRICE_BEHAVIOR',
      metric: 'Trend Structure',
      valueA: mktA.trendAnalysis.classification,
      valueB: mktB.trendAnalysis.classification,
      differenceNote:
        mktA.trendAnalysis.classification === mktB.trendAnalysis.classification
          ? 'Same structure'
          : 'Divergent structure',
    },
    {
      category: 'TECHNICAL_INDICATORS',
      metric: 'EMA-20 vs EMA-50 Spread (%)',
      valueA: fmt(emaSpreadA, '%'),
      valueB: fmt(emaSpreadB, '%'),
      differenceNote: diffStr(emaSpreadA, emaSpreadB, '%'),
    },
    {
      category: 'TECHNICAL_INDICATORS',
      metric: 'RSI (14)',
      valueA: fmt(lastIndA?.rsi14 ?? null),
      valueB: fmt(lastIndB?.rsi14 ?? null),
      differenceNote: diffStr(lastIndA?.rsi14 ?? null, lastIndB?.rsi14 ?? null),
    },
    {
      category: 'TECHNICAL_INDICATORS',
      metric: 'MACD Histogram (12,26,9)',
      valueA: fmt(lastIndA?.macdHistogram ?? null),
      valueB: fmt(lastIndB?.macdHistogram ?? null),
      differenceNote: diffStr(lastIndA?.macdHistogram ?? null, lastIndB?.macdHistogram ?? null),
    },
    {
      category: 'TECHNICAL_INDICATORS',
      metric: 'Bollinger Bandwidth (20,2)',
      valueA: fmt(lastIndA?.bbBandwidthPct ?? null, '%'),
      valueB: fmt(lastIndB?.bbBandwidthPct ?? null, '%'),
      differenceNote: diffStr(lastIndA?.bbBandwidthPct ?? null, lastIndB?.bbBandwidthPct ?? null, '%'),
    },
    {
      category: 'VOLATILITY',
      metric: 'Close-to-Close Vol (Ann.)',
      valueA: fmt(volA.closeToCloseAnnualizedPct, '%'),
      valueB: fmt(volB.closeToCloseAnnualizedPct, '%'),
      differenceNote: diffStr(volA.closeToCloseAnnualizedPct, volB.closeToCloseAnnualizedPct, '%'),
    },
    {
      category: 'VOLATILITY',
      metric: 'Parkinson Range Vol (Ann.)',
      valueA: fmt(volA.parkinsonAnnualizedPct, '%'),
      valueB: fmt(volB.parkinsonAnnualizedPct, '%'),
      differenceNote: diffStr(volA.parkinsonAnnualizedPct, volB.parkinsonAnnualizedPct, '%'),
    },
    {
      category: 'VOLATILITY',
      metric: 'Maximum Drawdown',
      valueA: `${volA.maxDrawdownPct.toFixed(2)}%`,
      valueB: `${volB.maxDrawdownPct.toFixed(2)}%`,
      differenceNote: diffStr(volA.maxDrawdownPct, volB.maxDrawdownPct, '%'),
    },
    {
      category: 'VOLUME',
      metric: 'Median Positive Volume',
      valueA:
        mktA.volumeResearch.medianVolume !== null
          ? Math.round(mktA.volumeResearch.medianVolume).toLocaleString()
          : 'Unavailable',
      valueB:
        mktB.volumeResearch.medianVolume !== null
          ? Math.round(mktB.volumeResearch.medianVolume).toLocaleString()
          : 'Unavailable',
      differenceNote: diffStr(mktA.volumeResearch.medianVolume, mktB.volumeResearch.medianVolume, ''),
    },
    {
      category: 'DATA_QUALITY',
      metric: 'Quality Score & Completeness',
      valueA: `${qA.score}/100 (${compPctA}%)`,
      valueB: `${qB.score}/100 (${compPctB}%)`,
      differenceNote: `Score Δ ${qA.score - qB.score >= 0 ? '+' : ''}${qA.score - qB.score} pts`,
    },
  ];

  const similarities: string[] = [];
  if (qA.provenance.origin === qB.provenance.origin) {
    similarities.push(`Both datasets share provenance origin: ${qA.provenance.origin}.`);
  }
  if (mktA.trendAnalysis.classification === mktB.trendAnalysis.classification) {
    similarities.push(`Both datasets exhibit ${mktA.trendAnalysis.classification} trend classification.`);
  }
  if (Math.abs(qA.score - qB.score) <= 5) {
    similarities.push(`Data quality scores are closely aligned (${qA.score}/100 vs ${qB.score}/100).`);
  }
  if (similarities.length === 0) {
    similarities.push('Datasets differ across provenance, trend classification, or quality tiers.');
  }

  const measuredDifferences = [
    `Normalized period return differs by ${(mktA.priceBehavior.totalChangePct - mktB.priceBehavior.totalChangePct).toFixed(2)} percentage points.`,
    `Maximum drawdown: ${volA.maxDrawdownPct.toFixed(2)}% (A) vs ${volB.maxDrawdownPct.toFixed(2)}% (B).`,
    `Close-to-close annualized volatility: ${fmt(volA.closeToCloseAnnualizedPct, '%')} (A) vs ${fmt(volB.closeToCloseAnnualizedPct, '%')} (B).`,
  ];

  const summary = `Compared ${datasetARef} vs ${datasetBRef} — Compatibility: ${compatibilityStatus} (${compatibilityWarnings.length} warning(s)).`;

  return {
    id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    datasetARef,
    datasetBRef,
    provenanceA: qA.provenance.origin,
    provenanceB: qB.provenance.origin,
    dateRangeA: qA.provenance.dateRange,
    dateRangeB: qB.provenance.dateRange,
    barCountA: bundleA.bars.length,
    barCountB: bundleB.bars.length,
    timeframeA,
    timeframeB,
    compatibilityStatus,
    compatibilityWarnings,
    unavailableMetrics,
    summary,
    measuredDifferences,
    similarities,
    methodology:
      'Reuses Phase 57 Data Quality and Phase 58 Historical, Indicator, and Volatility engines; price series are normalized to base 100 at bar 0 for relative comparison without merging incompatible series.',
    educationalInterpretation: [
      `[Generated Educational Commentary — Not a Verified Market Fact] Compatibility is classified as ${compatibilityStatus}. ${
        compatibilityStatus === 'COMPATIBLE'
          ? 'Both samples share matching timeframes, date ranges, and quality.'
          : 'Differences in timeframe, window, or data quality mean observed metrics should be interpreted independently.'
      }`,
      '[Generated Educational Commentary — Not a Verified Market Fact] Normalized base-100 curves isolate relative percentage paths from absolute price-level differences.',
    ],
    limitationsAndUncertainty: [
      'Strict READ_ONLY_EDUCATIONAL mode: no live feeds, trading signals, or forward predictions.',
      'Annualized volatility uses a 252-period convention regardless of bar timeframe.',
    ],
    normalizedSeriesA: buildNormalizedSeries(bundleA.bars),
    normalizedSeriesB: buildNormalizedSeries(bundleB.bars),
    drawdownSeriesA: volA.series.map((s) => s.drawdownPct),
    drawdownSeriesB: volB.series.map((s) => s.drawdownPct),
    volatilityBars: [
      {
        label: 'Close-to-Close',
        valueA: volA.closeToCloseAnnualizedPct,
        valueB: volB.closeToCloseAnnualizedPct,
      },
      {
        label: 'Parkinson Range',
        valueA: volA.parkinsonAnnualizedPct,
        valueB: volB.parkinsonAnnualizedPct,
      },
      {
        label: 'Rolling 20-Bar',
        valueA: volA.latestRolling20Pct,
        valueB: volB.latestRolling20Pct,
      },
    ],
    qualityBars: [
      { label: 'Quality Score', valueA: qA.score, valueB: qB.score },
      { label: 'Completeness %', valueA: compPctA, valueB: compPctB },
    ],
    rows,
    createdAtIso,
  };
}
