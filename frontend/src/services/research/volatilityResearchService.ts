import type { HistoricalBar } from '../../lib/historicalBacktest.ts';

export type VolatilityRegimeLabel = 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME' | 'INSUFFICIENT_DATA';

export interface VolatilitySeriesEntry {
  timestamp: string;
  close: number;
  logReturnPct: number | null;
  rolling20Pct: number | null;
  rolling30Pct: number | null;
  rolling60Pct: number | null;
  drawdownPct: number;
  intrabarRangePct: number;
}

export interface DrawdownEpisode {
  peakTimestamp: string;
  troughTimestamp: string;
  recoveryTimestamp: string | null;
  maxDropPct: number;
  barsToTrough: number;
  barsToRecover: number | null;
}

export interface VolatilityDistributionBin {
  label: string;
  count: number;
}

export interface HistoricalRiskEvent {
  id: string;
  timestamp: string;
  type: 'VOLATILITY_EXPANSION' | 'LARGE_BAR_MOVE' | 'DRAWDOWN_MILESTONE';
  observedValue: string;
  thresholdRule: string;
}

export interface VolatilityResearchReport {
  datasetName: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  dateRangeLabel: string;
  totalBars: number;
  validInputBars: number;
  skippedInvalidBars: number;
  closeToClosePerBarPct: number | null;
  closeToCloseAnnualizedPct: number | null;
  parkinsonAnnualizedPct: number | null;
  latestRolling20Pct: number | null;
  latestRolling30Pct: number | null;
  latestRolling60Pct: number | null;
  volatilityPercentile: number | null;
  regime: VolatilityRegimeLabel;
  regimeThresholdNote: string;
  maxDrawdownPct: number;
  maxDrawdownPeakTimestamp: string | null;
  maxDrawdownTroughTimestamp: string | null;
  drawdownEpisodes: DrawdownEpisode[];
  largestGain: { timestamp: string; pct: number } | null;
  largestDrop: { timestamp: string; pct: number } | null;
  volatilityChangePct: number | null;
  rangeExpansionNote: string;
  distributionBins: VolatilityDistributionBin[];
  riskEvents: HistoricalRiskEvent[];
  series: VolatilitySeriesEntry[];
  formulasAndAssumptions: string[];
  limitations: string[];
}

function sampleStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(Math.max(0, variance));
}

function computeRollingAnnualizedVol(
  logReturns: Array<number | null>,
  window: number
): Array<number | null> {
  const n = logReturns.length;
  const out: Array<number | null> = new Array(n).fill(null);
  if (window < 2 || n <= window) return out;
  const scale = Math.sqrt(252) * 100;

  let sum = 0;
  let sumSq = 0;
  let validCount = 0;

  for (let i = 0; i < n; i++) {
    const r = logReturns[i];
    if (r !== null && Number.isFinite(r)) {
      sum += r;
      sumSq += r * r;
      validCount++;
    }
    if (i >= window) {
      const old = logReturns[i - window];
      if (old !== null && Number.isFinite(old)) {
        sum -= old;
        sumSq -= old * old;
        validCount--;
      }
    }
    if (i >= window && validCount === window) {
      const mean = sum / window;
      const variance = Math.max(0, (sumSq - sum * mean) / (window - 1));
      out[i] = Math.sqrt(variance) * scale;
    }
  }
  return out;
}

const volatilityResearchCache = new WeakMap<HistoricalBar[], Map<string, VolatilityResearchReport>>();

export function analyzeVolatilityResearch(
  rawBars: HistoricalBar[],
  datasetName: string,
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
): VolatilityResearchReport {
  const cacheKey = `${datasetName}\0${provenance}`;
  let byKey = volatilityResearchCache.get(rawBars);
  const cached = byKey?.get(cacheKey);
  if (cached) return cached;

  const result = computeVolatilityResearch(rawBars, datasetName, provenance);
  if (!byKey) {
    byKey = new Map();
    volatilityResearchCache.set(rawBars, byKey);
  }
  byKey.set(cacheKey, result);
  return result;
}

function computeVolatilityResearch(
  rawBars: HistoricalBar[],
  datasetName: string,
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
): VolatilityResearchReport {
  const validBars = rawBars.filter(
    (b) =>
      b &&
      Number.isFinite(b.open) &&
      Number.isFinite(b.high) &&
      Number.isFinite(b.low) &&
      Number.isFinite(b.close) &&
      b.open > 0 &&
      b.high >= b.low &&
      b.low > 0 &&
      b.close > 0
  );
  const skippedInvalidBars = rawBars.length - validBars.length;

  const formulasAndAssumptions = [
    'Close-to-Close Volatility: Sample standard deviation of log returns r_i = ln(C_i / C_{i-1}), annualized by sqrt(252).',
    'Rolling Volatility (20, 30, 60): Trailing window sample std dev of log returns × sqrt(252) × 100%.',
    'Parkinson Range Volatility: sqrt((1 / (4 × N × ln(2))) × sum(ln(H_i / L_i)^2)) × sqrt(252) × 100%.',
    'Regime Classification: Dataset-relative percentile of latest 20-bar rolling vol (<25% LOW, 25–75% MODERATE, 75–90% HIGH, >=90% EXTREME).',
  ];

  const limitations = [
    'Annualization uses 252 trading periods/year as a standard educational convention; intraday datasets scale identically per bar.',
    'Parkinson volatility assumes continuous price paths and does not capture overnight or session-open gaps.',
    'Dataset-relative percentiles and regimes describe historical dispersion within the selected sample only — not future volatility forecasts.',
    'Strict READ_ONLY_EDUCATIONAL mode: no trading signals, position sizing advice, or live feeds.',
  ];

  if (validBars.length === 0) {
    return {
      datasetName,
      provenance,
      dateRangeLabel: 'No valid bars',
      totalBars: rawBars.length,
      validInputBars: 0,
      skippedInvalidBars,
      closeToClosePerBarPct: null,
      closeToCloseAnnualizedPct: null,
      parkinsonAnnualizedPct: null,
      latestRolling20Pct: null,
      latestRolling30Pct: null,
      latestRolling60Pct: null,
      volatilityPercentile: null,
      regime: 'INSUFFICIENT_DATA',
      regimeThresholdNote: 'No valid bars available.',
      maxDrawdownPct: 0,
      maxDrawdownPeakTimestamp: null,
      maxDrawdownTroughTimestamp: null,
      drawdownEpisodes: [],
      largestGain: null,
      largestDrop: null,
      volatilityChangePct: null,
      rangeExpansionNote: 'Insufficient bars for range comparison.',
      distributionBins: [],
      riskEvents: [],
      series: [],
      formulasAndAssumptions,
      limitations,
    };
  }

  // Log returns & intrabar ranges & drawdowns
  const logReturns: Array<number | null> = new Array(validBars.length).fill(null);
  const simpleReturns: Array<{ timestamp: string; pct: number }> = [];
  const drawdowns: number[] = new Array(validBars.length).fill(0);
  const intrabarRanges: number[] = new Array(validBars.length).fill(0);

  let peakClose = validBars[0].close;
  let peakIdx = 0;
  let maxDrawdownPct = 0;
  let maxDdPeakTs: string | null = validBars[0].timestamp;
  let maxDdTroughTs: string | null = validBars[0].timestamp;

  const episodes: DrawdownEpisode[] = [];
  let inEpisode = false;
  let epPeakIdx = 0;
  let epTroughIdx = 0;
  let epMaxDrop = 0;

  let parkinsonSumSq = 0;

  for (let i = 0; i < validBars.length; i++) {
    const b = validBars[i];
    const hlLog = Math.log(b.high / b.low);
    parkinsonSumSq += hlLog * hlLog;
    intrabarRanges[i] = ((b.high - b.low) / b.open) * 100;

    if (i > 0) {
      const prevClose = validBars[i - 1].close;
      logReturns[i] = Math.log(b.close / prevClose);
      const pct = ((b.close - prevClose) / prevClose) * 100;
      simpleReturns.push({ timestamp: b.timestamp, pct });
    }

    if (b.close >= peakClose) {
      if (inEpisode && epMaxDrop <= -0.5) {
        episodes.push({
          peakTimestamp: validBars[epPeakIdx].timestamp,
          troughTimestamp: validBars[epTroughIdx].timestamp,
          recoveryTimestamp: b.timestamp,
          maxDropPct: epMaxDrop,
          barsToTrough: epTroughIdx - epPeakIdx,
          barsToRecover: i - epTroughIdx,
        });
      }
      inEpisode = false;
      peakClose = b.close;
      peakIdx = i;
    } else {
      const dd = ((b.close - peakClose) / peakClose) * 100;
      drawdowns[i] = dd;
      if (!inEpisode) {
        inEpisode = true;
        epPeakIdx = peakIdx;
        epTroughIdx = i;
        epMaxDrop = dd;
      } else if (dd < epMaxDrop) {
        epMaxDrop = dd;
        epTroughIdx = i;
      }

      if (dd < maxDrawdownPct) {
        maxDrawdownPct = dd;
        maxDdPeakTs = validBars[peakIdx].timestamp;
        maxDdTroughTs = b.timestamp;
      }
    }
  }

  if (inEpisode && epMaxDrop <= -0.5) {
    episodes.push({
      peakTimestamp: validBars[epPeakIdx].timestamp,
      troughTimestamp: validBars[epTroughIdx].timestamp,
      recoveryTimestamp: null,
      maxDropPct: epMaxDrop,
      barsToTrough: epTroughIdx - epPeakIdx,
      barsToRecover: null,
    });
  }

  const validLogReturns = logReturns.filter((r): r is number => r !== null);
  const closeToClosePerBarPct =
    validLogReturns.length >= 2 ? sampleStdDev(validLogReturns) * 100 : null;
  const closeToCloseAnnualizedPct =
    closeToClosePerBarPct !== null ? closeToClosePerBarPct * Math.sqrt(252) : null;

  const parkinsonPerBar = Math.sqrt(parkinsonSumSq / (4 * validBars.length * Math.LN2));
  const parkinsonAnnualizedPct = parkinsonPerBar * Math.sqrt(252) * 100;

  const r20 = computeRollingAnnualizedVol(logReturns, 20);
  const r30 = computeRollingAnnualizedVol(logReturns, 30);
  const r60 = computeRollingAnnualizedVol(logReturns, 60);

  const validR20 = r20.filter((v): v is number => v !== null);
  const validR30 = r30.filter((v): v is number => v !== null);
  const validR60 = r60.filter((v): v is number => v !== null);

  const latestRolling20Pct = validR20.length > 0 ? validR20[validR20.length - 1] : null;
  const latestRolling30Pct = validR30.length > 0 ? validR30[validR30.length - 1] : null;
  const latestRolling60Pct = validR60.length > 0 ? validR60[validR60.length - 1] : null;

  let volatilityPercentile: number | null = null;
  let regime: VolatilityRegimeLabel = 'INSUFFICIENT_DATA';
  let regimeThresholdNote = 'Requires at least 21 valid bars for 20-bar rolling volatility percentile.';

  if (latestRolling20Pct !== null && validR20.length > 0) {
    const leCount = validR20.filter((v) => v <= latestRolling20Pct).length;
    volatilityPercentile = (leCount / validR20.length) * 100;
    if (latestRolling20Pct === 0 || volatilityPercentile < 25) regime = 'LOW';
    else if (volatilityPercentile < 75) regime = 'MODERATE';
    else if (volatilityPercentile < 90) regime = 'HIGH';
    else regime = 'EXTREME';

    regimeThresholdNote = `Latest 20-bar vol (${latestRolling20Pct.toFixed(2)}%) ranks at ${volatilityPercentile.toFixed(1)}th percentile within ${validR20.length} rolling windows.`;
  }

  const volatilityChangePct =
    validR20.length >= 2 && validR20[0] > 0 && latestRolling20Pct !== null
      ? ((latestRolling20Pct - validR20[0]) / validR20[0]) * 100
      : null;

  // Range expansion / contraction (last 20 bars vs earlier bars)
  let rangeExpansionNote = 'Insufficient bars (<40) to compare recent vs prior intrabar range.';
  if (intrabarRanges.length >= 40) {
    const recentMean =
      intrabarRanges.slice(-20).reduce((s, v) => s + v, 0) / 20;
    const priorSlice = intrabarRanges.slice(0, intrabarRanges.length - 20);
    const priorMean = priorSlice.reduce((s, v) => s + v, 0) / priorSlice.length;
    const deltaPct = priorMean > 0 ? ((recentMean - priorMean) / priorMean) * 100 : 0;
    rangeExpansionNote =
      deltaPct >= 10
        ? `Range expansion: recent 20-bar avg range (${recentMean.toFixed(2)}%) is +${deltaPct.toFixed(1)}% above prior mean (${priorMean.toFixed(2)}%).`
        : deltaPct <= -10
        ? `Range contraction: recent 20-bar avg range (${recentMean.toFixed(2)}%) is ${deltaPct.toFixed(1)}% below prior mean (${priorMean.toFixed(2)}%).`
        : `Stable range: recent 20-bar avg range (${recentMean.toFixed(2)}%) is within 10% of prior mean (${priorMean.toFixed(2)}%).`;
  }

  // Largest movements
  let largestGain: { timestamp: string; pct: number } | null = null;
  let largestDrop: { timestamp: string; pct: number } | null = null;
  for (const sr of simpleReturns) {
    if (!largestGain || sr.pct > largestGain.pct) largestGain = sr;
    if (!largestDrop || sr.pct < largestDrop.pct) largestDrop = sr;
  }

  // Volatility distribution bins
  const distributionBins: VolatilityDistributionBin[] = [];
  if (validR20.length > 0) {
    const minV = Math.min(...validR20);
    const maxV = Math.max(...validR20);
    if (maxV === minV) {
      distributionBins.push({ label: `${minV.toFixed(2)}%`, count: validR20.length });
    } else {
      const binCount = 4;
      const step = (maxV - minV) / binCount;
      for (let b = 0; b < binCount; b++) {
        const lo = minV + b * step;
        const hi = b === binCount - 1 ? maxV + 1e-9 : minV + (b + 1) * step;
        const count = validR20.filter((v) => v >= lo && v < hi).length;
        distributionBins.push({
          label: `${lo.toFixed(1)}–${(minV + (b + 1) * step).toFixed(1)}%`,
          count,
        });
      }
    }
  }

  // Historical risk events
  const riskEvents: HistoricalRiskEvent[] = [];
  const sortedR20 = [...validR20].sort((a, b) => a - b);
  const p75Vol = sortedR20.length > 0 ? sortedR20[Math.floor(sortedR20.length * 0.75)] : null;

  for (let i = 0; i < validBars.length; i++) {
    const v20 = r20[i];
    if (v20 !== null && p75Vol !== null && p75Vol > 0 && v20 >= p75Vol && (i === 0 || (r20[i - 1] ?? 0) < p75Vol)) {
      riskEvents.push({
        id: `vol-exp-${i}`,
        timestamp: validBars[i].timestamp,
        type: 'VOLATILITY_EXPANSION',
        observedValue: `${v20.toFixed(2)}%`,
        thresholdRule: `20-bar rolling vol crossed >= 75th dataset percentile (${p75Vol.toFixed(2)}%)`,
      });
    }
    if (i > 0) {
      const pct = ((validBars[i].close - validBars[i - 1].close) / validBars[i - 1].close) * 100;
      if (Math.abs(pct) >= 2.0) {
        riskEvents.push({
          id: `move-${i}`,
          timestamp: validBars[i].timestamp,
          type: 'LARGE_BAR_MOVE',
          observedValue: `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
          thresholdRule: 'Single-bar close move >= 2.00% magnitude',
        });
      }
    }
  }

  for (const ep of episodes) {
    if (ep.maxDropPct <= -2.0) {
      riskEvents.push({
        id: `dd-${ep.troughTimestamp}`,
        timestamp: ep.troughTimestamp,
        type: 'DRAWDOWN_MILESTONE',
        observedValue: `${ep.maxDropPct.toFixed(2)}%`,
        thresholdRule: 'Peak-to-trough drawdown <= -2.00%',
      });
    }
  }

  riskEvents.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const series: VolatilitySeriesEntry[] = validBars.map((b, i) => ({
    timestamp: b.timestamp,
    close: b.close,
    logReturnPct: logReturns[i] !== null ? (logReturns[i] as number) * 100 : null,
    rolling20Pct: r20[i],
    rolling30Pct: r30[i],
    rolling60Pct: r60[i],
    drawdownPct: drawdowns[i],
    intrabarRangePct: intrabarRanges[i],
  }));

  return {
    datasetName,
    provenance,
    dateRangeLabel: `${validBars[0].timestamp.slice(0, 10)} → ${validBars[validBars.length - 1].timestamp.slice(0, 10)}`,
    totalBars: rawBars.length,
    validInputBars: validBars.length,
    skippedInvalidBars,
    closeToClosePerBarPct,
    closeToCloseAnnualizedPct,
    parkinsonAnnualizedPct,
    latestRolling20Pct,
    latestRolling30Pct,
    latestRolling60Pct,
    volatilityPercentile,
    regime,
    regimeThresholdNote,
    maxDrawdownPct,
    maxDrawdownPeakTimestamp: maxDdPeakTs,
    maxDrawdownTroughTimestamp: maxDdTroughTs,
    drawdownEpisodes: episodes.slice(0, 10),
    largestGain,
    largestDrop,
    volatilityChangePct,
    rangeExpansionNote,
    distributionBins,
    riskEvents: riskEvents.slice(0, 30),
    series,
    formulasAndAssumptions,
    limitations,
  };
}
