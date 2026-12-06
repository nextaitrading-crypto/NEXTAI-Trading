import { escapeCsvCell } from '../lib/dataQualityEngine.ts';
import type { AnomalySeverity, DataQualityReport } from '../lib/dataQualityEngine.ts';

export interface QualityMonitoringSnapshot {
  id: string;
  datasetName: string;
  version: string;
  origin: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  validatedAtIso: string;
  score: number;
  grade: DataQualityReport['grade'];
  isValid: boolean;
  validRows: number;
  totalRows: number;
  completenessPct: number;
  anomalyCount: number;
  severityDistribution: Record<AnomalySeverity, number>;
  anomalyKeys: string[];
  needsReview: boolean;
  reviewReason: string;
}

export interface QualityChangeSummary {
  hasPrevious: boolean;
  currentVersion: string;
  previousVersion: string | null;
  scoreDelta: number;
  completenessDelta: number;
  anomalyDelta: number;
  newlyIntroducedAnomalies: string[];
  resolvedAnomalies: string[];
  explanation: string;
}

const STORAGE_KEY = 'nextrade_phase57_quality_history_v1';
const MAX_SNAPSHOTS = 50;

export function parseMonitoringHistorySafely(raw: string | null): QualityMonitoringSnapshot[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.datasetName === 'string' &&
        typeof item.version === 'string' &&
        typeof item.score === 'number' &&
        typeof item.validatedAtIso === 'string'
    );
  } catch {
    return [];
  }
}

function safeReadHistory(): QualityMonitoringSnapshot[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseMonitoringHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(
      0,
      MAX_SNAPSHOTS
    );
  } catch {
    return [];
  }
}

function safeWriteHistory(items: QualityMonitoringSnapshot[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function toMonitoringSnapshot(report: DataQualityReport): QualityMonitoringSnapshot {
  const completenessPct =
    report.completenessBuckets.length > 0
      ? Math.round(
          report.completenessBuckets.reduce((sum, b) => sum + b.validPct, 0) /
            report.completenessBuckets.length
        )
      : 0;

  const hasCriticalOrHigh =
    report.severityDistribution.CRITICAL > 0 || report.severityDistribution.HIGH > 0;
  const needsReview = !report.validation.isValid || report.score < 85 || hasCriticalOrHigh;

  const reasons: string[] = [];
  if (!report.validation.isValid) reasons.push('Validation failed');
  if (report.score < 85) reasons.push(`Score ${report.score}/100 < 85`);
  if (report.severityDistribution.CRITICAL > 0) reasons.push(`${report.severityDistribution.CRITICAL} CRITICAL`);
  if (report.severityDistribution.HIGH > 0) reasons.push(`${report.severityDistribution.HIGH} HIGH`);

  return {
    id: `${report.provenance.version}-${report.provenance.validatedAtIso}`,
    datasetName: report.provenance.datasetName,
    version: report.provenance.version,
    origin: report.provenance.origin,
    validatedAtIso: report.provenance.validatedAtIso,
    score: report.score,
    grade: report.grade,
    isValid: report.validation.isValid,
    validRows: report.validation.validRows,
    totalRows: report.validation.totalRows,
    completenessPct,
    anomalyCount: report.anomalies.length,
    severityDistribution: { ...report.severityDistribution },
    anomalyKeys: report.anomalies.map((a) => `${a.type}@${a.timestamp.slice(0, 16)}`),
    needsReview,
    reviewReason: reasons.length > 0 ? reasons.join(' · ') : 'Healthy',
  };
}

export function detectQualityChanges(
  current: QualityMonitoringSnapshot,
  previous: QualityMonitoringSnapshot | null
): QualityChangeSummary {
  if (!previous) {
    return {
      hasPrevious: false,
      currentVersion: current.version,
      previousVersion: null,
      scoreDelta: 0,
      completenessDelta: 0,
      anomalyDelta: 0,
      newlyIntroducedAnomalies: [],
      resolvedAnomalies: [],
      explanation: 'Initial monitoring snapshot recorded; no prior version available for comparison.',
    };
  }

  const prevSet = new Set(previous.anomalyKeys);
  const currSet = new Set(current.anomalyKeys);
  const newlyIntroducedAnomalies = current.anomalyKeys.filter((k) => !prevSet.has(k));
  const resolvedAnomalies = previous.anomalyKeys.filter((k) => !currSet.has(k));

  const scoreDelta = current.score - previous.score;
  const completenessDelta = current.completenessPct - previous.completenessPct;
  const anomalyDelta = current.anomalyCount - previous.anomalyCount;

  const parts: string[] = [];
  if (scoreDelta > 0) {
    parts.push(`Quality score improved by +${scoreDelta} pts (${previous.score} → ${current.score})`);
  } else if (scoreDelta < 0) {
    parts.push(`Quality score decreased by ${scoreDelta} pts (${previous.score} → ${current.score})`);
  } else {
    parts.push(`Quality score unchanged at ${current.score}/100`);
  }

  if (newlyIntroducedAnomalies.length > 0) {
    parts.push(`${newlyIntroducedAnomalies.length} new anomaly(ies) detected`);
  }
  if (resolvedAnomalies.length > 0) {
    parts.push(`${resolvedAnomalies.length} prior anomaly(ies) resolved`);
  }
  if (current.validRows !== previous.validRows) {
    parts.push(`valid rows changed (${previous.validRows} → ${current.validRows})`);
  }

  return {
    hasPrevious: true,
    currentVersion: current.version,
    previousVersion: previous.version,
    scoreDelta,
    completenessDelta,
    anomalyDelta,
    newlyIntroducedAnomalies,
    resolvedAnomalies,
    explanation: `${parts.join('; ')}.`,
  };
}

export function buildQualityTrendsMarkdown(
  snapshots: QualityMonitoringSnapshot[],
  changeSummary: QualityChangeSummary
): string {
  return [
    '# NEXTRADE AI — DATA QUALITY MONITORING & TRENDS REPORT',
    '',
    '- **Mode:** READ_ONLY_EDUCATIONAL',
    `- **Monitored Snapshots:** ${snapshots.length}`,
    '- **Methodology:** Observed validation evaluations only (no fabricated historical quality scores).',
    '',
    '## Latest Quality Change Detection',
    `- Current Version: ${changeSummary.currentVersion}`,
    `- Previous Version: ${changeSummary.previousVersion || 'None'}`,
    `- Score Δ: ${changeSummary.scoreDelta >= 0 ? '+' : ''}${changeSummary.scoreDelta}`,
    `- Completeness Δ: ${changeSummary.completenessDelta >= 0 ? '+' : ''}${changeSummary.completenessDelta}%`,
    `- Summary: ${changeSummary.explanation}`,
    '',
    '## Monitoring History',
    ...snapshots.map(
      (s) =>
        `- ${s.validatedAtIso} | ${s.datasetName} (${s.version}, ${s.origin}) | Score: ${s.score}/100 (${s.grade}) | Completeness: ${s.completenessPct}% | Anomalies: ${s.anomalyCount} | Review: ${s.needsReview ? s.reviewReason : 'OK'}`
    ),
  ].join('\n');
}

export function buildQualityTrendsCsv(snapshots: QualityMonitoringSnapshot[]): string {
  const esc = escapeCsvCell;
  const header = [
    'validated_at',
    'dataset_name',
    'version',
    'provenance',
    'is_valid',
    'score',
    'grade',
    'completeness_pct',
    'valid_rows',
    'total_rows',
    'anomaly_count',
    'critical',
    'high',
    'medium',
    'low',
    'needs_review',
    'review_reason',
  ].join(',');

  const rows = snapshots.map((s) =>
    [
      esc(s.validatedAtIso),
      esc(s.datasetName),
      esc(s.version),
      esc(s.origin),
      esc(s.isValid),
      esc(s.score),
      esc(s.grade),
      esc(s.completenessPct),
      esc(s.validRows),
      esc(s.totalRows),
      esc(s.anomalyCount),
      esc(s.severityDistribution.CRITICAL),
      esc(s.severityDistribution.HIGH),
      esc(s.severityDistribution.MEDIUM),
      esc(s.severityDistribution.LOW),
      esc(s.needsReview),
      esc(s.reviewReason),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export class DataQualityMonitorStore {
  private snapshots: QualityMonitoringSnapshot[] = [];
  private listeners = new Set<(snapshots: QualityMonitoringSnapshot[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.snapshots = safeReadHistory().slice(0, MAX_SNAPSHOTS);
    }
  }

  getSnapshots(): QualityMonitoringSnapshot[] {
    return [...this.snapshots];
  }

  subscribe(listener: (snapshots: QualityMonitoringSnapshot[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshots());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) {
      safeWriteHistory(this.snapshots);
    }
    const copy = this.getSnapshots();
    this.listeners.forEach((fn) => fn(copy));
  }

  recordReport(report: DataQualityReport): QualityMonitoringSnapshot {
    const snap = toMonitoringSnapshot(report);
    const latest = this.snapshots[0];
    // Deduplicate identical consecutive evaluations of the same dataset version
    if (
      latest &&
      latest.version === snap.version &&
      latest.score === snap.score &&
      latest.anomalyCount === snap.anomalyCount &&
      latest.datasetName === snap.datasetName
    ) {
      return latest;
    }

    this.snapshots = [snap, ...this.snapshots].slice(0, MAX_SNAPSHOTS);
    this.emit();
    return snap;
  }

  clearHistory(): void {
    this.snapshots = [];
    this.emit();
  }
}

export const dataQualityMonitorService = new DataQualityMonitorStore(true);
