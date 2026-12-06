// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../research/researchDatasetService.ts';
import { generateResearchReport } from '../research/researchReportService.ts';
import {
  parseResearchHistorySafely,
  ResearchHistoryStore,
} from '../research/researchHistoryService.ts';
import {
  buildResearchHistoryCsv,
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../research/researchExportService.ts';
import {
  parseWorkspaceStateSafely,
  ResearchWorkspaceStore,
} from '../research/researchWorkspaceService.ts';

test('buildResearchDatasetBundle computes indicators, volatility, and Phase 57 quality with ILLUSTRATIVE_SAMPLE_DATA provenance', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  assert.equal(bundle.bars.length, 120);
  assert.equal(bundle.qualityReport.provenance.origin, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.equal(bundle.qualityReport.score, 100);
  assert.ok(bundle.indicators.ema20 !== null);
  assert.ok(bundle.indicators.ema50 !== null);
  assert.ok(bundle.indicators.rsi14 !== null);
  assert.ok(bundle.volatility.latestVolPct !== null);
});

test('generateResearchReport separates observed results from generated educational commentary and handles invalid CSV safely', () => {
  const cleanBundle = buildResearchDatasetBundle('NIFTY_15M_90');
  const report = generateResearchReport(cleanBundle, {
    customTitle: 'NIFTY 15m Volatility Study',
    methodologyId: 'VOLATILITY_REGIME',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });

  assert.equal(report.title, 'NIFTY 15m Volatility Study');
  assert.equal(report.provenance, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.ok(report.observedResults.some((r) => r.source === 'PHASE_57_DATA_QUALITY'));
  assert.ok(report.observedResults.some((r) => r.source === 'MEASURED_DATASET'));
  assert.ok(report.educationalInterpretation[0].includes('Not a Verified Market Fact'));
  assert.ok(report.limitations.some((l) => l.includes('READ_ONLY_EDUCATIONAL')));

  const badBundle = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const badReport = generateResearchReport(badBundle);
  assert.equal(badReport.provenance, 'USER_UPLOADED_CSV');
  assert.ok(badReport.educationalInterpretation[0].includes('validation failed'));
});

test('ResearchHistoryStore and ResearchWorkspaceStore persist/delete/recover cleanly from corrupted JSON and export Markdown/CSV', () => {
  assert.deepEqual(parseResearchHistorySafely(null), []);
  assert.deepEqual(parseResearchHistorySafely('{broken-json'), []);
  assert.deepEqual(parseResearchHistorySafely('{"not":"array"}'), []);
  assert.deepEqual(parseResearchHistorySafely('[{"id":"1"}]'), []);

  const fallbackWs = parseWorkspaceStateSafely('{broken');
  assert.equal(fallbackWs.activeSection, 'overview');
  assert.equal(fallbackWs.selectedPreset, 'NIFTY_1D_120');

  const ws = new ResearchWorkspaceStore(false);
  ws.setActiveSection('volatility');
  ws.setSelectedPreset('NIFTY_15M_90');
  assert.equal(ws.getState().activeSection, 'volatility');
  assert.equal(ws.getState().selectedPreset, 'NIFTY_15M_90');

  const history = new ResearchHistoryStore(false);
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const rep = generateResearchReport(bundle, { customTitle: '=CMD() Safe Title' });
  history.saveReport(rep);
  assert.equal(history.getReports().length, 1);

  const md = buildResearchReportMarkdown(rep);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('Evidence-Referenced Metrics'));

  const repCsv = buildResearchReportCsv(rep);
  assert.ok(repCsv.includes(`"'=CMD() Safe Title"`));

  const histCsv = buildResearchHistoryCsv(history.getReports());
  assert.ok(histCsv.includes('report_id,report_version,created_at,title'));

  history.deleteReport(rep.id);
  assert.equal(history.getReports().length, 0);
});
