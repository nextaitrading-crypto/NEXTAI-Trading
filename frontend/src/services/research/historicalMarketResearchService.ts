import type { HistoricalBar } from '../../lib/historicalBacktest.ts';
import { computeIndicatorSnapshot } from './researchDatasetService.ts';

export type HistoricalTrendClass =
  | 'UPTREND_STRUCTURE'
  | 'DOWNTREND_STRUCTURE'
  | 'RANGE_BOUND_CONSOLIDATION'
  | 'INSUFFICIENT_DATA';

export interface HistoricalPriceBehavior {
  barCount: number;
  startTimestamp: string | null;
  endTimestamp: string | null;
  startClose: number;
  endClose: number;
  totalChangePct: number;
  periodHigh: number;
  periodHighTimestamp: string | null;
  periodLow: number;
  periodLowTimestamp: string | null;
  priceRangeAbs: number;
  priceRangePct: number;
  maxSingleBarGainPct: number;
  maxSingleBarDropPct: number;
  upBars: number;
  downBars: number;
  flatBars: number;
}

export interface HistoricalTrendAnalysis {
  classification: HistoricalTrendClass;
  methodology: string;
  pctClosesAboveEma20: number | null;
  supportingObservations: string[];
}

export interface VolumeBucket {
  label: string;
  count: number;
}

export interface HistoricalVolumePeriod {
  timestamp: string;
  volume: number;
  ratioToMedian: number;
  flag: 'UNUSUALLY_HIGH' | 'UNUSUALLY_LOW';
}

export interface HistoricalVolumeResearch {
  totalBars: number;
  positiveVolumeBars: number;
  zeroVolumeBars: number;
  missingVolumeBars: number;
  meanVolume: number | null;
  medianVolume: number | null;
  minPositiveVolume: number | null;
  maxVolume: number | null;
  highThresholdRatio: number;
  lowThresholdRatio: number;
  distributionBuckets: VolumeBucket[];
  unusualPeriods: HistoricalVolumePeriod[];
  methodologyNote: string;
}

export type HistoricalEventType =
  | 'LARGE_PRICE_GAIN'
  | 'LARGE_PRICE_DROP'
  | 'UNUSUAL_VOLUME_SURGE'
  | 'WIDE_INTRABAR_RANGE';

export interface HistoricalMarketEvent {
  id: string;
  timestamp: string;
  type: HistoricalEventType;
  observedValue: string;
  thresholdRule: string;
  summary: string;
}

export interface HistoricalMarketResearchReport {
  datasetName: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  dateRangeLabel: string;
  priceBehavior: HistoricalPriceBehavior;
  trendAnalysis: HistoricalTrendAnalysis;
  volumeResearch: HistoricalVolumeResearch;
  events: HistoricalMarketEvent[];
}

export function filterBarsByDateRange(
  bars: HistoricalBar[],
  startDate?: string,
  endDate?: string
): HistoricalBar[] {
  if (!startDate && !endDate) return bars;
  const startMs = startDate ? Date.parse(`${startDate}T00:00:00.000Z`) : -Infinity;
  const endMs = endDate ? Date.parse(`${endDate}T23:59:59.999Z`) : Infinity;
  return bars.filter((b) => {
    if (Number.isFinite(startMs) && b.epochMs < startMs) return false;
    if (Number.isFinite(endMs) && b.epochMs > endMs) return false;
    return true;
  });
}

function median(sorted: number[]): number | null {
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

const marketResearchCache = new WeakMap<HistoricalBar[], Map<string, HistoricalMarketResearchReport>>();

export function analyzeHistoricalMarketResearch(
  bars: HistoricalBar[],
  datasetName: string,
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
): HistoricalMarketResearchReport {
  const cacheKey = `${datasetName}\0${provenance}`;
  let byKey = marketResearchCache.get(bars);
  const cached = byKey?.get(cacheKey);
  if (cached) return cached;

  const result = computeHistoricalMarketResearch(bars, datasetName, provenance);
  if (!byKey) {
    byKey = new Map();
    marketResearchCache.set(bars, byKey);
  }
  byKey.set(cacheKey, result);
  return result;
}

function computeHistoricalMarketResearch(
  bars: HistoricalBar[],
  datasetName: string,
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV'
): HistoricalMarketResearchReport {
  if (bars.length === 0) {
    return {
      datasetName,
      provenance,
      dateRangeLabel: 'No bars in selected date range',
      priceBehavior: {
        barCount: 0,
        startTimestamp: null,
        endTimestamp: null,
        startClose: 0,
        endClose: 0,
        totalChangePct: 0,
        periodHigh: 0,
        periodHighTimestamp: null,
        periodLow: 0,
        periodLowTimestamp: null,
        priceRangeAbs: 0,
        priceRangePct: 0,
        maxSingleBarGainPct: 0,
        maxSingleBarDropPct: 0,
        upBars: 0,
        downBars: 0,
        flatBars: 0,
      },
      trendAnalysis: {
        classification: 'INSUFFICIENT_DATA',
        methodology:
          'Deterministic classification comparing total period return, EMA-20 vs EMA-50 alignment, and share of closes above EMA-20.',
        pctClosesAboveEma20: null,
        supportingObservations: ['No valid bars available in the selected range.'],
      },
      volumeResearch: {
        totalBars: 0,
        positiveVolumeBars: 0,
        zeroVolumeBars: 0,
        missingVolumeBars: 0,
        meanVolume: null,
        medianVolume: null,
        minPositiveVolume: null,
        maxVolume: null,
        highThresholdRatio: 2.5,
        lowThresholdRatio: 0.4,
        distributionBuckets: [],
        unusualPeriods: [],
        methodologyNote: 'No bars available for volume distribution.',
      },
      events: [],
    };
  }

  // 1. Price Behavior
  const startClose = bars[0].close;
  const endClose = bars[bars.length - 1].close;
  const totalChangePct = startClose > 0 ? ((endClose - startClose) / startClose) * 100 : 0;

  let periodHigh = -Infinity;
  let periodHighTimestamp: string | null = null;
  let periodLow = Infinity;
  let periodLowTimestamp: string | null = null;
  let maxSingleBarGainPct = 0;
  let maxSingleBarDropPct = 0;
  let upBars = 0;
  let downBars = 0;
  let flatBars = 0;

  const barReturns: Array<{ idx: number; retPct: number; rangePct: number }> = [];

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (b.high > periodHigh) {
      periodHigh = b.high;
      periodHighTimestamp = b.timestamp;
    }
    if (b.low < periodLow) {
      periodLow = b.low;
      periodLowTimestamp = b.timestamp;
    }
    if (b.close > b.open) upBars++;
    else if (b.close < b.open) downBars++;
    else flatBars++;

    const prevClose = i > 0 ? bars[i - 1].close : b.open;
    const retPct = prevClose > 0 ? ((b.close - prevClose) / prevClose) * 100 : 0;
    const rangePct = b.open > 0 ? ((b.high - b.low) / b.open) * 100 : 0;
    barReturns.push({ idx: i, retPct, rangePct });

    if (retPct > maxSingleBarGainPct) maxSingleBarGainPct = retPct;
    if (retPct < maxSingleBarDropPct) maxSingleBarDropPct = retPct;
  }

  const priceRangeAbs = periodHigh - periodLow;
  const priceRangePct = periodLow > 0 ? (priceRangeAbs / periodLow) * 100 : 0;

  // 2. Deterministic Trend Classification
  const indicators = computeIndicatorSnapshot(bars);
  let pctClosesAboveEma20: number | null = null;
  if (bars.length >= 20) {
    const k = 2 / 21;
    let ema = bars.slice(0, 20).reduce((s, b) => s + b.close, 0) / 20;
    let above = 0;
    let counted = 0;
    for (let i = 20; i < bars.length; i++) {
      ema = bars[i].close * k + ema * (1 - k);
      counted++;
      if (bars[i].close > ema) above++;
    }
    pctClosesAboveEma20 = counted > 0 ? (above / counted) * 100 : null;
  }

  let classification: HistoricalTrendClass = 'RANGE_BOUND_CONSOLIDATION';
  if (bars.length < 20) {
    classification = 'INSUFFICIENT_DATA';
  } else if (
    totalChangePct >= 2.0 &&
    (indicators.trendBias === 'BULLISH_ALIGNMENT' || (pctClosesAboveEma20 ?? 0) >= 55)
  ) {
    classification = 'UPTREND_STRUCTURE';
  } else if (
    totalChangePct <= -2.0 &&
    (indicators.trendBias === 'BEARISH_ALIGNMENT' || (pctClosesAboveEma20 ?? 100) <= 45)
  ) {
    classification = 'DOWNTREND_STRUCTURE';
  }

  const supportingObservations: string[] = [
    `Period return: ${totalChangePct >= 0 ? '+' : ''}${totalChangePct.toFixed(2)}% across ${bars.length} bars.`,
    `Bar direction mix: ${upBars} up, ${downBars} down, ${flatBars} flat.`,
  ];
  if (indicators.emaSpreadPct !== null) {
    supportingObservations.push(
      `EMA-20 vs EMA-50 spread: ${indicators.emaSpreadPct >= 0 ? '+' : ''}${indicators.emaSpreadPct.toFixed(2)}% (${indicators.trendBias}).`
    );
  }
  if (pctClosesAboveEma20 !== null) {
    supportingObservations.push(
      `${pctClosesAboveEma20.toFixed(1)}% of post-warmup closes settled above EMA-20.`
    );
  }

  // 3. Historical Volume Research (distinguish missing vs zero vs positive)
  let positiveVolumeBars = 0;
  let zeroVolumeBars = 0;
  let missingVolumeBars = 0;
  const positiveVols: number[] = [];

  for (const b of bars) {
    if (!Number.isFinite(b.volume) || b.volume < 0) {
      missingVolumeBars++;
    } else if (b.volume === 0) {
      zeroVolumeBars++;
    } else {
      positiveVolumeBars++;
      positiveVols.push(b.volume);
    }
  }

  const sortedPos = [...positiveVols].sort((a, b) => a - b);
  const medianVol = median(sortedPos);
  const meanVol =
    positiveVols.length > 0 ? positiveVols.reduce((s, v) => s + v, 0) / positiveVols.length : null;
  const minPosVol = sortedPos.length > 0 ? sortedPos[0] : null;
  const maxVol = sortedPos.length > 0 ? sortedPos[sortedPos.length - 1] : null;

  const highThresholdRatio = 2.5;
  const lowThresholdRatio = 0.4;
  const unusualPeriods: HistoricalVolumePeriod[] = [];

  let lowCount = 0;
  let normalCount = 0;
  let elevatedCount = 0;
  let spikeCount = 0;

  if (medianVol !== null && medianVol > 0) {
    for (const b of bars) {
      if (!Number.isFinite(b.volume) || b.volume <= 0) continue;
      const ratio = b.volume / medianVol;
      if (ratio < 0.5) lowCount++;
      else if (ratio <= 1.5) normalCount++;
      else if (ratio <= 2.5) elevatedCount++;
      else spikeCount++;

      if (ratio >= highThresholdRatio) {
        unusualPeriods.push({
          timestamp: b.timestamp,
          volume: b.volume,
          ratioToMedian: ratio,
          flag: 'UNUSUALLY_HIGH',
        });
      } else if (ratio <= lowThresholdRatio) {
        unusualPeriods.push({
          timestamp: b.timestamp,
          volume: b.volume,
          ratioToMedian: ratio,
          flag: 'UNUSUALLY_LOW',
        });
      }
    }
  }

  // 4. Historical Event Analysis (strictly observed thresholds, no external news claims)
  const events: HistoricalMarketEvent[] = [];
  const sortedRanges = [...barReturns.map((r) => r.rangePct)].sort((a, b) => a - b);
  const medianRangePct = median(sortedRanges) ?? 0;

  for (const r of barReturns) {
    const b = bars[r.idx];
    if (r.retPct >= 2.0) {
      events.push({
        id: `evt-gain-${r.idx}`,
        timestamp: b.timestamp,
        type: 'LARGE_PRICE_GAIN',
        observedValue: `+${r.retPct.toFixed(2)}%`,
        thresholdRule: 'Bar close-to-close gain >= +2.00%',
        summary: `Observed single-bar advance of +${r.retPct.toFixed(2)}% (close ${b.close.toFixed(2)}).`,
      });
    } else if (r.retPct <= -2.0) {
      events.push({
        id: `evt-drop-${r.idx}`,
        timestamp: b.timestamp,
        type: 'LARGE_PRICE_DROP',
        observedValue: `${r.retPct.toFixed(2)}%`,
        thresholdRule: 'Bar close-to-close decline <= -2.00%',
        summary: `Observed single-bar decline of ${r.retPct.toFixed(2)}% (close ${b.close.toFixed(2)}).`,
      });
    }

    if (medianVol !== null && medianVol > 0 && b.volume >= medianVol * highThresholdRatio) {
      const ratio = b.volume / medianVol;
      events.push({
        id: `evt-vol-${r.idx}`,
        timestamp: b.timestamp,
        type: 'UNUSUAL_VOLUME_SURGE',
        observedValue: `${b.volume.toLocaleString()} (${ratio.toFixed(2)}x median)`,
        thresholdRule: `Volume >= ${highThresholdRatio}x median positive volume (${Math.round(medianVol).toLocaleString()})`,
        summary: `Observed volume surge ${ratio.toFixed(2)}x above median positive volume.`,
      });
    }

    if (medianRangePct > 0 && r.rangePct >= Math.max(2.5, medianRangePct * 2.5)) {
      events.push({
        id: `evt-rng-${r.idx}`,
        timestamp: b.timestamp,
        type: 'WIDE_INTRABAR_RANGE',
        observedValue: `${r.rangePct.toFixed(2)}%`,
        thresholdRule: `Intrabar (H-L)/O >= max(2.50%, 2.5x median range ${medianRangePct.toFixed(2)}%)`,
        summary: `Wide intrabar high-low range of ${r.rangePct.toFixed(2)}%.`,
      });
    }
  }

  return {
    datasetName,
    provenance,
    dateRangeLabel: `${bars[0].timestamp.slice(0, 10)} → ${bars[bars.length - 1].timestamp.slice(0, 10)}`,
    priceBehavior: {
      barCount: bars.length,
      startTimestamp: bars[0].timestamp,
      endTimestamp: bars[bars.length - 1].timestamp,
      startClose,
      endClose,
      totalChangePct,
      periodHigh,
      periodHighTimestamp,
      periodLow,
      periodLowTimestamp,
      priceRangeAbs,
      priceRangePct,
      maxSingleBarGainPct,
      maxSingleBarDropPct,
      upBars,
      downBars,
      flatBars,
    },
    trendAnalysis: {
      classification,
      methodology:
        'Deterministic historical rule: compares total period return (>= +2% / <= -2%), EMA-20 vs EMA-50 alignment, and share of closes above EMA-20. Backward-looking only; does not predict future price action.',
      pctClosesAboveEma20,
      supportingObservations,
    },
    volumeResearch: {
      totalBars: bars.length,
      positiveVolumeBars,
      zeroVolumeBars,
      missingVolumeBars,
      meanVolume: meanVol,
      medianVolume: medianVol,
      minPositiveVolume: minPosVol,
      maxVolume: maxVol,
      highThresholdRatio,
      lowThresholdRatio,
      distributionBuckets: [
        { label: '< 0.5x Med (Low)', count: lowCount },
        { label: '0.5x–1.5x (Normal)', count: normalCount },
        { label: '1.5x–2.5x (Elevated)', count: elevatedCount },
        { label: '> 2.5x (Spike)', count: spikeCount },
      ],
      unusualPeriods: unusualPeriods.slice(0, 20),
      methodologyNote:
        'Missing/negative volume records are counted separately from zero-volume bars (volume === 0). Positive volume ratios are evaluated against the median of positive-volume bars.',
    },
    events: events.slice(0, 40),
  };
}
