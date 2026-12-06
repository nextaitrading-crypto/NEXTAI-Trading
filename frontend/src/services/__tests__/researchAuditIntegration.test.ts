// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import {
  analyzeHistoricalMarketResearch,
  filterBarsByDateRange,
} from '../research/historicalMarketResearchService.ts';
import { analyzeTechnicalIndicatorResearch } from '../research/technicalIndicatorResearchService.ts';
import { analyzeVolatilityResearch } from '../research/volatilityResearchService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import {
  buildResearchHistoryCsv,
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../research/researchExportService.ts';
import { parseResearchHistorySafely } from '../research/researchHistoryService.ts';
import { parseWorkspaceStateSafely } from '../research/researchWorkspaceService.ts';

test('Cross-module consistency: Overview, Volatility, and AI Report share identical dataset-relative regime and date-range metrics', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const volDirect = analyzeVolatilityResearch(
    bundle.bars,
    bundle.qualityReport.provenance.datasetName,
    bundle.qualityReport.provenance.origin
  );

  // Overview bundle regime must match VolatilityResearchPanel regime
  assert.equal(bundle.volatility.regime, volDirect.regime);
  assert.equal(bundle.volatility.latestVolPct, volDirect.latestRolling20Pct);

  // Date-range consistency across all 3 engines and report generator
  const startDate = '2026-07-01';
  const endDate = '2026-09-01';
  const sliced = filterBarsByDateRange(bundle.bars, startDate, endDate);
  const mkt = analyzeHistoricalMarketResearch(sliced, bundle.qualityReport.provenance.datasetName, bundle.qualityReport.provenance.origin);
  const ind = analyzeTechnicalIndicatorResearch(sliced, bundle.qualityReport.provenance.datasetName, bundle.qualityReport.provenance.origin);
  const vol = analyzeVolatilityResearch(sliced, bundle.qualityReport.provenance.datasetName, bundle.qualityReport.provenance.origin);
  const rep = generateResearchReport(bundle, { startDate, endDate });

  assert.equal(rep.dateRange, mkt.dateRangeLabel);
  assert.equal(ind.validInputBars, sliced.length);
  assert.equal(vol.validInputBars, sliced.length);
  assert.ok(rep.observedResults.some((r) => r.value.includes(`Window: ${sliced.length} bars`)));
});

test('Storage recovery & security: recovers from corrupted workspace/history JSON and exports formula-safe, credential-free files', () => {
  for (const bad of [null, '', '{broken', '[]', '{"activeSection":"invalid","selectedPreset":"BAD"}']) {
    const ws = parseWorkspaceStateSafely(bad);
    assert.equal(ws.activeSection, 'overview');
    assert.equal(ws.selectedPreset, 'NIFTY_1D_120');
    assert.deepEqual(parseResearchHistorySafely(bad), []);
  }

  const bundle = buildResearchDatasetBundle('NIFTY_15M_90');
  const rep = generateResearchReport(bundle, {
    customTitle: '=HYPERLINK("http://evil")',
    methodologyId: 'TECHNICAL_INDICATOR_RESEARCH',
  });

  const md = buildResearchReportMarkdown(rep);
  const csv = buildResearchReportCsv(rep);
  const histCsv = buildResearchHistoryCsv([rep]);

  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('Not a Verified Market Fact'));
  assert.ok(csv.includes(`"'=HYPERLINK(""`));
  assert.ok(histCsv.includes(`"'=HYPERLINK(""`));
  assert.equal(/password|secret|api_key|bearer\s+/i.test(md + csv + histCsv), false);
});

test('Performance: parses 5,000-bar CSV and generates unified 11-section report in under 1000ms', () => {
  const header = 'timestamp,open,high,low,close,volume';
  const rows = [];
  const start = Date.parse('2010-01-01T00:00:00Z');
  for (let i = 0; i < 5000; i++) {
    const ts = new Date(start + i * 86400000).toISOString();
    const base = 1000 + (i % 40);
    rows.push(`${ts},${base},${base + 6},${base - 4},${base + 2},${15000 + (i % 2000)}`);
  }

  const t0 = performance.now();
  const bundle = parseResearchCsvUpload([header, ...rows].join('\n'), 'perf_research_5000.csv');
  const report = generateResearchReport(bundle);
  const elapsedMs = performance.now() - t0;

  assert.equal(bundle.bars.length, 5000);
  assert.equal(report.sections.length, 11);
  assert.ok(elapsedMs < 1000, `Expected <1000ms for 5000-bar unified research report, got ${elapsedMs.toFixed(1)}ms`);
});
