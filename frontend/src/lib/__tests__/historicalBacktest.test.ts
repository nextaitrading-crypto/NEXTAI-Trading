// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEducationalReportMarkdown,
  buildIllustrativeHistoricalDataset,
  computeRollingVolatility,
  parseAndValidateHistoricalCsv,
  runEducationalBacktest,
} from '../historicalBacktest.ts';

test('parseAndValidateHistoricalCsv rejects empty and missing-column CSVs', () => {
  const emptyRes = parseAndValidateHistoricalCsv('', 'empty.csv');
  assert.equal(emptyRes.quality.isValid, false);
  assert.equal(emptyRes.bars.length, 0);

  const missingColRes = parseAndValidateHistoricalCsv('date,open,close\n2026-01-01,100,101', 'bad_cols.csv');
  assert.equal(missingColRes.quality.isValid, false);
  assert.ok(missingColRes.quality.errors[0].includes('Missing required columns'));
});

test('parseAndValidateHistoricalCsv detects invalid rows, missing values, and duplicates', () => {
  const csv = [
    'timestamp,open,high,low,close,volume',
    '2026-01-02T09:15:00Z,100,105,99,104,1000',
    '2026-01-01T09:15:00Z,98,101,97,100,900',
    '2026-01-02T09:15:00Z,100,105,99,104,1000',
    'invalid-ts,100,105,99,104,1000',
    '2026-01-03T09:15:00Z,100,95,105,102,1000',
    '2026-01-04T09:15:00Z,,105,99,104,1000',
  ].join('\n');

  const res = parseAndValidateHistoricalCsv(csv, 'mixed.csv');
  assert.equal(res.quality.isValid, true);
  assert.equal(res.quality.validRows, 2);
  assert.equal(res.quality.duplicateCount, 1);
  assert.equal(res.quality.invalidRowCount, 3);
  assert.equal(res.quality.missingValueCount, 1);
  assert.equal(res.bars[0].timestamp, '2026-01-01T09:15:00.000Z');
  assert.equal(res.bars[1].timestamp, '2026-01-02T09:15:00.000Z');
});

test('computeRollingVolatility returns null during warmup and finite values thereafter', () => {
  const ds = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const vol = computeRollingVolatility(ds.bars, 20);
  assert.equal(vol.length, 120);
  assert.equal(vol[0], null);
  assert.equal(vol[19], null);
  assert.equal(typeof vol[20], 'number');
  assert.ok((vol[20] as number) >= 0);
});

test('runEducationalBacktest is deterministic and prevents look-ahead bias', () => {
  const ds = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const cfg = {
    strategy: 'EMA_CROSSOVER' as const,
    initialCapital: 1000000,
    stopLossPct: 1.5,
    targetPct: 3.0,
    transactionCostBps: 5,
    slippageBps: 5,
  };

  const run1 = runEducationalBacktest(ds.bars, cfg);
  const run2 = runEducationalBacktest(ds.bars, cfg);

  assert.deepEqual(run1, run2);
  assert.equal(run1.equityCurve.length, 120);
  assert.ok(run1.metrics.totalTrades >= 0);
  assert.ok(run1.limitations.some((l) => l.includes('T+1 open')));

  const md = buildEducationalReportMarkdown(ds.quality, cfg, run1);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('ILLUSTRATIVE_SAMPLE_DATA'));
});
