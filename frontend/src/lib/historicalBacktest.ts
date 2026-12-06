import type { Candle } from '../types';

export interface HistoricalBar {
  timestamp: string;
  epochMs: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface DatasetQualityReport {
  datasetName: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  isValid: boolean;
  totalRows: number;
  validRows: number;
  duplicateCount: number;
  invalidRowCount: number;
  missingValueCount: number;
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  errors: string[];
  warnings: string[];
}

export interface ParsedHistoricalDataset {
  bars: HistoricalBar[];
  quality: DatasetQualityReport;
}

export type EducationalStrategyId = 'EMA_CROSSOVER' | 'RSI_MEAN_REVERSION' | 'BREAKOUT_20D';

export interface EducationalBacktestConfig {
  strategy: EducationalStrategyId;
  initialCapital: number;
  stopLossPct: number;
  targetPct: number;
  transactionCostBps: number;
  slippageBps: number;
  startDate?: string;
  endDate?: string;
}

export interface HypotheticalTrade {
  tradeNum: number;
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  qty: number;
  grossPnl: number;
  costs: number;
  netPnl: number;
  returnPct: number;
  exitReason: 'TARGET' | 'STOP_LOSS' | 'SIGNAL_EXIT' | 'END_OF_RANGE';
}

export interface ReturnBucket {
  label: string;
  count: number;
}

export interface EducationalBacktestOutput {
  equityCurve: Array<{ time: string; equity: number; drawdown: number }>;
  trades: HypotheticalTrade[];
  returnDistribution: ReturnBucket[];
  metrics: {
    initialCapital: number;
    finalEquity: number;
    totalReturnPct: number;
    maxDrawdownPct: number;
    winRatePct: number;
    profitFactor: number;
    totalCosts: number;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
  };
  limitations: string[];
}

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_CSV_ROWS = 10000;

/**
 * Safely parses and validates an OHLCV CSV string.
 * Detects malformed timestamps, missing values, OHLC inconsistencies, and duplicate timestamps.
 */
export function parseAndValidateHistoricalCsv(
  csvText: string,
  datasetName = 'Uploaded CSV'
): ParsedHistoricalDataset {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!csvText || !csvText.trim()) {
    return {
      bars: [],
      quality: {
        datasetName,
        provenance: 'USER_UPLOADED_CSV',
        isValid: false,
        totalRows: 0,
        validRows: 0,
        duplicateCount: 0,
        invalidRowCount: 0,
        missingValueCount: 0,
        dateRangeStart: null,
        dateRangeEnd: null,
        errors: ['CSV file is empty.'],
        warnings: [],
      },
    };
  }

  if (csvText.length > MAX_CSV_BYTES) {
    return {
      bars: [],
      quality: {
        datasetName,
        provenance: 'USER_UPLOADED_CSV',
        isValid: false,
        totalRows: 0,
        validRows: 0,
        duplicateCount: 0,
        invalidRowCount: 0,
        missingValueCount: 0,
        dateRangeStart: null,
        dateRangeEnd: null,
        errors: ['CSV exceeds maximum 2 MB educational sandbox limit.'],
        warnings: [],
      },
    };
  }

  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      bars: [],
      quality: {
        datasetName,
        provenance: 'USER_UPLOADED_CSV',
        isValid: false,
        totalRows: 0,
        validRows: 0,
        duplicateCount: 0,
        invalidRowCount: 0,
        missingValueCount: 0,
        dateRangeStart: null,
        dateRangeEnd: null,
        errors: ['CSV must contain a header row and at least one data row.'],
        warnings: [],
      },
    };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const tsIdx = headers.findIndex((h) => h === 'timestamp' || h === 'date' || h === 'datetime' || h === 'time');
  const openIdx = headers.indexOf('open');
  const highIdx = headers.indexOf('high');
  const lowIdx = headers.indexOf('low');
  const closeIdx = headers.indexOf('close');
  const volIdx = headers.indexOf('volume');

  if (tsIdx === -1 || openIdx === -1 || highIdx === -1 || lowIdx === -1 || closeIdx === -1) {
    return {
      bars: [],
      quality: {
        datasetName,
        provenance: 'USER_UPLOADED_CSV',
        isValid: false,
        totalRows: lines.length - 1,
        validRows: 0,
        duplicateCount: 0,
        invalidRowCount: lines.length - 1,
        missingValueCount: 0,
        dateRangeStart: null,
        dateRangeEnd: null,
        errors: ['Missing required columns. Expected: timestamp (or date), open, high, low, close [, volume].'],
        warnings: [],
      },
    };
  }

  const dataLines = lines.slice(1, MAX_CSV_ROWS + 1);
  if (lines.length - 1 > MAX_CSV_ROWS) {
    warnings.push(`Dataset truncated to ${MAX_CSV_ROWS} rows for browser safety.`);
  }

  const seenEpochs = new Set<number>();
  const bars: HistoricalBar[] = [];
  let duplicateCount = 0;
  let invalidRowCount = 0;
  let missingValueCount = 0;

  for (let i = 0; i < dataLines.length; i++) {
    const cols = dataLines[i].split(',').map((c) => c.trim());
    const rawTs = cols[tsIdx];
    const rawOpen = cols[openIdx];
    const rawHigh = cols[highIdx];
    const rawLow = cols[lowIdx];
    const rawClose = cols[closeIdx];
    const rawVol = volIdx !== -1 ? cols[volIdx] : '0';

    if (!rawTs || !rawOpen || !rawHigh || !rawLow || !rawClose) {
      missingValueCount++;
      invalidRowCount++;
      continue;
    }

    const epochMs = Date.parse(rawTs);
    const open = Number(rawOpen);
    const high = Number(rawHigh);
    const low = Number(rawLow);
    const close = Number(rawClose);
    const volume = rawVol ? Number(rawVol) : 0;

    if (
      !Number.isFinite(epochMs) ||
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      !Number.isFinite(volume) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0 ||
      volume < 0 ||
      high < low ||
      high < Math.max(open, close) ||
      low > Math.min(open, close)
    ) {
      invalidRowCount++;
      continue;
    }

    if (seenEpochs.has(epochMs)) {
      duplicateCount++;
      continue;
    }

    seenEpochs.add(epochMs);
    bars.push({
      timestamp: new Date(epochMs).toISOString(),
      epochMs,
      open,
      high,
      low,
      close,
      volume,
    });
  }

  bars.sort((a, b) => a.epochMs - b.epochMs);

  if (duplicateCount > 0) {
    warnings.push(`Detected and removed ${duplicateCount} duplicate timestamp record(s).`);
  }
  if (missingValueCount > 0) {
    warnings.push(`Skipped ${missingValueCount} row(s) with missing required OHLC/timestamp values.`);
  }
  if (invalidRowCount > missingValueCount) {
    warnings.push(`Skipped ${invalidRowCount - missingValueCount} row(s) with invalid numbers, timestamps, or OHLC bounds.`);
  }
  if (bars.length === 0) {
    errors.push('No valid OHLCV rows remained after validation.');
  } else if (bars.length < 25) {
    warnings.push(`Dataset has ${bars.length} valid bars; at least 25 bars are recommended for indicator warmup.`);
  }

  return {
    bars,
    quality: {
      datasetName,
      provenance: 'USER_UPLOADED_CSV',
      isValid: bars.length > 0 && errors.length === 0,
      totalRows: dataLines.length,
      validRows: bars.length,
      duplicateCount,
      invalidRowCount,
      missingValueCount,
      dateRangeStart: bars.length > 0 ? bars[0].timestamp.slice(0, 10) : null,
      dateRangeEnd: bars.length > 0 ? bars[bars.length - 1].timestamp.slice(0, 10) : null,
      errors,
      warnings,
    },
  };
}

/**
 * Generates deterministic illustrative historical datasets for educational analysis.
 */
export function buildIllustrativeHistoricalDataset(
  id: 'NIFTY_1D_120' | 'NIFTY_15M_90'
): ParsedHistoricalDataset {
  const isDaily = id === 'NIFTY_1D_120';
  const count = isDaily ? 120 : 90;
  const stepMs = isDaily ? 86400000 : 15 * 60000;
  const startEpoch = isDaily
    ? Date.parse('2026-06-01T09:15:00.000Z')
    : Date.parse('2026-11-20T03:45:00.000Z');

  const bars: HistoricalBar[] = [];
  let prevClose = 23600;

  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.22) * 115 + Math.cos(i * 0.09) * 65 + (i * 4.2);
    const close = Number((23600 + wave).toFixed(2));
    const open = Number(prevClose.toFixed(2));
    const rangePad = 35 + ((i * 17) % 45);
    const high = Number((Math.max(open, close) + rangePad).toFixed(2));
    const low = Number((Math.min(open, close) - rangePad * 0.85).toFixed(2));
    const volume = 120000 + ((i * 19381) % 95000);
    const epochMs = startEpoch + i * stepMs;

    bars.push({
      timestamp: new Date(epochMs).toISOString(),
      epochMs,
      open,
      high,
      low,
      close,
      volume,
    });
    prevClose = close;
  }

  return {
    bars,
    quality: {
      datasetName: isDaily
        ? 'NIFTY 50 Illustrative Daily (120 Bars)'
        : 'NIFTY 50 Illustrative 15m (90 Bars)',
      provenance: 'ILLUSTRATIVE_SAMPLE_DATA',
      isValid: true,
      totalRows: count,
      validRows: count,
      duplicateCount: 0,
      invalidRowCount: 0,
      missingValueCount: 0,
      dateRangeStart: bars[0].timestamp.slice(0, 10),
      dateRangeEnd: bars[bars.length - 1].timestamp.slice(0, 10),
      errors: [],
      warnings: [],
    },
  };
}

export function toCandles(bars: HistoricalBar[]): Candle[] {
  return bars.map((b) => ({
    timestamp: b.timestamp,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));
}

/**
 * Computes rolling 20-bar annualized volatility (%) strictly causally (no look-ahead).
 */
export function computeRollingVolatility(bars: HistoricalBar[], window = 20): Array<number | null> {
  if (bars.length === 0) return [];
  const logReturns: number[] = [0];
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1].close || 1;
    logReturns.push(Math.log(bars[i].close / prev));
  }

  return bars.map((_, i) => {
    if (i < window) return null;
    const slice = logReturns.slice(i - window + 1, i + 1);
    const mean = slice.reduce((acc, v) => acc + v, 0) / slice.length;
    const variance = slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / Math.max(1, slice.length - 1);
    const annualized = Math.sqrt(variance) * Math.sqrt(252) * 100;
    return Number(annualized.toFixed(2));
  });
}

function computeCausalEma(values: number[], period: number): Array<number | null> {
  const k = 2 / (period + 1);
  const out: Array<number | null> = [];
  let ema: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      out.push(null);
    } else if (i === period - 1) {
      const sum = values.slice(0, period).reduce((a, b) => a + b, 0);
      ema = sum / period;
      out.push(ema);
    } else if (ema !== null) {
      ema = values[i] * k + ema * (1 - k);
      out.push(ema);
    }
  }
  return out;
}

function computeCausalRsi(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = [];
  if (values.length <= period) return values.map(() => null);
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      out.push(null);
      continue;
    }
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    if (i < period) {
      avgGain += gain;
      avgLoss += loss;
      out.push(null);
    } else if (i === period) {
      avgGain = (avgGain + gain) / period;
      avgLoss = (avgLoss + loss) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      out.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + rs));
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      out.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + rs));
    }
  }
  return out;
}

/**
 * Deterministic educational backtest engine.
 * Enforces strict causality: signals computed at bar i execute at bar i+1 open.
 */
export function runEducationalBacktest(
  allBars: HistoricalBar[],
  config: EducationalBacktestConfig
): EducationalBacktestOutput {
  const startMs = config.startDate ? Date.parse(`${config.startDate}T00:00:00.000Z`) : -Infinity;
  const endMs = config.endDate ? Date.parse(`${config.endDate}T23:59:59.999Z`) : Infinity;

  const bars = allBars.filter((b) => b.epochMs >= startMs && b.epochMs <= endMs);

  const initialCapital = Math.max(10000, config.initialCapital || 1000000);
  if (bars.length < 25) {
    return {
      equityCurve: bars.map((b) => ({ time: b.timestamp.slice(0, 10), equity: initialCapital, drawdown: 0 })),
      trades: [],
      returnDistribution: [
        { label: '<-2%', count: 0 },
        { label: '-2..0%', count: 0 },
        { label: '0..+2%', count: 0 },
        { label: '+2..+4%', count: 0 },
        { label: '>+4%', count: 0 },
      ],
      metrics: {
        initialCapital,
        finalEquity: initialCapital,
        totalReturnPct: 0,
        maxDrawdownPct: 0,
        winRatePct: 0,
        profitFactor: 0,
        totalCosts: 0,
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
      },
      limitations: [
        'Insufficient bars in selected date range (minimum 25 bars required for indicator warmup).',
      ],
    };
  }

  const closes = bars.map((b) => b.close);
  const ema9 = computeCausalEma(closes, 9);
  const ema20 = computeCausalEma(closes, 20);
  const rsi14 = computeCausalRsi(closes, 14);

  const slipMult = (config.slippageBps || 0) / 10000;
  const costRate = (config.transactionCostBps || 0) / 10000;

  let cash = initialCapital;
  let peakEquity = initialCapital;
  let maxDrawdownPct = 0;
  let totalCosts = 0;

  let position: {
    qty: number;
    entryPrice: number;
    entryTime: string;
    entryCost: number;
  } | null = null;

  const trades: HypotheticalTrade[] = [];
  const equityCurve: Array<{ time: string; equity: number; drawdown: number }> = [];

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];

    // Evaluate exit on current bar if in position
    if (position) {
      const slPrice = position.entryPrice * (1 - config.stopLossPct / 100);
      const tpPrice = position.entryPrice * (1 + config.targetPct / 100);

      let exitPrice: number | null = null;
      let exitReason: HypotheticalTrade['exitReason'] | null = null;

      if (bar.low <= slPrice) {
        exitPrice = slPrice * (1 - slipMult);
        exitReason = 'STOP_LOSS';
      } else if (bar.high >= tpPrice) {
        exitPrice = tpPrice * (1 - slipMult);
        exitReason = 'TARGET';
      } else if (i === bars.length - 1) {
        exitPrice = bar.close * (1 - slipMult);
        exitReason = 'END_OF_RANGE';
      }

      if (exitPrice !== null && exitReason !== null) {
        const grossValue = exitPrice * position.qty;
        const exitCost = grossValue * costRate;
        const roundTripCost = position.entryCost + exitCost;
        const grossPnl = (exitPrice - position.entryPrice) * position.qty;
        const netPnl = grossPnl - roundTripCost;
        const returnPct = ((exitPrice - position.entryPrice) / position.entryPrice) * 100;

        cash += grossValue - exitCost;
        totalCosts += roundTripCost;

        trades.push({
          tradeNum: trades.length + 1,
          entryTime: position.entryTime.slice(0, 16).replace('T', ' '),
          exitTime: bar.timestamp.slice(0, 16).replace('T', ' '),
          entryPrice: Number(position.entryPrice.toFixed(2)),
          exitPrice: Number(exitPrice.toFixed(2)),
          qty: position.qty,
          grossPnl: Number(grossPnl.toFixed(2)),
          costs: Number(roundTripCost.toFixed(2)),
          netPnl: Number(netPnl.toFixed(2)),
          returnPct: Number(returnPct.toFixed(2)),
          exitReason,
        });
        position = null;
      }
    }

    // Evaluate signal strictly on bar i for execution at bar i+1 open (zero look-ahead bias)
    if (!position && i < bars.length - 1 && i >= 20) {
      let buySignal = false;
      if (config.strategy === 'EMA_CROSSOVER') {
        const e9Prev = ema9[i - 1];
        const e20Prev = ema20[i - 1];
        const e9Curr = ema9[i];
        const e20Curr = ema20[i];
        if (e9Prev !== null && e20Prev !== null && e9Curr !== null && e20Curr !== null) {
          buySignal = e9Prev <= e20Prev && e9Curr > e20Curr;
        }
      } else if (config.strategy === 'RSI_MEAN_REVERSION') {
        const rPrev = rsi14[i - 1];
        const rCurr = rsi14[i];
        if (rPrev !== null && rCurr !== null) {
          buySignal = rPrev < 35 && rCurr >= 35;
        }
      } else if (config.strategy === 'BREAKOUT_20D') {
        const priorHigh = Math.max(...bars.slice(i - 20, i).map((b) => b.high));
        buySignal = bar.close > priorHigh;
      }

      if (buySignal) {
        const nextOpen = bars[i + 1].open;
        const fillPrice = nextOpen * (1 + slipMult);
        const alloc = cash * 0.95;
        const qty = Math.floor(alloc / (fillPrice * (1 + costRate)));
        if (qty > 0) {
          const notional = qty * fillPrice;
          const entryCost = notional * costRate;
          cash -= notional + entryCost;
          position = {
            qty,
            entryPrice: fillPrice,
            entryTime: bars[i + 1].timestamp,
            entryCost,
          };
        }
      }
    }

    const markEquity = cash + (position ? position.qty * bar.close : 0);
    if (markEquity > peakEquity) peakEquity = markEquity;
    const ddPct = peakEquity > 0 ? ((peakEquity - markEquity) / peakEquity) * 100 : 0;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

    equityCurve.push({
      time: bar.timestamp.slice(0, 10),
      equity: Number(markEquity.toFixed(2)),
      drawdown: Number(ddPct.toFixed(2)),
    });
  }

  const finalEquity = equityCurve[equityCurve.length - 1]?.equity ?? initialCapital;
  const totalReturnPct = ((finalEquity - initialCapital) / initialCapital) * 100;
  const winningTrades = trades.filter((t) => t.netPnl > 0).length;
  const losingTrades = trades.filter((t) => t.netPnl <= 0).length;
  const winRatePct = trades.length > 0 ? (winningTrades / trades.length) * 100 : 0;

  const grossProfit = trades.filter((t) => t.netPnl > 0).reduce((s, t) => s + t.netPnl, 0);
  const grossLoss = Math.abs(trades.filter((t) => t.netPnl < 0).reduce((s, t) => s + t.netPnl, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 0;

  const buckets = [0, 0, 0, 0, 0];
  trades.forEach((t) => {
    if (t.returnPct < -2) buckets[0]++;
    else if (t.returnPct < 0) buckets[1]++;
    else if (t.returnPct < 2) buckets[2]++;
    else if (t.returnPct < 4) buckets[3]++;
    else buckets[4]++;
  });

  return {
    equityCurve,
    trades,
    returnDistribution: [
      { label: '<-2%', count: buckets[0] },
      { label: '-2..0%', count: buckets[1] },
      { label: '0..+2%', count: buckets[2] },
      { label: '+2..+4%', count: buckets[3] },
      { label: '>+4%', count: buckets[4] },
    ],
    metrics: {
      initialCapital,
      finalEquity: Number(finalEquity.toFixed(2)),
      totalReturnPct: Number(totalReturnPct.toFixed(2)),
      maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
      winRatePct: Number(winRatePct.toFixed(1)),
      profitFactor: Number(profitFactor.toFixed(2)),
      totalCosts: Number(totalCosts.toFixed(2)),
      totalTrades: trades.length,
      winningTrades,
      losingTrades,
    },
    limitations: [
      'Hypothetical historical simulation only — past or illustrative performance does not guarantee future results.',
      'Signals computed on bar T execute strictly at bar T+1 open to prevent look-ahead bias.',
      'Models flat bps slippage and transaction costs; real-world market impact, gaps, and liquidity constraints may differ.',
      'READ_ONLY_EDUCATIONAL mode enforced: no broker connections or real-money order execution.',
    ],
  };
}

export function buildEducationalReportMarkdown(
  quality: DatasetQualityReport,
  config: EducationalBacktestConfig,
  output: EducationalBacktestOutput
): string {
  return [
    '# NEXTRADE AI — EDUCATIONAL HISTORICAL BACKTEST REPORT',
    '',
    `- **Mode:** READ_ONLY_EDUCATIONAL`,
    `- **Dataset:** ${quality.datasetName}`,
    `- **Provenance:** ${quality.provenance}`,
    `- **Date Range:** ${quality.dateRangeStart || 'N/A'} to ${quality.dateRangeEnd || 'N/A'}`,
    `- **Valid / Total Rows:** ${quality.validRows} / ${quality.totalRows} (Duplicates removed: ${quality.duplicateCount}, Invalid/Missing skipped: ${quality.invalidRowCount})`,
    '',
    '## Configuration (No Look-Ahead Bias: T Signal -> T+1 Open Fill)',
    `- Strategy: ${config.strategy}`,
    `- Initial Capital: ₹${output.metrics.initialCapital.toLocaleString('en-IN')}`,
    `- Stop Loss: ${config.stopLossPct}% | Target: ${config.targetPct}%`,
    `- Transaction Cost: ${config.transactionCostBps} bps | Slippage: ${config.slippageBps} bps`,
    '',
    '## Hypothetical Outcomes',
    `- Final Equity: ₹${output.metrics.finalEquity.toLocaleString('en-IN')}`,
    `- Total Return: ${output.metrics.totalReturnPct}%`,
    `- Max Drawdown: ${output.metrics.maxDrawdownPct}%`,
    `- Win Rate: ${output.metrics.winRatePct}% (${output.metrics.winningTrades}W / ${output.metrics.losingTrades}L)`,
    `- Profit Factor: ${output.metrics.profitFactor}`,
    `- Total Estimated Costs & Slippage: ₹${output.metrics.totalCosts.toLocaleString('en-IN')}`,
    '',
    '## Limitations',
    ...output.limitations.map((l) => `- ${l}`),
  ].join('\n');
}
