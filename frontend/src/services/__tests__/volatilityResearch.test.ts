// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';
import { buildResearchDatasetBundle } from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import {
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../research/researchExportService.ts';

function makeVolatileBars(count: number) {
  const start = Date.parse('2026-01-01T00:00:00.000Z');
  const bars = [];
  let price = 100;
  for (let i = 0; i < count; i++) {
    const step = i >= 30 && i <= 40 ? -2.0 : i % 2 === 0 ? 1.5 : -0.5;
    // Spike volatility near the end
    const amp = i >= count - 15 ? 3.5 : 1.0;
    const open = price;
    const close = Math.max(20, price + step * amp);
    const high = Math.max(open, close) + 1.5 * amp;
    const low = Math.min(open, close) - 1.2 * amp;
    bars.push({
      timestamp: new Date(start + i * 86400000).toISOString(),
      epochMs: start + i * 86400000,
      open,
      high,
      low,
      close,
      volume: 1000,
    });
    price = close;
  }
  return bars;
}

test('analyzeVolatilityResearch computes C2C, Parkinson, Rolling 20/30/60, percentile, regime, and drawdown recovery', () => {
  const bars = makeVolatileBars(80);
  const report = analyzeVolatilityResearch(bars, 'VOL_80', 'ILLUSTRATIVE_SAMPLE_DATA');

  assert.equal(report.validInputBars, 80);
  assert.ok(report.closeToCloseAnnualizedPct !== null && report.closeToCloseAnnualizedPct > 0);
  assert.ok(report.parkinsonAnnualizedPct !== null && report.parkinsonAnnualizedPct > 0);
  assert.ok(report.latestRolling20Pct !== null);
  assert.ok(report.latestRolling30Pct !== null);
  assert.ok(report.latestRolling60Pct !== null);
  assert.ok(report.volatilityPercentile !== null && report.volatilityPercentile >= 0 && report.volatilityPercentile <= 100);
  assert.ok(['LOW', 'MODERATE', 'HIGH', 'EXTREME'].includes(report.regime));
  assert.ok(report.maxDrawdownPct < 0);
  assert.ok(report.drawdownEpisodes.length >= 1);
  assert.ok(report.largestGain !== null);
  assert.ok(report.largestDrop !== null);
  assert.ok(report.distributionBins.length >= 1);
  assert.ok(report.riskEvents.length >= 1);
});

test('analyzeVolatilityResearch handles insufficient history, zero movement, and malformed bars safely', () => {
  // 1. Insufficient history (10 bars) -> INSUFFICIENT_DATA
  const shortBars = makeVolatileBars(10);
  const shortReport = analyzeVolatilityResearch(shortBars, 'SHORT_10', 'USER_UPLOADED_CSV');
  assert.equal(shortReport.regime, 'INSUFFICIENT_DATA');
  assert.equal(shortReport.latestRolling20Pct, null);

  // 2. Zero movement flat bars + 1 malformed bar
  const start = Date.parse('2026-01-01T00:00:00.000Z');
  const flatBars = [];
  for (let i = 0; i < 30; i++) {
    flatBars.push({
      timestamp: new Date(start + i * 86400000).toISOString(),
      epochMs: start + i * 86400000,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
      volume: 0,
    });
  }
  flatBars[5].close = Number.NaN;

  const flatReport = analyzeVolatilityResearch(flatBars, 'FLAT_30', 'USER_UPLOADED_CSV');
  assert.equal(flatReport.skippedInvalidBars, 1);
  assert.equal(flatReport.validInputBars, 29);
  assert.equal(flatReport.closeToCloseAnnualizedPct, 0);
  assert.equal(flatReport.parkinsonAnnualizedPct, 0);
  assert.equal(flatReport.latestRolling20Pct, 0);
  assert.equal(flatReport.regime, 'LOW');
  assert.equal(flatReport.maxDrawdownPct, 0);
});

test('VOLATILITY_REGIME integrates Phase 58.4 metrics into ResearchReport and Markdown/CSV exports', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const rep = generateResearchReport(bundle, {
    methodologyId: 'VOLATILITY_REGIME',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });

  assert.ok(rep.observedResults.some((r) => r.label === 'Close-to-Close & Parkinson Vol (Ann.)'));
  assert.ok(rep.observedResults.some((r) => r.label === 'Max Historical Drawdown & Rolling 30/60'));
  assert.ok(rep.educationalInterpretation[0].includes('Dataset-relative volatility regime'));

  const md = buildResearchReportMarkdown(rep);
  assert.ok(md.includes('Close-to-Close & Parkinson Vol (Ann.)'));
  const csv = buildResearchReportCsv(rep);
  assert.ok(csv.includes('Max Historical Drawdown & Rolling 30/60'));
});
