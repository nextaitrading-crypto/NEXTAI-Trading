import { analyzeDatasetQuality } from '../../lib/dataQualityEngine.ts';
import {
  buildIllustrativeHistoricalDataset,
  parseAndValidateHistoricalCsv,
} from '../../lib/historicalBacktest.ts';
import type { HistoricalBar, ParsedHistoricalDataset } from '../../lib/historicalBacktest.ts';
import { analyzeVolatilityResearch } from './volatilityResearchService.ts';
import type {
  IndicatorSnapshot,
  ResearchDatasetBundle,
  ResearchDatasetOption,
  ResearchDatasetPresetId,
  VolatilityAnalysisSummary,
} from './types.ts';

export const RESEARCH_DATASET_OPTIONS: ResearchDatasetOption[] = [
  {
    id: 'NIFTY_1D_120',
    label: 'NIFTY 50 Illustrative Daily (120 Bars)',
    timeframe: '1D',
    barCount: 120,
    provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
    description: 'Synthetic 120-session daily OHLCV benchmark for educational market structure & indicator study.',
  },
  {
    id: 'NIFTY_15M_90',
    label: 'NIFTY 50 Illustrative 15-Min (90 Bars)',
    timeframe: '15m',
    barCount: 90,
    provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
    description: 'Synthetic 90-bar intraday 15-minute OHLCV sample for short-horizon volatility & momentum analysis.',
  },
];

function computeSma(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const slice = values.slice(values.length - period);
  return slice.reduce((acc, v) => acc + v, 0) / period;
}

function computeEma(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function computeRsi14(values: number[]): number | null {
  const period = 14;
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function computeIndicatorSnapshot(bars: HistoricalBar[]): IndicatorSnapshot {
  if (bars.length === 0) {
    return {
      latestClose: 0,
      periodReturnPct: 0,
      periodHigh: 0,
      periodLow: 0,
      sma20: null,
      ema20: null,
      ema50: null,
      rsi14: null,
      emaSpreadPct: null,
      trendBias: 'NEUTRAL_CONSOLIDATION',
    };
  }

  const closes = bars.map((b) => b.close);
  const firstClose = closes[0];
  const latestClose = closes[closes.length - 1];
  const periodReturnPct = firstClose > 0 ? ((latestClose - firstClose) / firstClose) * 100 : 0;
  const periodHigh = Math.max(...bars.map((b) => b.high));
  const periodLow = Math.min(...bars.map((b) => b.low));

  const sma20 = computeSma(closes, 20);
  const ema20 = computeEma(closes, 20);
  const ema50 = computeEma(closes, 50);
  const rsi14 = computeRsi14(closes);

  const emaSpreadPct =
    ema20 !== null && ema50 !== null && ema50 > 0 ? ((ema20 - ema50) / ema50) * 100 : null;

  let trendBias: IndicatorSnapshot['trendBias'] = 'NEUTRAL_CONSOLIDATION';
  if (ema20 !== null && ema50 !== null) {
    if (ema20 > ema50 * 1.002) trendBias = 'BULLISH_ALIGNMENT';
    else if (ema20 < ema50 * 0.998) trendBias = 'BEARISH_ALIGNMENT';
  }

  return {
    latestClose,
    periodReturnPct,
    periodHigh,
    periodLow,
    sma20,
    ema20,
    ema50,
    rsi14,
    emaSpreadPct,
    trendBias,
  };
}

export function computeVolatilitySummary(bars: HistoricalBar[]): VolatilityAnalysisSummary {
  const volReport = analyzeVolatilityResearch(bars, 'DATASET', 'ILLUSTRATIVE_SAMPLE_DATA');
  const series = volReport.series.map((p) => ({
    timestamp: p.timestamp,
    annualizedVolPct: p.rolling20Pct,
  }));
  const validVols = series
    .map((s) => s.annualizedVolPct)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  if (validVols.length === 0) {
    return {
      latestVolPct: null,
      meanVolPct: null,
      minVolPct: null,
      maxVolPct: null,
      regime: 'INSUFFICIENT_DATA',
      series,
    };
  }

  return {
    latestVolPct: volReport.latestRolling20Pct,
    meanVolPct: validVols.reduce((s, v) => s + v, 0) / validVols.length,
    minVolPct: Math.min(...validVols),
    maxVolPct: Math.max(...validVols),
    regime: volReport.regime,
    series,
  };
}

export function buildResearchDatasetBundle(
  datasetOrPreset: ResearchDatasetPresetId | ParsedHistoricalDataset,
  datasetIdOverride?: string
): ResearchDatasetBundle {
  const dataset =
    typeof datasetOrPreset === 'string'
      ? buildIllustrativeHistoricalDataset(datasetOrPreset)
      : datasetOrPreset;

  const datasetId =
    datasetIdOverride ||
    (typeof datasetOrPreset === 'string' ? datasetOrPreset : dataset.quality.datasetName);

  const qualityReport = analyzeDatasetQuality(dataset);
  const indicators = computeIndicatorSnapshot(dataset.bars);
  const volatility = computeVolatilitySummary(dataset.bars);

  return {
    datasetId,
    dataset,
    bars: dataset.bars,
    qualityReport,
    indicators,
    volatility,
  };
}

export function parseResearchCsvUpload(csvText: string, fileName: string): ResearchDatasetBundle {
  const parsed = parseAndValidateHistoricalCsv(csvText, fileName);
  return buildResearchDatasetBundle(parsed, fileName);
}
