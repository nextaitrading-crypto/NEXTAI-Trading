// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDatasetHealthSummary,
  buildIntelligenceRecommendationsCsv,
  buildIntelligenceReportMarkdown,
  DataQualityIntelligenceStore,
} from '../dataQualityIntelligenceService.ts';
import { DataQualityMonitorStore } from '../dataQualityMonitorService.ts';
import { analyzeDatasetQuality } from '../../lib/dataQualityEngine.ts';
import {
  buildIllustrativeHistoricalDataset,
  parseAndValidateHistoricalCsv,
} from '../../lib/historicalBacktest.ts';

test('DataQualityIntelligenceStore generates recommendations, tracks REVIEWED, and resolves only on valid re-validation', () => {
  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);

  // 1. Upload invalid CSV -> CRITICAL recommendation generated
  const badDs = parseAndValidateHistoricalCsv('timestamp,open,high,low,close,volume\nbad,100,90,110,95,100', 'bad.csv');
  const badReport = analyzeDatasetQuality(badDs, '2026-12-04T00:00:00.000Z');
  monitor.recordReport(badReport);
  let recs = intel.evaluate(badReport, monitor.getSnapshots());

  assert.ok(recs.some((r) => r.ruleKey === 'EMPTY_OR_INVALID_SCHEMA' && r.priority === 'CRITICAL' && r.status === 'PENDING'));

  // Mark as REVIEWED
  const critId = recs.find((r) => r.ruleKey === 'EMPTY_OR_INVALID_SCHEMA').id;
  intel.markAsReviewed(critId);
  assert.equal(
    intel.getRecommendations().find((r) => r.id === critId).status,
    'REVIEWED'
  );

  // 2. Re-validate with clean dataset -> previously broken rule becomes RESOLVED
  const cleanDs = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const cleanReport = analyzeDatasetQuality(cleanDs, '2026-12-04T00:05:00.000Z');
  monitor.recordReport(cleanReport);
  recs = intel.evaluate(cleanReport, monitor.getSnapshots());

  assert.equal(
    recs.find((r) => r.ruleKey === 'EMPTY_OR_INVALID_SCHEMA').status,
    'RESOLVED'
  );

  const summary = buildDatasetHealthSummary(cleanReport, monitor.getSnapshots(), recs);
  assert.equal(summary.overallHealth, 'HEALTHY');
  assert.ok(summary.strengths.length >= 3);

  const md = buildIntelligenceReportMarkdown(summary, recs, cleanReport.provenance.origin);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('RESOLVED'));

  const csv = buildIntelligenceRecommendationsCsv(recs, cleanReport.provenance.origin);
  assert.ok(csv.includes('rule_key,priority,status'));
});

test('DataQualityIntelligenceStore detects recurring quality issues across snapshots', () => {
  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);

  const bad1 = analyzeDatasetQuality(
    parseAndValidateHistoricalCsv('timestamp,open,high,low,close\nbad1,1,2,0,1', 'bad1.csv'),
    '2026-12-04T00:00:00.000Z'
  );
  const bad2 = analyzeDatasetQuality(
    parseAndValidateHistoricalCsv('timestamp,open,high,low,close\nbad2,1,2,0,1', 'bad2.csv'),
    '2026-12-04T00:02:00.000Z'
  );

  monitor.recordReport(bad1);
  monitor.recordReport(bad2);
  const recs = intel.evaluate(bad2, monitor.getSnapshots());

  assert.ok(recs.some((r) => r.ruleKey === 'RECURRING_QUALITY_ISSUES' && r.priority === 'HIGH'));
});
