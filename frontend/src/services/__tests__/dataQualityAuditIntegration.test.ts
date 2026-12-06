// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDatasetQuality,
  buildAnomalyInvestigationCsv,
  buildDataQualityReportMarkdown,
  escapeCsvCell,
} from '../../lib/dataQualityEngine.ts';
import { parseAndValidateHistoricalCsv } from '../../lib/historicalBacktest.ts';
import {
  buildQualityTrendsCsv,
  DataQualityMonitorStore,
  parseMonitoringHistorySafely,
} from '../dataQualityMonitorService.ts';
import {
  buildIntelligenceRecommendationsCsv,
  DataQualityIntelligenceStore,
  parseRecommendationsSafely,
} from '../dataQualityIntelligenceService.ts';
import {
  buildWorkflowHistoryCsv,
  buildWorkflowHistoryMarkdown,
  DataQualityWorkflowStore,
  parseWorkflowHistorySafely,
} from '../dataQualityWorkflowService.ts';

test('End-to-end integration preserves dataset provenance and version across Engine, Monitor, Intelligence, and Workflow exports', () => {
  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);
  const workflow = new DataQualityWorkflowStore(false, monitor, intel);

  const csv = [
    'timestamp,open,high,low,close,volume',
    '2026-10-01T00:00:00Z,100,102,99,101,1000',
    '2026-10-02T00:00:00Z,101,103,100,102,1100',
    '2026-10-03T00:00:00Z,102,150,101,148,12000',
    '2026-10-04T00:00:00Z,148,149,147,148,1000',
  ].join('\n');

  const ds = parseAndValidateHistoricalCsv(csv, 'audit_sample.csv');
  const run = workflow.runValidationWorkflow(ds);
  assert.equal(run.skipped, false);
  assert.ok(run.report);

  const version = run.report.provenance.version;
  const origin = run.report.provenance.origin;
  assert.equal(origin, 'USER_UPLOADED_CSV');

  const snaps = monitor.getSnapshots();
  assert.equal(snaps.length, 1);
  assert.equal(snaps[0].version, version);
  assert.equal(snaps[0].origin, origin);

  const recs = intel.getRecommendations();
  assert.ok(recs.length >= 1);

  const history = workflow.getState().history;
  assert.equal(history.length, 1);
  assert.equal(history[0].datasetVersion, version);
  assert.equal(history[0].provenance, origin);

  const allExports = [
    buildDataQualityReportMarkdown(run.report),
    buildAnomalyInvestigationCsv(run.report),
    buildQualityTrendsCsv(snaps),
    buildIntelligenceRecommendationsCsv(recs, origin),
    buildWorkflowHistoryMarkdown(history),
    buildWorkflowHistoryCsv(history),
  ].join('\n');

  assert.ok(allExports.includes(version));
  assert.ok(allExports.includes(origin));
  assert.equal(/password|secret|api_key|bearer\s+/i.test(allExports), false);
});

test('Security & Reliability: enforces CSV byte/row limits, neutralizes CSV formula injection, and recovers from corrupted storage', () => {
  // 1. > 2 MB CSV rejected
  const oversized = parseAndValidateHistoricalCsv('a'.repeat(2 * 1024 * 1024 + 10), 'huge.csv');
  assert.equal(oversized.quality.isValid, false);
  assert.ok(oversized.quality.errors.some((e) => e.includes('2 MB')));

  // 2. > 10,000 rows truncated safely
  const header = 'timestamp,open,high,low,close,volume';
  const rows = [];
  const start = Date.parse('2020-01-01T00:00:00Z');
  for (let i = 0; i < 10005; i++) {
    const ts = new Date(start + i * 86400000).toISOString();
    rows.push(`${ts},100,101,99,100,500`);
  }
  const truncated = parseAndValidateHistoricalCsv([header, ...rows].join('\n'), 'big_10005.csv');
  assert.equal(truncated.bars.length, 10000);
  assert.ok(truncated.quality.warnings.some((w) => w.includes('10000')));

  // 3. CSV formula injection neutralization preserves negative numbers
  assert.equal(escapeCsvCell('=CMD()'), `"'=CMD()"`);
  assert.equal(escapeCsvCell('+1+1'), `"'+1+1"`);
  assert.equal(escapeCsvCell('@SUM(A1)'), `"'@SUM(A1)"`);
  assert.equal(escapeCsvCell('-cmd'), `"'-cmd"`);
  assert.equal(escapeCsvCell(-100), `"-100"`);

  // 4. Corrupted localStorage JSON recovery across all 3 stores
  for (const bad of [null, '', '{broken', '{"obj":1}', '[{"partial":true}]']) {
    assert.deepEqual(parseMonitoringHistorySafely(bad), []);
    assert.deepEqual(parseRecommendationsSafely(bad), []);
    assert.deepEqual(parseWorkflowHistorySafely(bad), []);
  }
});

test('Performance: validates and analyzes 5,000-bar dataset in under 1000ms', () => {
  const header = 'timestamp,open,high,low,close,volume';
  const rows = [];
  const start = Date.parse('2010-01-01T00:00:00Z');
  for (let i = 0; i < 5000; i++) {
    const ts = new Date(start + i * 86400000).toISOString();
    const base = 1000 + (i % 50);
    rows.push(`${ts},${base},${base + 5},${base - 5},${base + 2},${10000 + (i % 1000)}`);
  }

  const t0 = performance.now();
  const ds = parseAndValidateHistoricalCsv([header, ...rows].join('\n'), 'perf_5000.csv');
  const report = analyzeDatasetQuality(ds);
  const elapsedMs = performance.now() - t0;

  assert.equal(ds.bars.length, 5000);
  assert.equal(report.validation.validRows, 5000);
  assert.ok(elapsedMs < 1000, `Expected <1000ms for 5000 rows, got ${elapsedMs.toFixed(1)}ms`);
});
