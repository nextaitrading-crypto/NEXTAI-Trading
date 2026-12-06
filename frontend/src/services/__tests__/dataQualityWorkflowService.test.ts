// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkflowHistoryCsv,
  buildWorkflowHistoryMarkdown,
  DataQualityWorkflowStore,
  parseWorkflowHistorySafely,
} from '../dataQualityWorkflowService.ts';
import { DataQualityMonitorStore } from '../dataQualityMonitorService.ts';
import { DataQualityIntelligenceStore } from '../dataQualityIntelligenceService.ts';
import {
  buildIllustrativeHistoricalDataset,
  parseAndValidateHistoricalCsv,
} from '../../lib/historicalBacktest.ts';

test('runValidationWorkflow runs validation, prevents duplicate simultaneous runs, and releases lock', () => {
  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);
  const workflow = new DataQualityWorkflowStore(false, monitor, intel);

  const cleanDs = buildIllustrativeHistoricalDataset('NIFTY_1D_120');

  // 1. Simulate in-flight lock -> runState becomes RUNNING, second call for same dataset must be skipped
  const first = workflow.runValidationWorkflow(cleanDs, { simulateInFlightLock: true });
  assert.equal(first.skipped, false);
  assert.equal(workflow.getState().runState.status, 'RUNNING');

  const duplicate = workflow.runValidationWorkflow(cleanDs);
  assert.equal(duplicate.skipped, true);
  assert.ok(duplicate.reason);

  // 2. Release lock and run again -> succeeds with report
  workflow.releaseLock();
  const afterRelease = workflow.runValidationWorkflow(cleanDs);
  assert.equal(afterRelease.skipped, false);
  assert.ok(afterRelease.report);

  const state = workflow.getState();
  assert.equal(state.runState.status, 'COMPLETED');
  assert.ok(state.history.some((e) => e.eventType === 'VALIDATION_RUN' && e.outcome === 'SUCCESS'));
});

test('Review workflow lifecycle: PENDING -> REVIEW -> DISMISS -> REOPEN -> PENDING, and RESOLVED only on valid re-validation', () => {
  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);
  const workflow = new DataQualityWorkflowStore(false, monitor, intel);

  // 1. Invalid dataset produces CRITICAL recommendation in PENDING
  const badDs = parseAndValidateHistoricalCsv(
    'timestamp,open,high,low,close,volume\nbad,100,90,110,95,100',
    'bad.csv'
  );
  const badRun = workflow.runValidationWorkflow(badDs);
  assert.equal(badRun.skipped, false);

  const recs = intel.getRecommendations();
  const critRec = recs.find((r) => r.ruleKey === 'EMPTY_OR_INVALID_SCHEMA');
  assert.ok(critRec);
  assert.equal(critRec.status, 'PENDING');

  // 2. Review -> REVIEWED
  workflow.recordReviewAction(
    'REVIEW',
    critRec.id,
    critRec.title,
    badRun.report.datasetName,
    badRun.report.provenance.version,
    badRun.report.provenance.origin
  );
  assert.equal(intel.getRecommendations().find((r) => r.id === critRec.id).status, 'REVIEWED');

  // 3. Dismiss -> DISMISSED
  workflow.recordReviewAction(
    'DISMISS',
    critRec.id,
    critRec.title,
    badRun.report.datasetName,
    badRun.report.provenance.version,
    badRun.report.provenance.origin
  );
  assert.equal(intel.getRecommendations().find((r) => r.id === critRec.id).status, 'DISMISSED');

  // 4. Reopen -> PENDING
  workflow.recordReviewAction(
    'REOPEN',
    critRec.id,
    critRec.title,
    badRun.report.datasetName,
    badRun.report.provenance.version,
    badRun.report.provenance.origin
  );
  assert.equal(intel.getRecommendations().find((r) => r.id === critRec.id).status, 'PENDING');

  // 5. Re-validate with clean dataset -> RESOLVED
  const cleanDs = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const cleanRun = workflow.runValidationWorkflow(cleanDs);
  assert.equal(cleanRun.skipped, false);
  assert.equal(intel.getRecommendations().find((r) => r.id === critRec.id).status, 'RESOLVED');

  const reviewEntries = workflow.getState().history.filter((e) => e.eventType === 'REVIEW_ACTION');
  assert.equal(reviewEntries.length, 3);
});

test('compareSnapshots computes scoreDelta, severityDeltas, and records DATASET_COMPARISON history', () => {
  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);
  const workflow = new DataQualityWorkflowStore(false, monitor, intel);

  const badDs = parseAndValidateHistoricalCsv(
    'timestamp,open,high,low,close,volume\nbad,100,90,110,95,100',
    'bad.csv'
  );
  const cleanDs = buildIllustrativeHistoricalDataset('NIFTY_1D_120');

  workflow.runValidationWorkflow(badDs);
  workflow.runValidationWorkflow(cleanDs);

  const snaps = monitor.getSnapshots();
  assert.ok(snaps.length >= 2);
  const snapClean = snaps[0];
  const snapBad = snaps[1];

  const comparison = workflow.compareSnapshots(snapClean, snapBad);
  assert.equal(comparison.change.scoreDelta, snapClean.score - snapBad.score);
  assert.ok(comparison.severityDeltas);
  assert.equal(typeof comparison.severityDeltas.CRITICAL, 'number');
  assert.equal(typeof comparison.severityDeltas.HIGH, 'number');
  assert.equal(typeof comparison.severityDeltas.MEDIUM, 'number');
  assert.equal(typeof comparison.severityDeltas.LOW, 'number');

  const compHistory = workflow.getState().history.filter((e) => e.eventType === 'DATASET_COMPARISON');
  assert.equal(compHistory.length, 1);
  assert.equal(compHistory[0].outcome, 'SUCCESS');
});

test('parseWorkflowHistorySafely recovers from corrupted/non-array JSON and exports Markdown/CSV', () => {
  assert.deepEqual(parseWorkflowHistorySafely(null), []);
  assert.deepEqual(parseWorkflowHistorySafely('{broken-json'), []);
  assert.deepEqual(parseWorkflowHistorySafely('{"not":"an-array"}'), []);
  assert.deepEqual(parseWorkflowHistorySafely('[{"bad":true}]'), []);

  const monitor = new DataQualityMonitorStore(false);
  const intel = new DataQualityIntelligenceStore(false);
  const workflow = new DataQualityWorkflowStore(false, monitor, intel);
  workflow.runValidationWorkflow(buildIllustrativeHistoricalDataset('NIFTY_1D_120'));

  const entries = workflow.getState().history;
  const md = buildWorkflowHistoryMarkdown(entries);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('VALIDATION_RUN'));

  const csv = buildWorkflowHistoryCsv(entries);
  assert.ok(csv.includes('timestamp,event_type,outcome,dataset_name,dataset_version,provenance,summary'));
  assert.ok(csv.includes('VALIDATION_RUN'));
});
