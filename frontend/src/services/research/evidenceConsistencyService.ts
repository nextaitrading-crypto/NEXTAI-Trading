import type { DataQualityReport } from '../../lib/dataQualityEngine.ts';
import type { HistoricalMarketResearchReport } from './historicalMarketResearchService.ts';
import type { TechnicalIndicatorResearchReport } from './technicalIndicatorResearchService.ts';
import type { VolatilityResearchReport } from './volatilityResearchService.ts';

export type ConsistencySufficiencyLevel = 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';

export interface EvidenceConsistencySummary {
  trendDirection: string;
  momentumConditions: string;
  evidenceSufficiency: ConsistencySufficiencyLevel;
  evidenceSufficiencyDetail: string;
  conflictingIndicators: string[];
  historicalContext: string;
  uncertainty: string;
  notes: string[];
}

export function buildEvidenceConsistencySummary(params: {
  barCount: number;
  qualityReport: DataQualityReport;
  marketResearch?: HistoricalMarketResearchReport | null;
  indicatorResearch?: TechnicalIndicatorResearchReport | null;
  volatilityResearch?: VolatilityResearchReport | null;
}): EvidenceConsistencySummary {
  const { barCount, qualityReport, marketResearch, indicatorResearch, volatilityResearch } = params;
  const lastInd =
    indicatorResearch && indicatorResearch.series.length > 0
      ? indicatorResearch.series[indicatorResearch.series.length - 1]
      : null;

  const sufficiency: ConsistencySufficiencyLevel =
    !qualityReport.validation.isValid || barCount < 21
      ? 'INSUFFICIENT'
      : barCount >= 61
      ? 'SUFFICIENT'
      : 'PARTIAL';

  const trendClass = marketResearch?.trendAnalysis.classification ?? 'INSUFFICIENT_DATA';
  const totalPct = marketResearch?.priceBehavior.totalChangePct;
  const trendDirection =
    trendClass === 'INSUFFICIENT_DATA'
      ? 'Unavailable (insufficient valid bars to classify historical trend structure).'
      : `${trendClass}${typeof totalPct === 'number' && Number.isFinite(totalPct) ? ` (${totalPct >= 0 ? '+' : ''}${totalPct.toFixed(2)}% net change over ${barCount} bars)` : ''}`;

  const rsi = lastInd?.rsi14 ?? null;
  const macdHist = lastInd?.macdHistogram ?? null;

  let momentumConditions = 'Unavailable (insufficient bars for RSI-14 / MACD warmup).';
  if (rsi !== null && Number.isFinite(rsi)) {
    const macdText =
      macdHist !== null && Number.isFinite(macdHist)
        ? ` MACD Histogram is ${macdHist.toFixed(2)} (${macdHist >= 0 ? 'positive' : 'negative'}).`
        : '';
    if (trendClass === 'UPTREND_STRUCTURE' && rsi > 70) {
      momentumConditions = `RSI-14 is elevated at ${rsi.toFixed(2)} (> 70) alongside ${trendClass}. In historical research this reflects concentrated recent upward gains rather than a contradiction or a trading signal.${macdText}`;
    } else if (trendClass === 'DOWNTREND_STRUCTURE' && rsi < 30) {
      momentumConditions = `RSI-14 is low at ${rsi.toFixed(2)} (< 30) alongside ${trendClass}, reflecting sustained historical downside pressure rather than an automated signal.${macdText}`;
    } else {
      momentumConditions = `RSI-14 is ${rsi.toFixed(2)} (neutral/moderate band 30–70).${macdText}`;
    }
  }

  const evidenceSufficiencyDetail =
    sufficiency === 'SUFFICIENT'
      ? `SUFFICIENT: ${barCount} valid bars satisfy 60-bar rolling volatility (>= 61), EMA-50 (>= 50), and MACD (>= 34) warmup thresholds.`
      : sufficiency === 'PARTIAL'
      ? `PARTIAL: ${barCount} bars support short-window metrics (RSI-14), while longer-horizon metrics (EMA-50 >= 50, Rolling-60 >= 61) remain constrained or Unavailable.`
      : `INSUFFICIENT: ${barCount} valid bars (${qualityReport.validation.isValid ? 'short window' : 'failed OHLCV validation'}) prevent reliable multi-horizon indicator analysis.`;

  const conflictingIndicators: string[] = [];
  if (
    trendClass === 'UPTREND_STRUCTURE' &&
    volatilityResearch &&
    (volatilityResearch.regime === 'HIGH' ||
      volatilityResearch.regime === 'EXTREME' ||
      volatilityResearch.maxDrawdownPct <= -2.5)
  ) {
    conflictingIndicators.push(
      `Trend vs Dispersion Tension: ${trendClass} coexists with ${volatilityResearch.regime} volatility regime and ${volatilityResearch.maxDrawdownPct.toFixed(2)}% max drawdown.`
    );
  }
  if (rsi !== null && macdHist !== null && rsi >= 70 && macdHist < 0) {
    conflictingIndicators.push(
      `Momentum Divergence: Elevated RSI-14 (${rsi.toFixed(2)} >= 70) coexists with negative MACD Histogram (${macdHist.toFixed(2)}), indicating decelerating short-term EMA spread.`
    );
  } else if (rsi !== null && macdHist !== null && rsi <= 30 && macdHist > 0) {
    conflictingIndicators.push(
      `Momentum Divergence: Low RSI-14 (${rsi.toFixed(2)} <= 30) coexists with positive MACD Histogram (${macdHist.toFixed(2)}).`
    );
  }

  const volRegimeText = volatilityResearch
    ? `Volatility regime: ${volatilityResearch.regime} (Max Drawdown ${volatilityResearch.maxDrawdownPct.toFixed(2)}%).`
    : 'Volatility summary unavailable.';
  const historicalContext = `Sample size: ${barCount} bars · Data Quality: ${qualityReport.score}/100 (${qualityReport.grade}) · ${volRegimeText}`;

  const uncertainty =
    !qualityReport.validation.isValid || barCount < 61
      ? `Elevated uncertainty due to ${!qualityReport.validation.isValid ? 'OHLCV validation issues' : `limited window (${barCount} < 61 bars)`}. Historical descriptive statistics only; READ_ONLY_EDUCATIONAL mode never issues buy/sell signals.`
      : 'Backward-looking historical descriptive statistics only (READ_ONLY_EDUCATIONAL); excludes live execution and never forecasts future price direction or generates buy/sell signals.';

  const notes: string[] = [];
  if (barCount < 61) {
    notes.push(
      `Insufficient history in selected window (${barCount} bars): long-horizon metrics (60-bar rolling vol requires >= 61 bars; SMA-50/EMA-50 require >= 50 bars; MACD requires >= 34 bars) are marked Unavailable rather than extrapolated.`
    );
  }
  if (trendClass === 'UPTREND_STRUCTURE' && rsi !== null && rsi > 70) {
    notes.push(
      `Conflicting/tension indicator note: Trend structure is UPTREND_STRUCTURE while RSI-14 (${rsi.toFixed(2)}) sits above 70; in historical research this indicates concentrated recent gains alongside elevated momentum rather than a contradiction or an automated signal.`
    );
  }
  if (trendClass === 'DOWNTREND_STRUCTURE' && rsi !== null && rsi < 30) {
    notes.push(
      `Conflicting/tension indicator note: Trend structure is DOWNTREND_STRUCTURE while RSI-14 (${rsi.toFixed(2)}) sits below 30; reflects sustained downside pressure in the sample.`
    );
  }
  if (qualityReport.score < 85 || !qualityReport.validation.isValid) {
    notes.push(
      `Data quality caveat: Phase 57 Quality Score is ${qualityReport.score}/100 (${qualityReport.grade}); anomalies or invalid rows may affect downstream indicator and volatility calculations.`
    );
  }
  if (conflictingIndicators.length > 0) {
    notes.push(...conflictingIndicators);
  }
  if (notes.length === 0) {
    notes.push(
      `All ${barCount} bars in the selected window satisfied validation and warmup requirements across Historical, Indicator, Volatility, and Data Quality modules.`
    );
  }

  return {
    trendDirection,
    momentumConditions,
    evidenceSufficiency: sufficiency,
    evidenceSufficiencyDetail,
    conflictingIndicators,
    historicalContext,
    uncertainty,
    notes,
  };
}
