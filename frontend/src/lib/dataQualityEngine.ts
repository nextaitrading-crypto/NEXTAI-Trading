import {
  buildIllustrativeHistoricalDataset,
} from './historicalBacktest.ts';
import type {
  HistoricalBar,
  ParsedHistoricalDataset,
} from './historicalBacktest.ts';

export type AnomalyType =
  | 'PRICE_SPIKE'
  | 'VOLUME_SPIKE'
  | 'FLAT_BAR'
  | 'ZERO_VOLUME'
  | 'MISSING_INTERVAL';

export type AnomalySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface DataAnomaly {
  id: string;
  type: AnomalyType;
  severity: AnomalySeverity;
  timestamp: string;
  observedValue: string;
  expectedRange: string;
  detectionMethod: string;
  affectedRecord: {
    timestamp: string;
    open?: number;
    high?: number;
    low?: number;
    close?: number;
    volume?: number;
  };
  explanation: string;
}

export const ANOMALY_SEVERITY_RULES: Array<{
  severity: AnomalySeverity;
  rule: string;
}> = [
  { severity: 'CRITICAL', rule: 'Single-bar price move >= 10% or >= 5-sigma log-return outlier.' },
  { severity: 'HIGH', rule: 'Price move >= 5% (>= 3.5-sigma), Volume >= 6x median, or Gap >= 5x interval.' },
  { severity: 'MEDIUM', rule: 'Price move > 3-sigma threshold, Volume > 3.2x median, or Gap > 2.1x interval.' },
  { severity: 'LOW', rule: 'Zero-volume bar or flat OHLC bar (O=H=L=C) flagged for review.' },
];

export interface QualityScoreDeduction {
  factor: string;
  deduction: number;
  reason: string;
}

export interface DataProvenanceRecord {
  datasetName: string;
  source: 'Built-in Educational Dataset' | 'User CSV Upload';
  origin: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  validatedAtIso: string;
  version: string;
  dateRange: string;
}

export interface MissingIntervalGap {
  fromIso: string;
  toIso: string;
  gapRatio: number;
}

export interface DataQualityReport {
  score: number;
  grade: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR';
  scoreBreakdown: QualityScoreDeduction[];
  provenance: DataProvenanceRecord;
  validation: {
    isValid: boolean;
    totalRows: number;
    validRows: number;
    duplicateCount: number;
    invalidRowCount: number;
    missingValueCount: number;
    chronologicalOrder: boolean;
    missingIntervalCount: number;
  };
  anomalies: DataAnomaly[];
  severityDistribution: Record<AnomalySeverity, number>;
  anomalyDistribution: Array<{ type: string; count: number }>;
  missingGaps: MissingIntervalGap[];
  completenessBuckets: Array<{ label: string; validPct: number }>;
}

export interface DatasetComparison {
  currentName: string;
  baselineName: string;
  scoreDelta: number;
  validRowsDelta: number;
  anomalyDelta: number;
  baselineScore: number;
}

function computeDatasetVersion(bars: HistoricalBar[], name: string): string {
  let acc = bars.length * 31;
  for (let i = 0; i < Math.min(bars.length, 50); i++) {
    acc = (acc * 17 + Math.round(bars[i].close * 100)) % 1000000;
  }
  const slug = name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toLowerCase() || 'data';
  return `v1-${slug}-${bars.length}-${acc.toString(16)}`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Centralized deterministic data quality, anomaly classification, explainability, and provenance analyzer.
 * Reuses ParsedHistoricalDataset directly without duplicating CSV parsing.
 */
export function analyzeDatasetQuality(
  dataset: ParsedHistoricalDataset,
  validatedAtIso = new Date().toISOString()
): DataQualityReport {
  const { bars, quality } = dataset;
  const anomalies: DataAnomaly[] = [];
  const missingGaps: MissingIntervalGap[] = [];

  // 1. Chronological check & interval inference
  let chronologicalOrder = true;
  const deltas: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const diff = bars[i].epochMs - bars[i - 1].epochMs;
    if (diff < 0) chronologicalOrder = false;
    if (diff > 0) deltas.push(diff);
  }

  const medianDeltaMs = median(deltas);
  if (medianDeltaMs > 0) {
    const isDaily = medianDeltaMs >= 20 * 3600 * 1000;
    const gapThreshold = isDaily ? medianDeltaMs * 4.2 : medianDeltaMs * 2.1;

    for (let i = 1; i < bars.length; i++) {
      const diff = bars[i].epochMs - bars[i - 1].epochMs;
      if (diff > gapThreshold) {
        const ratio = Number((diff / medianDeltaMs).toFixed(1));
        const severity: AnomalySeverity = ratio >= 5.0 ? 'HIGH' : 'MEDIUM';
        missingGaps.push({
          fromIso: bars[i - 1].timestamp,
          toIso: bars[i].timestamp,
          gapRatio: ratio,
        });
        anomalies.push({
          id: `gap-${i}`,
          type: 'MISSING_INTERVAL',
          severity,
          timestamp: bars[i].timestamp,
          observedValue: `${ratio}x median interval`,
          expectedRange: `<= ${(gapThreshold / medianDeltaMs).toFixed(1)}x median interval`,
          detectionMethod: 'Median Bar Interval Gap',
          affectedRecord: {
            timestamp: bars[i].timestamp,
            open: bars[i].open,
            high: bars[i].high,
            low: bars[i].low,
            close: bars[i].close,
            volume: bars[i].volume,
          },
          explanation: `Detected ${ratio}x expected bar interval gap between ${bars[i - 1].timestamp.slice(0, 16)} and ${bars[i].timestamp.slice(0, 16)}.`,
        });
      }
    }
  }

  // 2. Price spike, volume spike, and flat/zero-volume detection
  const returns: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1].close || 1;
    returns.push(Math.abs(Math.log(bars[i].close / prev)));
  }
  const meanRet = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const stdRet =
    returns.length > 1
      ? Math.sqrt(returns.reduce((a, r) => a + (r - meanRet) ** 2, 0) / (returns.length - 1))
      : 0;
  const priceThreshold = Math.max(0.05, meanRet + 3 * stdRet);

  const nonZeroVols = bars.map((b) => b.volume).filter((v) => v > 0);
  const medVol = median(nonZeroVols);

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const recordSnapshot = {
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    };

    if (b.volume === 0) {
      anomalies.push({
        id: `zvol-${i}`,
        type: 'ZERO_VOLUME',
        severity: 'LOW',
        timestamp: b.timestamp,
        observedValue: '0',
        expectedRange: '> 0',
        detectionMethod: 'Zero-Volume Check',
        affectedRecord: recordSnapshot,
        explanation: `Bar at ${b.timestamp.slice(0, 16)} has 0 recorded volume.`,
      });
    } else if (medVol > 0 && b.volume > medVol * 3.2) {
      const volRatio = b.volume / medVol;
      const severity: AnomalySeverity = volRatio >= 6.0 ? 'HIGH' : 'MEDIUM';
      anomalies.push({
        id: `vspike-${i}`,
        type: 'VOLUME_SPIKE',
        severity,
        timestamp: b.timestamp,
        observedValue: `${b.volume.toLocaleString('en-IN')} (${volRatio.toFixed(1)}x)`,
        expectedRange: `<= ${Math.round(medVol * 3.2).toLocaleString('en-IN')} (3.2x median)`,
        detectionMethod: '3.2x Median Volume Ratio',
        affectedRecord: recordSnapshot,
        explanation: `Volume (${b.volume.toLocaleString('en-IN')}) exceeded 3.2x dataset median (${Math.round(medVol).toLocaleString('en-IN')}).`,
      });
    }

    if (b.high === b.low && b.open === b.close) {
      anomalies.push({
        id: `flat-${i}`,
        type: 'FLAT_BAR',
        severity: 'LOW',
        timestamp: b.timestamp,
        observedValue: `Range 0 (O=H=L=C=${b.close})`,
        expectedRange: 'High > Low',
        detectionMethod: 'OHLC Zero-Range Check',
        affectedRecord: recordSnapshot,
        explanation: `Zero price range (O=H=L=C=${b.close}); verify if market was halted or synthetic.`,
      });
    }

    if (i > 0) {
      const prevClose = bars[i - 1].close || 1;
      const absLogRet = Math.abs(Math.log(b.close / prevClose));
      if (absLogRet > priceThreshold) {
        const pct = ((b.close - prevClose) / prevClose) * 100;
        const absPct = Math.abs(pct);
        const zScore = stdRet > 0 ? (absLogRet - meanRet) / stdRet : absPct;
        const severity: AnomalySeverity =
          absPct >= 10 || zScore >= 5.0
            ? 'CRITICAL'
            : absPct >= 5 || zScore >= 3.5
            ? 'HIGH'
            : 'MEDIUM';

        anomalies.push({
          id: `pspike-${i}`,
          type: 'PRICE_SPIKE',
          severity,
          timestamp: b.timestamp,
          observedValue: `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
          expectedRange: `±${(priceThreshold * 100).toFixed(2)}%`,
          detectionMethod: '3-Sigma Log-Return Outlier',
          affectedRecord: recordSnapshot,
          explanation: `Single-bar move of ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% exceeded threshold (${(priceThreshold * 100).toFixed(2)}%).`,
        });
      }
    }
  }

  // Sort anomalies chronologically ascending
  anomalies.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  // 3. Quality score calculation with transparent deductions
  let score = 100;
  const scoreBreakdown: QualityScoreDeduction[] = [];
  const totalRows = Math.max(1, quality.totalRows);

  if (quality.invalidRowCount > 0) {
    const ded = Math.min(35, Math.round((quality.invalidRowCount / totalRows) * 50));
    score -= ded;
    scoreBreakdown.push({
      factor: 'Invalid / Missing Rows',
      deduction: ded,
      reason: `${quality.invalidRowCount} of ${quality.totalRows} rows failed schema/OHLC validation.`,
    });
  }

  if (quality.duplicateCount > 0) {
    const ded = Math.min(15, Math.round((quality.duplicateCount / totalRows) * 30));
    score -= ded;
    scoreBreakdown.push({
      factor: 'Duplicate Timestamps',
      deduction: ded,
      reason: `${quality.duplicateCount} duplicate timestamp record(s) removed.`,
    });
  }

  if (missingGaps.length > 0) {
    const ded = Math.min(20, missingGaps.length * 4);
    score -= ded;
    scoreBreakdown.push({
      factor: 'Missing Intervals',
      deduction: ded,
      reason: `${missingGaps.length} unexpected time gap(s) detected.`,
    });
  }

  const nonGapAnomalies = anomalies.filter((a) => a.type !== 'MISSING_INTERVAL').length;
  if (nonGapAnomalies > 0) {
    const ded = Math.min(20, nonGapAnomalies * 2);
    score -= ded;
    scoreBreakdown.push({
      factor: 'Price / Volume Anomalies',
      deduction: ded,
      reason: `${nonGapAnomalies} anomalous observation(s) flagged for review.`,
    });
  }

  if (quality.validRows === 0) {
    score = 0;
    scoreBreakdown.push({
      factor: 'Empty Valid Dataset',
      deduction: 100,
      reason: 'Zero valid OHLCV rows available after validation.',
    });
  } else if (quality.validRows < 25) {
    score = Math.max(0, score - 10);
    scoreBreakdown.push({
      factor: 'Short Sample Size',
      deduction: 10,
      reason: `Only ${quality.validRows} valid bars (< 25 recommended minimum).`,
    });
  }

  score = Math.max(0, Math.min(100, score));
  const grade: DataQualityReport['grade'] =
    score >= 90 ? 'EXCELLENT' : score >= 75 ? 'GOOD' : score >= 50 ? 'FAIR' : 'POOR';

  const counts: Record<AnomalyType, number> = {
    PRICE_SPIKE: 0,
    VOLUME_SPIKE: 0,
    FLAT_BAR: 0,
    ZERO_VOLUME: 0,
    MISSING_INTERVAL: 0,
  };
  const severityDistribution: Record<AnomalySeverity, number> = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    CRITICAL: 0,
  };
  anomalies.forEach((a) => {
    counts[a.type]++;
    severityDistribution[a.severity]++;
  });

  const anomalyDistribution = [
    { type: 'Price Spikes', count: counts.PRICE_SPIKE },
    { type: 'Volume Spikes', count: counts.VOLUME_SPIKE },
    { type: 'Missing Gaps', count: counts.MISSING_INTERVAL },
    { type: 'Flat / Zero Vol', count: counts.FLAT_BAR + counts.ZERO_VOLUME },
    { type: 'Invalid / Dup Rows', count: quality.invalidRowCount + quality.duplicateCount },
  ];

  const validRatio = quality.totalRows > 0 ? Math.round((quality.validRows / quality.totalRows) * 100) : 0;
  const completenessBuckets = [
    { label: 'Schema', validPct: quality.isValid ? 100 : 0 },
    { label: 'Rows', validPct: validRatio },
    { label: 'Uniqueness', validPct: quality.totalRows > 0 ? Math.max(0, 100 - Math.round((quality.duplicateCount / totalRows) * 100)) : 0 },
    { label: 'Continuity', validPct: bars.length > 1 ? Math.max(0, 100 - Math.min(100, missingGaps.length * 15)) : 0 },
    { label: 'Cleanliness', validPct: bars.length > 0 ? Math.max(0, 100 - Math.min(100, nonGapAnomalies * 10)) : 0 },
  ];

  return {
    score,
    grade,
    scoreBreakdown,
    provenance: {
      datasetName: quality.datasetName,
      source: quality.provenance === 'ILLUSTRATIVE_SAMPLE_DATA' ? 'Built-in Educational Dataset' : 'User CSV Upload',
      origin: quality.provenance,
      validatedAtIso,
      version: computeDatasetVersion(bars, quality.datasetName),
      dateRange: `${quality.dateRangeStart || 'N/A'} → ${quality.dateRangeEnd || 'N/A'}`,
    },
    validation: {
      isValid: quality.isValid,
      totalRows: quality.totalRows,
      validRows: quality.validRows,
      duplicateCount: quality.duplicateCount,
      invalidRowCount: quality.invalidRowCount,
      missingValueCount: quality.missingValueCount,
      chronologicalOrder,
      missingIntervalCount: missingGaps.length,
    },
    anomalies,
    severityDistribution,
    anomalyDistribution,
    missingGaps,
    completenessBuckets,
  };
}

export function compareWithBaselineDataset(current: DataQualityReport): DatasetComparison {
  const baselineDs = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const baseline = analyzeDatasetQuality(baselineDs, current.provenance.validatedAtIso);
  return {
    currentName: current.provenance.datasetName,
    baselineName: baseline.provenance.datasetName,
    scoreDelta: current.score - baseline.score,
    validRowsDelta: current.validation.validRows - baseline.validation.validRows,
    anomalyDelta: current.anomalies.length - baseline.anomalies.length,
    baselineScore: baseline.score,
  };
}

export function buildDataQualityReportMarkdown(report: DataQualityReport): string {
  return [
    '# NEXTRADE AI — EDUCATIONAL DATA QUALITY & ANOMALY REPORT',
    '',
    `- **Mode:** READ_ONLY_EDUCATIONAL`,
    `- **Dataset:** ${report.provenance.datasetName}`,
    `- **Source / Origin:** ${report.provenance.source} (${report.provenance.origin})`,
    `- **Version:** ${report.provenance.version}`,
    `- **Validated At:** ${report.provenance.validatedAtIso}`,
    `- **Date Range:** ${report.provenance.dateRange}`,
    '',
    `## Overall Quality Score: ${report.score}/100 (${report.grade})`,
    ...(report.scoreBreakdown.length > 0
      ? report.scoreBreakdown.map((d) => `- **-${d.deduction} pts (${d.factor}):** ${d.reason}`)
      : ['- No deductions: dataset passed all validation and anomaly checks.']),
    '',
    '## Severity Distribution',
    `- CRITICAL: ${report.severityDistribution.CRITICAL} | HIGH: ${report.severityDistribution.HIGH} | MEDIUM: ${report.severityDistribution.MEDIUM} | LOW: ${report.severityDistribution.LOW}`,
    '',
    '## Validation Summary',
    `- Valid / Total Rows: ${report.validation.validRows} / ${report.validation.totalRows}`,
    `- Duplicates Removed: ${report.validation.duplicateCount}`,
    `- Invalid / Missing Rows: ${report.validation.invalidRowCount}`,
    `- Missing Intervals: ${report.validation.missingIntervalCount}`,
    '',
    `## Flagged Anomalies (${report.anomalies.length})`,
    ...(report.anomalies.length > 0
      ? report.anomalies
          .slice(0, 30)
          .map(
            (a) =>
              `- [${a.severity}] ${a.type} @ ${a.timestamp} | Observed: ${a.observedValue} | Expected: ${a.expectedRange} | Method: ${a.detectionMethod} — ${a.explanation}`
          )
      : ['- No anomalies detected.']),
  ].join('\n');
}

export function escapeCsvCell(val: string | number | boolean): string {
  const str = String(val);
  const safe = /^[=+@\t\r]|^-(?!\d)/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildAnomalyInvestigationCsv(report: DataQualityReport): string {
  const esc = escapeCsvCell;
  const header = [
    'id',
    'timestamp',
    'type',
    'severity',
    'detection_method',
    'observed_value',
    'expected_range',
    'explanation',
    'provenance',
    'dataset_version',
  ].join(',');

  const rows = report.anomalies.map((a) =>
    [
      esc(a.id),
      esc(a.timestamp),
      esc(a.type),
      esc(a.severity),
      esc(a.detectionMethod),
      esc(a.observedValue),
      esc(a.expectedRange),
      esc(a.explanation),
      esc(report.provenance.origin),
      esc(report.provenance.version),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}
