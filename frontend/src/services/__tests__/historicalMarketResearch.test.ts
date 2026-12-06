// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeHistoricalMarketResearch,
  filterBarsByDateRange,
} from '../research/historicalMarketResearchService.ts';
import { buildResearchDatasetBundle } from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import {
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../research/researchExportService.ts';

function makeBars(count: number, step: number, baseVol = 1000) {
  const start = Date.parse('2026-01-01T00:00:00.000Z');
  const bars = [];
  let price = 100;
  for (let i = 0; i < count; i++) {
    const open = price;
    const close = Math.max(10, price + step);
    const high = Math.max(open, close) + 1;
    const low = Math.min(open, close) - 1;
    bars.push({
      timestamp: new Date(start + i * 86400000).toISOString(),
      epochMs: start + i * 86400000,
      open,
      high,
      low,
      close,
      volume: baseVol,
    });
    price = close;
  }
  return bars;
}

test('analyzeHistoricalMarketResearch computes price behavior and deterministic trend classification', () => {
  const upBars = makeBars(60, 1.5);
  const upReport = analyzeHistoricalMarketResearch(upBars, 'UP_SAMPLE', 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.equal(upReport.priceBehavior.barCount, 60);
  assert.ok(upReport.priceBehavior.totalChangePct > 2);
  assert.equal(upReport.priceBehavior.upBars, 60);
  assert.equal(upReport.trendAnalysis.classification, 'UPTREND_STRUCTURE');

  const downBars = makeBars(60, -1.0);
  const downReport = analyzeHistoricalMarketResearch(downBars, 'DOWN_SAMPLE', 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.ok(downReport.priceBehavior.totalChangePct < -2);
  assert.equal(downReport.trendAnalysis.classification, 'DOWNTREND_STRUCTURE');

  const shortBars = makeBars(10, 0.5);
  const shortReport = analyzeHistoricalMarketResearch(shortBars, 'SHORT', 'USER_UPLOADED_CSV');
  assert.equal(shortReport.trendAnalysis.classification, 'INSUFFICIENT_DATA');
});

test('analyzeHistoricalMarketResearch distinguishes zero vs missing volume and detects notable events', () => {
  const bars = makeBars(25, 0.1, 1000);
  // Bar 10: zero volume
  bars[10].volume = 0;
  // Bar 11: missing/invalid negative volume
  bars[11].volume = -1;
  // Bar 15: large gain (+6%) + unusual volume surge (4x median) + wide range
  bars[15].open = bars[14].close;
  bars[15].close = bars[14].close * 1.06;
  bars[15].high = bars[15].close * 1.01;
  bars[15].low = bars[15].open * 0.99;
  bars[15].volume = 4000;
  // Bar 18: large drop (-5%)
  bars[18].open = bars[17].close;
  bars[18].close = bars[17].close * 0.95;
  bars[18].low = bars[18].close;

  const report = analyzeHistoricalMarketResearch(bars, 'EVENT_TEST', 'USER_UPLOADED_CSV');

  assert.equal(report.volumeResearch.zeroVolumeBars, 1);
  assert.equal(report.volumeResearch.missingVolumeBars, 1);
  assert.equal(report.volumeResearch.positiveVolumeBars, 23);
  assert.ok(report.volumeResearch.unusualPeriods.some((p) => p.flag === 'UNUSUALLY_HIGH'));

  assert.ok(report.events.some((e) => e.type === 'LARGE_PRICE_GAIN'));
  assert.ok(report.events.some((e) => e.type === 'LARGE_PRICE_DROP'));
  assert.ok(report.events.some((e) => e.type === 'UNUSUAL_VOLUME_SURGE'));
  assert.ok(report.events.some((e) => e.type === 'WIDE_INTRABAR_RANGE'));

  const sliced = filterBarsByDateRange(bars, '2026-01-10', '2026-01-20');
  assert.equal(sliced.length, 11);
});

test('HISTORICAL_MARKET_RESEARCH methodology integrates into ResearchReport and Markdown/CSV exports', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const rep = generateResearchReport(bundle, {
    methodologyId: 'HISTORICAL_MARKET_RESEARCH',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });

  assert.ok(rep.observedResults.some((r) => r.label === 'Historical Trend & Range'));
  assert.ok(rep.observedResults.some((r) => r.label === 'Historical Volume & Events'));
  assert.ok(rep.educationalInterpretation[0].includes('Not a Verified Market Fact'));

  const md = buildResearchReportMarkdown(rep);
  assert.ok(md.includes('Historical Trend & Range'));
  const csv = buildResearchReportCsv(rep);
  assert.ok(csv.includes('Historical Volume & Events'));
});
