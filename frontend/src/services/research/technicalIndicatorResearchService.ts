import type { HistoricalBar } from '../../lib/historicalBacktest.ts';

export type IndicatorId = 'SMA' | 'EMA' | 'RSI' | 'MACD' | 'BOLLINGER' | 'ATR';

export interface IndicatorSeriesPoint {
  timestamp: string;
  close: number;
  sma20: number | null;
  sma50: number | null;
  ema20: number | null;
  ema50: number | null;
  rsi14: number | null;
  macdLine: number | null;
  macdSignal: number | null;
  macdHistogram: number | null;
  bbUpper: number | null;
  bbMiddle: number | null;
  bbLower: number | null;
  bbBandwidthPct: number | null;
  bbPercentB: number | null;
  atr14: number | null;
  atrPct: number | null;
}

export interface IndicatorMetadata {
  id: IndicatorId;
  name: string;
  parameters: string;
  requiredBars: number;
  validPoints: number;
  latestSummary: string;
  methodology: string;
  missingDataHandling: string;
  educationalInterpretation: string;
  limitations: string;
}

export interface TechnicalIndicatorResearchReport {
  datasetName: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  dateRangeLabel: string;
  totalBars: number;
  validInputBars: number;
  skippedInvalidBars: number;
  series: IndicatorSeriesPoint[];
  indicators: Record<IndicatorId, IndicatorMetadata>;
}

function computeSmaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function computeEmaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < period; i++) ema += values[i];
  ema /= period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function computeRsiSeries(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out[period] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function computeMacdSeries(
  closes: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): {
  macdLine: Array<number | null>;
  signalLine: Array<number | null>;
  histogram: Array<number | null>;
} {
  const n = closes.length;
  const emaFast = computeEmaSeries(closes, fast);
  const emaSlow = computeEmaSeries(closes, slow);
  const macdLine: Array<number | null> = new Array(n).fill(null);
  const signalLine: Array<number | null> = new Array(n).fill(null);
  const histogram: Array<number | null> = new Array(n).fill(null);

  const validMacdVals: number[] = [];
  const validMacdIndices: number[] = [];

  for (let i = 0; i < n; i++) {
    const f = emaFast[i];
    const s = emaSlow[i];
    if (f !== null && s !== null) {
      const m = f - s;
      macdLine[i] = m;
      validMacdVals.push(m);
      validMacdIndices.push(i);
    }
  }

  const sigOnValid = computeEmaSeries(validMacdVals, signalPeriod);
  for (let j = 0; j < validMacdIndices.length; j++) {
    const idx = validMacdIndices[j];
    const sig = sigOnValid[j];
    if (sig !== null && macdLine[idx] !== null) {
      signalLine[idx] = sig;
      histogram[idx] = (macdLine[idx] as number) - sig;
    }
  }

  return { macdLine, signalLine, histogram };
}

function computeBollingerSeries(
  closes: number[],
  period = 20,
  mult = 2
): {
  upper: Array<number | null>;
  middle: Array<number | null>;
  lower: Array<number | null>;
  bandwidthPct: Array<number | null>;
  percentB: Array<number | null>;
} {
  const n = closes.length;
  const middle = computeSmaSeries(closes, period);
  const upper: Array<number | null> = new Array(n).fill(null);
  const lower: Array<number | null> = new Array(n).fill(null);
  const bandwidthPct: Array<number | null> = new Array(n).fill(null);
  const percentB: Array<number | null> = new Array(n).fill(null);

  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const c = closes[i];
    sumSq += c * c;
    if (i >= period) {
      const old = closes[i - period];
      sumSq -= old * old;
    }
    const mid = middle[i];
    if (i >= period - 1 && mid !== null) {
      const std = Math.sqrt(Math.max(0, sumSq / period - mid * mid));
      const up = mid + mult * std;
      const lo = mid - mult * std;
      upper[i] = up;
      lower[i] = lo;
      bandwidthPct[i] = mid > 0 ? ((up - lo) / mid) * 100 : 0;
      percentB[i] = up > lo ? (c - lo) / (up - lo) : 0.5;
    }
  }

  return { upper, middle, lower, bandwidthPct, percentB };
}

function computeAtrSeries(bars: HistoricalBar[], period = 14): Array<number | null> {
  const n = bars.length;
  const out: Array<number | null> = new Array(n).fill(null);
  if (n <= period) return out;

  const tr: number[] = new Array(n).fill(0);
  tr[0] = Math.max(0, bars[0].high - bars[0].low);
  for (let i = 1; i < n; i++) {
    const hl = bars[i].high - bars[i].low;
    const hc = Math.abs(bars[i].high - bars[i - 1].close);
    const lc = Math.abs(bars[i].low - bars[i - 1].close);
    tr[i] = Math.max(hl, hc, lc);
  }

  let atr = 0;
  for (let i = 1; i <= period; i++) atr += tr[i];
  atr /= period;
  out[period] = atr;

  for (let i = period + 1; i < n; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    out[i] = atr;
  }
  return out;
}

function fmt(v: number | null, suffix = '', digits = 2): string {
  if (v === null || !Number.isFinite(v)) return 'N/A';
  return `${v.toFixed(digits)}${suffix}`;
}

const indicatorResearchCache = new WeakMap<HistoricalBar[], Map<string, TechnicalIndicatorResearchReport>>();

export function analyzeTechnicalIndicatorResearch(
  rawBars: HistoricalBar[],
  datasetName: string,
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
): TechnicalIndicatorResearchReport {
  const cacheKey = `${datasetName}\0${provenance}`;
  let byKey = indicatorResearchCache.get(rawBars);
  const cached = byKey?.get(cacheKey);
  if (cached) return cached;

  const result = computeTechnicalIndicatorResearch(rawBars, datasetName, provenance);
  if (!byKey) {
    byKey = new Map();
    indicatorResearchCache.set(rawBars, byKey);
  }
  byKey.set(cacheKey, result);
  return result;
}

function computeTechnicalIndicatorResearch(
  rawBars: HistoricalBar[],
  datasetName: string,
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
): TechnicalIndicatorResearchReport {
  const validBars = rawBars.filter(
    (b) =>
      b &&
      Number.isFinite(b.open) &&
      Number.isFinite(b.high) &&
      Number.isFinite(b.low) &&
      Number.isFinite(b.close) &&
      b.high >= b.low &&
      b.close > 0
  );
  const skippedInvalidBars = rawBars.length - validBars.length;
  const closes = validBars.map((b) => b.close);

  const sma20 = computeSmaSeries(closes, 20);
  const sma50 = computeSmaSeries(closes, 50);
  const ema20 = computeEmaSeries(closes, 20);
  const ema50 = computeEmaSeries(closes, 50);
  const rsi14 = computeRsiSeries(closes, 14);
  const macd = computeMacdSeries(closes, 12, 26, 9);
  const bb = computeBollingerSeries(closes, 20, 2);
  const atr14 = computeAtrSeries(validBars, 14);

  const series: IndicatorSeriesPoint[] = validBars.map((b, i) => ({
    timestamp: b.timestamp,
    close: b.close,
    sma20: sma20[i],
    sma50: sma50[i],
    ema20: ema20[i],
    ema50: ema50[i],
    rsi14: rsi14[i],
    macdLine: macd.macdLine[i],
    macdSignal: macd.signalLine[i],
    macdHistogram: macd.histogram[i],
    bbUpper: bb.upper[i],
    bbMiddle: bb.middle[i],
    bbLower: bb.lower[i],
    bbBandwidthPct: bb.bandwidthPct[i],
    bbPercentB: bb.percentB[i],
    atr14: atr14[i],
    atrPct: atr14[i] !== null && b.close > 0 ? ((atr14[i] as number) / b.close) * 100 : null,
  }));

  const last = series.length > 0 ? series[series.length - 1] : null;
  const missingNote =
    skippedInvalidBars > 0
      ? `Filtered out ${skippedInvalidBars} bar(s) with non-finite or malformed OHLC values; warmup bars emit null.`
      : 'All bars passed finite OHLC checks; warmup bars emit null until the required lookback period is satisfied.';

  const validRsi = rsi14.filter((v): v is number => v !== null);
  const rsiLowCount = validRsi.filter((v) => v < 30).length;
  const rsiHighCount = validRsi.filter((v) => v > 70).length;

  const validAtr = atr14.filter((v): v is number => v !== null);
  const atrFirst = validAtr.length > 0 ? validAtr[0] : null;
  const atrLast = validAtr.length > 0 ? validAtr[validAtr.length - 1] : null;
  const atrChangePct =
    atrFirst !== null && atrFirst > 0 && atrLast !== null
      ? ((atrLast - atrFirst) / atrFirst) * 100
      : null;

  const validMacdHist = macd.histogram.filter((v): v is number => v !== null);
  const macdPosShare =
    validMacdHist.length > 0
      ? (validMacdHist.filter((v) => v > 0).length / validMacdHist.length) * 100
      : null;

  const smaSpread =
    last && last.sma20 !== null && last.sma50 !== null && last.sma50 > 0
      ? ((last.sma20 - last.sma50) / last.sma50) * 100
      : null;
  const emaSpread =
    last && last.ema20 !== null && last.ema50 !== null && last.ema50 > 0
      ? ((last.ema20 - last.ema50) / last.ema50) * 100
      : null;

  const indicators: Record<IndicatorId, IndicatorMetadata> = {
    SMA: {
      id: 'SMA',
      name: 'Simple Moving Average (SMA 20 / 50)',
      parameters: 'Periods: 20, 50 (Equal-Weighted Close)',
      requiredBars: 50,
      validPoints: sma50.filter((v) => v !== null).length,
      latestSummary: `SMA20: ${fmt(last?.sma20 ?? null)} | SMA50: ${fmt(last?.sma50 ?? null)}`,
      methodology: 'Arithmetic mean of the trailing N closing prices (N = 20 and N = 50).',
      missingDataHandling: missingNote,
      educationalInterpretation:
        smaSpread !== null
          ? `Observed SMA-20 vs SMA-50 spread is ${smaSpread >= 0 ? '+' : ''}${smaSpread.toFixed(2)}%. Moving-average crossovers describe past average price alignment and do not predict future direction.`
          : 'At least 50 valid bars are required to compare SMA-20 and SMA-50 alignment.',
      limitations: 'Equal weighting causes lag during sharp regime shifts and reacts twice to large outliers (entry and exit of window).',
    },
    EMA: {
      id: 'EMA',
      name: 'Exponential Moving Average (EMA 20 / 50)',
      parameters: 'Periods: 20, 50 (k = 2/(N+1))',
      requiredBars: 50,
      validPoints: ema50.filter((v) => v !== null).length,
      latestSummary: `EMA20: ${fmt(last?.ema20 ?? null)} | EMA50: ${fmt(last?.ema50 ?? null)}`,
      methodology: 'SMA-seeded exponential moving average applying weight k = 2 / (N + 1) to recent closes.',
      missingDataHandling: missingNote,
      educationalInterpretation:
        emaSpread !== null
          ? `Observed EMA-20 vs EMA-50 spread is ${emaSpread >= 0 ? '+' : ''}${emaSpread.toFixed(2)}%. Exponential weighting responds faster to recent close changes than SMA.`
          : 'At least 50 valid bars are required to evaluate EMA-20 vs EMA-50 spread.',
      limitations: 'Still a lagging trend-following summary; prone to whipsaws in sideways, low-dispersion markets.',
    },
    RSI: {
      id: 'RSI',
      name: 'Relative Strength Index (RSI 14)',
      parameters: 'Period: 14 (Wilder Smoothing)',
      requiredBars: 15,
      validPoints: validRsi.length,
      latestSummary: `RSI14: ${fmt(last?.rsi14 ?? null)} (<30: ${rsiLowCount} | >70: ${rsiHighCount} bars)`,
      methodology: 'Wilder-smoothed average gains vs average losses over 14 bar-to-bar close changes.',
      missingDataHandling: missingNote,
      educationalInterpretation:
        last?.rsi14 !== null && last
          ? `Latest RSI-14 is ${last.rsi14.toFixed(2)}. Across ${validRsi.length} valid bars, ${rsiLowCount} bar(s) fell below 30 and ${rsiHighCount} bar(s) exceeded 70; historical extremes describe past momentum concentration, not guaranteed reversals.`
          : 'At least 15 valid bars are required to compute RSI-14.',
      limitations: 'Can remain above 70 or below 30 for extended periods during persistent trends; offers no standalone timing guarantee.',
    },
    MACD: {
      id: 'MACD',
      name: 'MACD (12, 26, 9)',
      parameters: 'Fast: 12, Slow: 26, Signal: 9',
      requiredBars: 34,
      validPoints: validMacdHist.length,
      latestSummary: `MACD: ${fmt(last?.macdLine ?? null)} | Signal: ${fmt(last?.macdSignal ?? null)} | Hist: ${fmt(last?.macdHistogram ?? null)}`,
      methodology: 'MACD Line = EMA(12) - EMA(26); Signal Line = EMA(9) of MACD Line; Histogram = MACD - Signal.',
      missingDataHandling: missingNote,
      educationalInterpretation:
        last?.macdHistogram !== null && last
          ? `MACD histogram is ${last.macdHistogram >= 0 ? 'positive' : 'negative'} (${last.macdHistogram.toFixed(2)}), with ${macdPosShare?.toFixed(1) ?? '0.0'}% of valid bars showing MACD above Signal. Reflects historical momentum convergence/divergence only.`
          : 'At least 34 valid bars (26 + 9 - 1) are required for full MACD + Signal evaluation.',
      limitations: 'Unbounded scale depends on underlying price level; lags turning points because it derives from two EMAs.',
    },
    BOLLINGER: {
      id: 'BOLLINGER',
      name: 'Bollinger Bands (20, 2)',
      parameters: 'Period: 20, StdDev Multiplier: 2.0',
      requiredBars: 20,
      validPoints: bb.middle.filter((v) => v !== null).length,
      latestSummary: `Upper: ${fmt(last?.bbUpper ?? null)} | Mid: ${fmt(last?.bbMiddle ?? null)} | Lower: ${fmt(last?.bbLower ?? null)} | Width: ${fmt(last?.bbBandwidthPct ?? null, '%')}`,
      methodology: 'Middle = SMA(20); Upper/Lower = Middle ± 2 × population standard deviation over trailing 20 closes.',
      missingDataHandling: missingNote,
      educationalInterpretation:
        last?.bbBandwidthPct !== null && last
          ? `Latest Bollinger Bandwidth is ${last.bbBandwidthPct.toFixed(2)}% with %B at ${fmt(last.bbPercentB ?? null)}. Narrow bandwidth reflects historical range compression; wide bandwidth reflects dispersion expansion.`
          : 'At least 20 valid bars are required to compute Bollinger Bands.',
      limitations: 'Assumes symmetric standard-deviation dispersion around a 20-bar mean; price moves outside bands are not automatic reversal signals.',
    },
    ATR: {
      id: 'ATR',
      name: 'Average True Range (ATR 14)',
      parameters: 'Period: 14 (Wilder Smoothing)',
      requiredBars: 15,
      validPoints: validAtr.length,
      latestSummary: `ATR14: ${fmt(last?.atr14 ?? null)} (${fmt(last?.atrPct ?? null, '%')} of close)`,
      methodology: 'Wilder-smoothed 14-bar average of True Range = max(H-L, |H-PrevClose|, |L-PrevClose|).',
      missingDataHandling: missingNote,
      educationalInterpretation:
        last?.atr14 !== null && last
          ? `Latest ATR-14 is ${last.atr14.toFixed(2)} (${fmt(last.atrPct ?? null, '%')} of close)${atrChangePct !== null ? `, changing ${atrChangePct >= 0 ? '+' : ''}${atrChangePct.toFixed(1)}% from first valid ATR` : ''}. Measures historical range magnitude without directional bias.`
          : 'At least 15 valid bars are required to compute ATR-14.',
      limitations: 'Measures absolute price range magnitude only (non-directional) and scales with price level.',
    },
  };

  return {
    datasetName,
    provenance,
    dateRangeLabel:
      validBars.length > 0
        ? `${validBars[0].timestamp.slice(0, 10)} → ${validBars[validBars.length - 1].timestamp.slice(0, 10)}`
        : 'No valid bars',
    totalBars: rawBars.length,
    validInputBars: validBars.length,
    skippedInvalidBars,
    series,
    indicators,
  };
}
