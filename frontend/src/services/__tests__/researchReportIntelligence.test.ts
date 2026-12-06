// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResearchDatasetBundle } from '../research/researchDatasetService.ts';
import {
  ALL_REPORT_SECTIONS,
  generateResearchReport,
} from '../research/researchReportService.ts';
import {
  parseResearchHistorySafely,
  ResearchHistoryStore,
} from '../research/researchHistoryService.ts';
import {
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../research/researchExportService.ts';

test('generateResearchReport builds unified 11-section report with evidence citations and provenance', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const rep = generateResearchReport(bundle, {
    customTitle: 'Unified NIFTY Audit',
    methodologyId: 'HISTORICAL_MARKET_RESEARCH',
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });

  assert.equal(rep.reportVersion, 1);
  assert.equal(rep.sections.length, ALL_REPORT_SECTIONS.length);
  assert.equal(rep.provenance, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.ok(rep.observedResults.every((r) => Boolean(r.datasetRef) && Boolean(r.calculationRef)));

  // Conflicting/tension note when UPTREND_STRUCTURE & RSI-14 > 70
  assert.ok(rep.evidenceNotes.some((n) => n.includes('Conflicting/tension indicator note')));

  const md = buildResearchReportMarkdown(rep);
  assert.ok(md.includes('## 1. Executive Summary'));
  assert.ok(md.includes('## 11. Limitations & Disclosures'));
  assert.ok(md.includes('ILLUSTRATIVE_SAMPLE_DATA'));

  const csv = buildResearchReportCsv(rep);
  assert.ok(csv.includes('report_version,title,dataset_name'));
  assert.ok(csv.includes('dataset_ref,calculation_ref'));
});

test('generateResearchReport marks unavailable metrics explicitly on short windows and supports section customization', () => {
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');
  const rep = generateResearchReport(bundle, {
    startDate: '2026-09-01',
    endDate: '2026-09-28',
    includedSections: ['EXECUTIVE_SUMMARY', 'TECHNICAL_INDICATORS', 'LIMITATIONS'],
    createdAtIso: '2026-12-04T00:00:00.000Z',
  });

  assert.equal(rep.sections.length, 3);
  assert.ok(rep.evidenceNotes.some((n) => n.includes('Insufficient history')));
  const emaMetric = rep.observedResults.find((r) => r.label === 'EMA-20 / EMA-50 / RSI-14');
  assert.ok(emaMetric.value.includes('Unavailable (Insufficient history: requires >= 50 bars)'));
});

test('ResearchHistoryStore preserves incrementing reportVersion and recovers safely from corrupted JSON', () => {
  const store = new ResearchHistoryStore(false);
  const bundle = buildResearchDatasetBundle('NIFTY_1D_120');

  const r1 = generateResearchReport(bundle, { customTitle: 'Versioned Study' });
  const saved1 = store.saveReport(r1);
  assert.equal(saved1.reportVersion, 1);

  const r2 = generateResearchReport(bundle, { customTitle: 'Versioned Study' });
  const saved2 = store.saveReport(r2);
  assert.equal(saved2.reportVersion, 2);

  assert.deepEqual(parseResearchHistorySafely('{bad-json'), []);
  assert.deepEqual(parseResearchHistorySafely('{"not":"array"}'), []);
});
