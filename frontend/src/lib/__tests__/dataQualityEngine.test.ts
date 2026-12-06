// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDatasetQuality,
  buildAnomalyInvestigationCsv,
  buildDataQualityReportMarkdown,
  compareWithBaselineDataset,
} from '../dataQualityEngine.ts';
import {
  buildIllustrativeHistoricalDataset,
  parseAndValidateHistoricalCsv,
} from '../historicalBacktest.ts';

test('analyzeDatasetQuality scores clean illustrative dataset as EXCELLENT with zero anomalies', () => {
  const ds = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const report = analyzeDatasetQuality(ds, '2026-12-04T00:00:00.000Z');

  assert.equal(report.score, 100);
  assert.equal(report.grade, 'EXCELLENT');
  assert.equal(report.provenance.origin, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.equal(report.validation.chronologicalOrder, true);
  assert.equal(report.anomalies.length, 0);
  assert.deepEqual(report.severityDistribution, { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 });
});

test('analyzeDatasetQuality handles invalid CSV and single-bar edge case safely', () => {
  const invalidCsv = 'timestamp,open,high,low,close,volume\nbad-ts,100,90,110,95,100';
  const dsBad = parseAndValidateHistoricalCsv(invalidCsv, 'bad.csv');
  const reportBad = analyzeDatasetQuality(dsBad, '2026-12-04T00:00:00.000Z');

  assert.equal(reportBad.score, 0);
  assert.equal(reportBad.grade, 'POOR');
  assert.equal(reportBad.validation.isValid, false);

  const singleCsv = 'timestamp,open,high,low,close,volume\n2026-10-01T09:15:00Z,100,105,99,104,500';
  const dsSingle = parseAndValidateHistoricalCsv(singleCsv, 'single.csv');
  const reportSingle = analyzeDatasetQuality(dsSingle, '2026-12-04T00:00:00.000Z');

  assert.equal(reportSingle.validation.validRows, 1);
  assert.ok(Number.isFinite(reportSingle.score));
});

test('analyzeDatasetQuality classifies LOW/HIGH/CRITICAL severities and exports Markdown + CSV', () => {
  const rows = ['timestamp,open,high,low,close,volume'];
  const baseMs = Date.parse('2026-10-01T00:00:00.000Z');
  for (let i = 0; i < 25; i++) {
    const ts = new Date(baseMs + i * 3600000).toISOString();
    rows.push(`${ts},100,101,99,100,1000`);
  }
  // Duplicate timestamp
  rows.push(`${new Date(baseMs + 2 * 3600000).toISOString()},100,101,99,100,1000`);
  // Missing interval (6 hour gap -> HIGH) + Price spike (+20% -> CRITICAL) + Volume spike (10x -> HIGH)
  rows.push(`${new Date(baseMs + 31 * 3600000).toISOString()},100,122,99,120,10000`);
  // Zero volume flat bar -> LOW
  rows.push(`${new Date(baseMs + 32 * 3600000).toISOString()},120,120,120,120,0`);

  const ds = parseAndValidateHistoricalCsv(rows.join('\n'), 'anomalies.csv');
  const report = analyzeDatasetQuality(ds, '2026-12-04T00:00:00.000Z');

  assert.equal(report.validation.duplicateCount, 1);
  assert.ok(report.severityDistribution.CRITICAL >= 1);
  assert.ok(report.severityDistribution.HIGH >= 2);
  assert.ok(report.severityDistribution.LOW >= 2);

  const priceSpike = report.anomalies.find((a) => a.type === 'PRICE_SPIKE');
  assert.ok(priceSpike);
  assert.equal(priceSpike.severity, 'CRITICAL');
  assert.ok(priceSpike.observedValue.includes('+20.00%'));
  assert.ok(priceSpike.expectedRange.includes('±'));
  assert.equal(priceSpike.detectionMethod, '3-Sigma Log-Return Outlier');

  // Chronological order check
  for (let i = 1; i < report.anomalies.length; i++) {
    assert.ok(Date.parse(report.anomalies[i].timestamp) >= Date.parse(report.anomalies[i - 1].timestamp));
  }

  const cmp = compareWithBaselineDataset(report);
  assert.equal(cmp.baselineScore, 100);
  assert.ok(cmp.scoreDelta < 0);

  const md = buildDataQualityReportMarkdown(report);
  assert.ok(md.includes('Severity Distribution'));
  assert.ok(md.includes('CRITICAL'));

  const csvOut = buildAnomalyInvestigationCsv(report);
  assert.ok(csvOut.includes('detection_method,observed_value,expected_range'));
  assert.ok(csvOut.includes('PRICE_SPIKE'));
});
