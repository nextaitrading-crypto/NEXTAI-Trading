// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import { buildResearchDatasetBundle } from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import {
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../research/researchExportService.ts';

function makeTrendingBars(count: number, step = 1.2) {
  const start = Date.parse('2026-01-01T00:00:00.000Z');
  const bars = [];
  let price = 100;
  for (let i = 0; i < count; i++) {
    const open = price;
    const close = price + step;
    const high = Math.max(open, close) + 1.5;
    const low = Math.min(open, close) - 1.0;
    bars.push({
      timestamp: new Date(start + i * 86400000).toISOString(),
      epochMs: start + i * 86400000,
      open,
      high,
      low,
      close,
      volume: 1000 + i * 10,
    });
    price = close;
  }
  return bars;
}

test('analyzeTechnicalIndicatorResearch computes SMA(20,50), EMA(20,50), RSI(14), MACD(12,26,9), BB(20,2), and ATR(14)', () => {
  const bars = makeTrendingBars(80, 1.0);
  const report = analyzeTechnicalIndicatorResearch(bars, 'TREND_80', 'ILLUSTRATIVE_SAMPLE_DATA');

  assert.equal(report.totalBars, 80);
  assert.equal(report.validInputBars, 80);
  assert.equal(report.skippedInvalidBars, 0);

  const last = report.series[report.series.length - 1];
  assert.ok(last.sma20 !== null && last.sma50 !== null && last.sma20 > last.sma50);
  assert.ok(last.ema20 !== null && last.ema50 !== null && last.ema20 > last.ema50);
  assert.ok(last.rsi14 !== null && last.rsi14 > 90);
  assert.ok(last.macdLine !== null && last.macdSignal !== null && last.macdHistogram !== null);
  assert.ok(last.bbUpper !== null && last.bbMiddle !== null && last.bbLower !== null);
  assert.ok(last.bbUpper > last.bbMiddle && last.bbMiddle > last.bbLower);
  assert.ok(last.atr14 !== null && last.atr14 > 0);

  assert.equal(report.indicators.SMA.validPoints, 31);
  assert.equal(report.indicators.EMA.validPoints, 31);
  assert.equal(report.indicators.RSI.validPoints, 66);
  assert.equal(report.indicators.MACD.validPoints, 47);
  assert.equal(report.indicators.BOLLINGER.validPoints, 61);
  assert.equal(report.indicators.ATR.validPoints, 66);
});

test('analyzeTechnicalIndicatorResearch handles insufficient history, missing/invalid OHLC bars, and flat prices safely', () => {
  // 1. Insufficient history (10 bars) -> all 6 indicators have 0 valid points
  const shortBars = makeTrendingBars(10, 0.5);
  const shortReport = analyzeTechnicalIndicatorResearch(shortBars, 'SHORT_10', 'USER_UPLOADED_CSV');
  for (const id of ['SMA', 'EMA', 'RSI', 'MACD', 'BOLLINGER', 'ATR']) {
    assert.equal(shortReport.indicators[id].validPoints, 0);
  }

  // 2. Missing/invalid OHLC bars are filtered out cleanly
  const mixed = makeTrendingBars(25, 0);
  // Make all prices flat (O=H=L=C=100) and inject 2 malformed bars
  for (const b of mixed) {
    b.open = 100;
    b.high = 100;
    b.low = 100;
    b.close = 100;
  }
  mixed[5].close = Number.NaN;
  mixed[8].high = 90; // high < low invalid

  const flatReport = analyzeTechnicalIndicatorResearch(mixed, 'FLAT_MIXED', 'USER_UPLOADED_CSV');
  assert.equal(flatReport.totalBars, 25);
  assert.equal(flatReport.skippedInvalidBars, 2);
  assert.equal(flatReport.validInputBars, 23);

  const last = flatReport.series[flatReport.series.length - 1];
  assert.equal(last.bbBandwidthPct, 0);
  assert.equal(last.atr14, 0);
  assert.equal(last.rsi14, 50);
});

test('TECHNICAL_INDICATOR_RESEARCH integrates into ResearchReport and Markdown/CSV exports', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const rep = generateResearchReport(bundle, {
    methodologyId: 'TECHNICAL_INDICATOR_RESEARCH',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });

  assert.ok(rep.observedResults.some((r) => r.label === 'MACD(12,26,9) & Bollinger(20,2)'));
  assert.ok(rep.observedResults.some((r) => r.label === 'ATR(14) & SMA(20,50)'));
  assert.ok(rep.educationalInterpretation.length >= 3);
  assert.ok(rep.educationalInterpretation[0].includes('Not a Verified Market Fact'));

  const md = buildResearchReportMarkdown(rep);
  assert.ok(md.includes('MACD(12,26,9) & Bollinger(20,2)'));
  const csv = buildResearchReportCsv(rep);
  assert.ok(csv.includes('ATR(14) & SMA(20,50)'));
});
