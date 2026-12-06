// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQualityTrendsCsv,
  buildQualityTrendsMarkdown,
  DataQualityMonitorStore,
  detectQualityChanges,
  toMonitoringSnapshot,
} from '../dataQualityMonitorService.ts';
import { analyzeDatasetQuality } from '../../lib/dataQualityEngine.ts';
import {
  buildIllustrativeHistoricalDataset,
  parseAndValidateHistoricalCsv,
} from '../../lib/historicalBacktest.ts';

test('DataQualityMonitorStore handles empty/missing history safely and deduplicates identical consecutive versions', () => {
  const store = new DataQualityMonitorStore(false);
  assert.equal(store.getSnapshots().length, 0);

  const ds = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const rep = analyzeDatasetQuality(ds, '2026-12-04T00:00:00.000Z');
  const snap1 = store.recordReport(rep);
  const snap2 = store.recordReport(rep);

  assert.equal(store.getSnapshots().length, 1);
  assert.equal(snap1.id, snap2.id);

  const changeNoPrev = detectQualityChanges(snap1, null);
  assert.equal(changeNoPrev.hasPrevious, false);
  assert.equal(changeNoPrev.scoreDelta, 0);
});

test('detectQualityChanges identifies score drops, newly introduced anomalies, and resolved anomalies', () => {
  const cleanDs = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const cleanRep = analyzeDatasetQuality(cleanDs, '2026-12-04T00:00:00.000Z');
  const cleanSnap = toMonitoringSnapshot(cleanRep);

  const rows = ['timestamp,open,high,low,close,volume'];
  const baseMs = Date.parse('2026-10-01T00:00:00.000Z');
  for (let i = 0; i < 25; i++) {
    rows.push(`${new Date(baseMs + i * 3600000).toISOString()},100,101,99,100,1000`);
  }
  rows.push(`${new Date(baseMs + 25 * 3600000).toISOString()},100,122,99,120,10000`);
  const anomDs = parseAndValidateHistoricalCsv(rows.join('\n'), 'stressed.csv');
  const anomRep = analyzeDatasetQuality(anomDs, '2026-12-04T00:05:00.000Z');
  const anomSnap = toMonitoringSnapshot(anomRep);

  assert.equal(anomSnap.needsReview, true);
  const dropChange = detectQualityChanges(anomSnap, cleanSnap);
  assert.equal(dropChange.hasPrevious, true);
  assert.ok(dropChange.scoreDelta < 0);
  assert.ok(dropChange.newlyIntroducedAnomalies.length >= 1);

  // Recovery comparison (anomalous -> clean)
  const recoveryChange = detectQualityChanges(cleanSnap, anomSnap);
  assert.ok(recoveryChange.scoreDelta > 0);
  assert.ok(recoveryChange.resolvedAnomalies.length >= 1);

  const md = buildQualityTrendsMarkdown([cleanSnap, anomSnap], recoveryChange);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('Latest Quality Change Detection'));

  const csv = buildQualityTrendsCsv([cleanSnap, anomSnap]);
  assert.ok(csv.includes('validated_at,dataset_name,version,provenance'));
  assert.ok(csv.includes('stressed.csv'));
});
