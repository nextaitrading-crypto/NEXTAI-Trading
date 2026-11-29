import { Candle } from '../types';

export interface IndicatorConfig {
  // Trend
  ema9: boolean;
  ema20: boolean;
  ema50: boolean;
  ema100: boolean;
  ema200: boolean;
  sma20: boolean;
  sma50: boolean;
  supertrend: boolean;
  ichimoku: boolean;
  parabolicSar: boolean;

  // Volatility
  bollingerBands: boolean;
  keltnerChannels: boolean;
  donchianChannels: boolean;

  // Volume
  vwap: boolean;
  volumeProfile: boolean;

  // Market Structure
  pivotPoints: boolean;
  fibonacciRetracement: boolean;
  prevDayWeekLevels: boolean;

  // Oscillators (Separate Panes)
  showRsiPane: boolean;
  showMacdPane: boolean;
}

export const defaultIndicatorConfig: IndicatorConfig = {
  ema9: true,
  ema20: true,
  ema50: false,
  ema100: false,
  ema200: false,
  sma20: false,
  sma50: false,
  supertrend: true,
  ichimoku: false,
  parabolicSar: false,

  bollingerBands: true,
  keltnerChannels: false,
  donchianChannels: false,

  vwap: true,
  volumeProfile: true,

  pivotPoints: true,
  fibonacciRetracement: false,
  prevDayWeekLevels: true,

  showRsiPane: true,
  showMacdPane: true,
};

export interface IndicatorPoint {
  time: any; // Unix timestamp in seconds
  value: number;
  color?: string;
}

const getSec = (c: Candle): number => Math.floor(new Date(c.timestamp).getTime() / 1000);

// ----------------------------------------------------------------------------
// EMA (Exponential Moving Average)
// ----------------------------------------------------------------------------
export function calculateEMA(data: Candle[], period: number): IndicatorPoint[] {
  if (!data || data.length < period) return [];
  const k = 2 / (period + 1);
  const result: IndicatorPoint[] = [];

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i].close;
  }
  let ema = sum / period;
  result.push({ time: getSec(data[period - 1]), value: round2(ema) });

  for (let i = period; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
    result.push({ time: getSec(data[i]), value: round2(ema) });
  }
  return result;
}

// ----------------------------------------------------------------------------
// SMA (Simple Moving Average)
// ----------------------------------------------------------------------------
export function calculateSMA(data: Candle[], period: number): IndicatorPoint[] {
  if (!data || data.length < period) return [];
  const result: IndicatorPoint[] = [];

  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j].close;
    }
    result.push({ time: getSec(data[i]), value: round2(sum / period) });
  }
  return result;
}

// ----------------------------------------------------------------------------
// ATR (Average True Range)
// ----------------------------------------------------------------------------
export function calculateATR(data: Candle[], period: number = 14): number[] {
  const atrs: number[] = [];
  if (!data || data.length < 2) return atrs;

  const trs: number[] = [data[0].high - data[0].low];
  for (let i = 1; i < data.length; i++) {
    const hl = data[i].high - data[i].low;
    const hpc = Math.abs(data[i].high - data[i - 1].close);
    const lpc = Math.abs(data[i].low - data[i - 1].close);
    trs.push(Math.max(hl, hpc, lpc));
  }

  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  atrs.push(atr);

  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    atrs.push(atr);
  }
  return atrs;
}

// ----------------------------------------------------------------------------
// Supertrend
// ----------------------------------------------------------------------------
export function calculateSupertrend(data: Candle[], period: number = 10, multiplier: number = 3.0): IndicatorPoint[] {
  if (!data || data.length < period) return [];
  const atrs = calculateATR(data, period);
  const result: IndicatorPoint[] = [];

  let prevUpper = 0;
  let prevLower = 0;
  let prevTrend = 1;

  for (let i = 0; i < atrs.length; i++) {
    const candleIdx = i + period - 1;
    const candle = data[candleIdx];
    const atr = atrs[i];
    const hl2 = (candle.high + candle.low) / 2;

    const basicUpper = hl2 + multiplier * atr;
    const basicLower = hl2 - multiplier * atr;

    const finalUpper = i === 0 ? basicUpper : (basicUpper < prevUpper || data[candleIdx - 1].close > prevUpper ? basicUpper : prevUpper);
    const finalLower = i === 0 ? basicLower : (basicLower > prevLower || data[candleIdx - 1].close < prevLower ? basicLower : prevLower);

    let trend = prevTrend;
    if (candle.close > prevUpper) trend = 1;
    else if (candle.close < prevLower) trend = -1;

    prevUpper = finalUpper;
    prevLower = finalLower;
    prevTrend = trend;

    result.push({
      time: getSec(candle),
      value: round2(trend === 1 ? finalLower : finalUpper),
      color: trend === 1 ? '#10B981' : '#EF4444'
    });
  }
  return result;
}

// ----------------------------------------------------------------------------
// Bollinger Bands (20, 2.0)
// ----------------------------------------------------------------------------
export function calculateBollingerBands(data: Candle[], period: number = 20, stdDev: number = 2.0) {
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];

  if (!data || data.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += data[j].close;
    const mean = sum / period;

    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) variance += Math.pow(data[j].close - mean, 2);
    const sd = Math.sqrt(variance / period);

    const t = getSec(data[i]);
    middle.push({ time: t, value: round2(mean) });
    upper.push({ time: t, value: round2(mean + stdDev * sd) });
    lower.push({ time: t, value: round2(mean - stdDev * sd) });
  }

  return { upper, middle, lower };
}

// ----------------------------------------------------------------------------
// VWAP (Volume Weighted Average Price)
// ----------------------------------------------------------------------------
export function calculateVWAP(data: Candle[]): IndicatorPoint[] {
  if (!data || data.length === 0) return [];
  let cumVol = 0;
  let cumTypVol = 0;
  const result: IndicatorPoint[] = [];

  for (let i = 0; i < data.length; i++) {
    const typical = (data[i].high + data[i].low + data[i].close) / 3;
    cumVol += data[i].volume;
    cumTypVol += typical * data[i].volume;
    result.push({
      time: getSec(data[i]),
      value: round2(cumVol > 0 ? cumTypVol / cumVol : data[i].close)
    });
  }
  return result;
}

// ----------------------------------------------------------------------------
// RSI (Relative Strength Index)
// ----------------------------------------------------------------------------
export function calculateRSI(data: Candle[], period: number = 14): IndicatorPoint[] {
  if (!data || data.length < period + 1) return [];
  const result: IndicatorPoint[] = [];

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = data[i].close - data[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  let rs = avgGain / (avgLoss || 1e-10);
  let rsi = 100 - 100 / (1 + rs);
  result.push({ time: getSec(data[period]), value: round2(rsi) });

  for (let i = period + 1; i < data.length; i++) {
    const diff = data[i].close - data[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    rs = avgGain / (avgLoss || 1e-10);
    rsi = 100 - 100 / (1 + rs);
    result.push({ time: getSec(data[i]), value: round2(rsi) });
  }
  return result;
}

// ----------------------------------------------------------------------------
// MACD (Moving Average Convergence Divergence)
// ----------------------------------------------------------------------------
export function calculateMACD(data: Candle[], fast: number = 12, slow: number = 26, signalPeriod: number = 9) {
  if (!data || data.length < slow + signalPeriod) {
    return { macd: [], signal: [], hist: [] };
  }

  const emaFast = calculateEMA(data, fast);
  const emaSlow = calculateEMA(data, slow);

  const macdMap = new Map<number, number>();
  emaSlow.forEach((s) => {
    const f = emaFast.find((item) => item.time === s.time);
    if (f) macdMap.set(s.time, f.value - s.value);
  });

  const macdSeries: IndicatorPoint[] = [];
  macdMap.forEach((val, time) => macdSeries.push({ time, value: round2(val) }));

  // Signal EMA of MACD
  const k = 2 / (signalPeriod + 1);
  const signalSeries: IndicatorPoint[] = [];
  const histSeries: IndicatorPoint[] = [];

  if (macdSeries.length >= signalPeriod) {
    let sum = 0;
    for (let i = 0; i < signalPeriod; i++) sum += macdSeries[i].value;
    let sig = sum / signalPeriod;
    signalSeries.push({ time: macdSeries[signalPeriod - 1].time, value: round2(sig) });

    for (let i = signalPeriod; i < macdSeries.length; i++) {
      sig = macdSeries[i].value * k + sig * (1 - k);
      const hist = macdSeries[i].value - sig;
      signalSeries.push({ time: macdSeries[i].time, value: round2(sig) });
      histSeries.push({
        time: macdSeries[i].time,
        value: round2(hist),
        color: hist >= 0 ? '#10B981' : '#EF4444'
      });
    }
  }

  return { macd: macdSeries, signal: signalSeries, hist: histSeries };
}

// ----------------------------------------------------------------------------
// Volume Profile
// ----------------------------------------------------------------------------
export function calculateVolumeProfile(data: Candle[], binsCount: number = 15) {
  if (!data || data.length === 0) return { poc: 0, vah: 0, val: 0, bins: [] };

  let minP = Infinity;
  let maxP = -Infinity;
  data.forEach((c) => {
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
  });

  const step = (maxP - minP) / binsCount || 1;
  const bins = new Array(binsCount).fill(0);

  data.forEach((c) => {
    const idx = Math.min(binsCount - 1, Math.floor((c.close - minP) / step));
    bins[idx] += c.volume;
  });

  let maxVol = 0;
  let maxIdx = 0;
  let totalVol = 0;
  bins.forEach((v, i) => {
    totalVol += v;
    if (v > maxVol) {
      maxVol = v;
      maxIdx = i;
    }
  });

  const poc = minP + (maxIdx + 0.5) * step;
  return {
    poc: round2(poc),
    vah: round2(poc + step * 2.5),
    val: round2(poc - step * 2.5),
    bins: bins.map((v, i) => ({
      priceLow: round2(minP + i * step),
      priceHigh: round2(minP + (i + 1) * step),
      volume: v,
      isPoc: i === maxIdx
    }))
  };
}

// ----------------------------------------------------------------------------
// Pivot Points (Classic Standard)
// ----------------------------------------------------------------------------
export function calculatePivotPoints(high: number, low: number, close: number) {
  const pp = (high + low + close) / 3;
  return {
    pp: round2(pp),
    r1: round2(2 * pp - low),
    s1: round2(2 * pp - high),
    r2: round2(pp + (high - low)),
    s2: round2(pp - (high - low)),
    r3: round2(high + 2 * (pp - low)),
    s3: round2(low - 2 * (high - pp))
  };
}

// ----------------------------------------------------------------------------
// Fibonacci Retracements
// ----------------------------------------------------------------------------
export function calculateFibonacci(high: number, low: number) {
  const diff = high - low;
  return {
    level0: round2(low),
    level236: round2(low + 0.236 * diff),
    level382: round2(low + 0.382 * diff),
    level500: round2(low + 0.500 * diff),
    level618: round2(low + 0.618 * diff),
    level786: round2(low + 0.786 * diff),
    level1000: round2(high)
  };
}

function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}
