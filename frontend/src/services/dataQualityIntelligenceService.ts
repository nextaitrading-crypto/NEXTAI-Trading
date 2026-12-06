import { escapeCsvCell } from '../lib/dataQualityEngine.ts';
import type { DataQualityReport } from '../lib/dataQualityEngine.ts';
import type { QualityMonitoringSnapshot } from './dataQualityMonitorService.ts';

export type RecommendationPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type RecommendationStatus = 'PENDING' | 'REVIEWED' | 'RESOLVED' | 'DISMISSED';

export interface QualityRecommendation {
  id: string;
  ruleKey: string;
  priority: RecommendationPriority;
  status: RecommendationStatus;
  title: string;
  reason: string;
  expectedBenefit: string;
  evidence: string;
  provenance: string;
  updatedAtIso: string;
}

export interface DatasetHealthSummary {
  overallHealth: 'HEALTHY' | 'ATTENTION' | 'AT_RISK';
  measuredScore: number;
  strengths: string[];
  weaknesses: string[];
  recurringAnomalies: Array<{ type: string; occurrences: number }>;
  unresolvedCount: number;
  generatedExplanation: string;
}

const STORAGE_KEY = 'nextrade_phase57_intelligence_recs_v1';

export function parseRecommendationsSafely(raw: string | null): QualityRecommendation[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        typeof r.ruleKey === 'string' &&
        typeof r.status === 'string' &&
        typeof r.title === 'string'
    );
  } catch {
    return [];
  }
}

function safeReadRecs(): QualityRecommendation[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseRecommendationsSafely(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function safeWriteRecs(recs: QualityRecommendation[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recs));
  } catch {
    // Ignore storage errors
  }
}

interface CandidateRule {
  ruleKey: string;
  priority: RecommendationPriority;
  title: string;
  reason: string;
  expectedBenefit: string;
  evidence: string;
}

export function deriveCandidateRecommendations(
  report: DataQualityReport,
  snapshots: QualityMonitoringSnapshot[]
): CandidateRule[] {
  const candidates: CandidateRule[] = [];

  if (!report.validation.isValid || report.validation.validRows === 0) {
    candidates.push({
      ruleKey: 'EMPTY_OR_INVALID_SCHEMA',
      priority: 'CRITICAL',
      title: 'Fix invalid CSV schema or malformed OHLCV rows',
      reason: `${report.validation.invalidRowCount} row(s) failed timestamp, numeric, or High/Low bounds validation.`,
      expectedBenefit: 'Restores valid bar ingestion and unlocks reliable historical & backtest analysis.',
      evidence: `validRows=${report.validation.validRows}, invalidRowCount=${report.validation.invalidRowCount}`,
    });
  }

  if (report.severityDistribution.CRITICAL > 0) {
    const sample = report.anomalies.find((a) => a.severity === 'CRITICAL');
    candidates.push({
      ruleKey: 'CRITICAL_PRICE_OUTLIER',
      priority: 'CRITICAL',
      title: 'Audit critical single-bar price spikes',
      reason: `Detected ${report.severityDistribution.CRITICAL} CRITICAL price outlier(s) exceeding >=10% or >=5-sigma threshold.`,
      expectedBenefit: 'Prevents distorted volatility estimates and false breakout signals.',
      evidence: sample ? `${sample.type} @ ${sample.timestamp} (${sample.observedValue})` : `CRITICAL=${report.severityDistribution.CRITICAL}`,
    });
  }

  if (report.severityDistribution.HIGH > 0) {
    candidates.push({
      ruleKey: 'HIGH_SEVERITY_ANOMALIES',
      priority: 'HIGH',
      title: 'Inspect high-severity volume spikes or interval gaps',
      reason: `Flagged ${report.severityDistribution.HIGH} HIGH-severity anomaly observation(s).`,
      expectedBenefit: 'Improves continuity and volume-weighted indicator accuracy.',
      evidence: `HIGH=${report.severityDistribution.HIGH}, missingIntervals=${report.validation.missingIntervalCount}`,
    });
  }

  const reviewSnapshots = snapshots.filter((s) => s.needsReview);
  if (reviewSnapshots.length >= 2) {
    candidates.push({
      ruleKey: 'RECURRING_QUALITY_ISSUES',
      priority: 'HIGH',
      title: 'Address recurring quality issues across monitored versions',
      reason: `${reviewSnapshots.length} monitored dataset snapshots have been flagged as needing review.`,
      expectedBenefit: 'Eliminates repeated ingestion failures and stabilizes dataset quality trend.',
      evidence: `snapshotsNeedingReview=${reviewSnapshots.length}/${snapshots.length}`,
    });
  }

  if (report.validation.duplicateCount > 0) {
    candidates.push({
      ruleKey: 'DUPLICATE_TIMESTAMPS',
      priority: 'MEDIUM',
      title: 'Deduplicate timestamps in source dataset',
      reason: `Removed ${report.validation.duplicateCount} duplicate timestamp record(s) during validation.`,
      expectedBenefit: 'Ensures each bar represents a unique chronological interval.',
      evidence: `duplicateCount=${report.validation.duplicateCount}`,
    });
  }

  if (report.validation.missingIntervalCount > 0) {
    candidates.push({
      ruleKey: 'MISSING_INTERVAL_GAPS',
      priority: 'MEDIUM',
      title: 'Verify missing bar intervals against exchange calendar',
      reason: `Detected ${report.validation.missingIntervalCount} interval gap(s) exceeding expected cadence.`,
      expectedBenefit: 'Clarifies whether gaps reflect market holidays or dropped records.',
      evidence: `missingIntervalCount=${report.validation.missingIntervalCount}`,
    });
  }

  if (report.validation.validRows > 0 && report.validation.validRows < 25) {
    candidates.push({
      ruleKey: 'SHORT_SAMPLE_SIZE',
      priority: 'MEDIUM',
      title: 'Provide at least 25 valid bars for indicator warmup',
      reason: `Dataset contains ${report.validation.validRows} valid bar(s), below the 25-bar warmup minimum.`,
      expectedBenefit: 'Enables 20-bar rolling volatility, EMA(20), and causal backtest evaluation.',
      evidence: `validRows=${report.validation.validRows} (< 25)`,
    });
  }

  if (report.severityDistribution.LOW > 0) {
    candidates.push({
      ruleKey: 'LOW_SEVERITY_FLAT_OR_ZERO_VOL',
      priority: 'LOW',
      title: 'Review zero-volume or flat OHLC bars',
      reason: `Detected ${report.severityDistribution.LOW} LOW-severity flat or zero-volume observation(s).`,
      expectedBenefit: 'Confirms whether flat bars represent halted sessions or synthetic placeholders.',
      evidence: `LOW=${report.severityDistribution.LOW}`,
    });
  }

  return candidates;
}

export function buildDatasetHealthSummary(
  report: DataQualityReport,
  snapshots: QualityMonitoringSnapshot[],
  recommendations: QualityRecommendation[]
): DatasetHealthSummary {
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (report.validation.isValid) strengths.push('Schema & OHLC bounds passed validation');
  else weaknesses.push(`${report.validation.invalidRowCount} invalid/missing rows failed schema checks`);

  if (report.validation.chronologicalOrder) strengths.push('Timestamps strictly chronological');
  else weaknesses.push('Timestamps not in chronological order');

  if (report.validation.duplicateCount === 0) strengths.push('Zero duplicate timestamps');
  else weaknesses.push(`${report.validation.duplicateCount} duplicate timestamps detected`);

  if (report.anomalies.length === 0) strengths.push('Zero price, volume, or interval anomalies');
  else weaknesses.push(`${report.anomalies.length} total anomaly observation(s) flagged`);

  // Recurring anomaly types across monitoring history
  const typeCounts = new Map<string, number>();
  snapshots.forEach((s) => {
    const seenInSnap = new Set<string>();
    s.anomalyKeys.forEach((k) => {
      const t = k.split('@')[0];
      if (t && !seenInSnap.has(t)) {
        seenInSnap.add(t);
        typeCounts.set(t, (typeCounts.get(t) || 0) + 1);
      }
    });
  });

  const recurringAnomalies = Array.from(typeCounts.entries())
    .map(([type, occurrences]) => ({ type, occurrences }))
    .filter((x) => x.occurrences >= 2 || report.anomalies.some((a) => a.type === x.type))
    .sort((a, b) => b.occurrences - a.occurrences);

  const unresolvedCount = recommendations.filter((r) => r.status !== 'RESOLVED').length;

  const overallHealth: DatasetHealthSummary['overallHealth'] =
    !report.validation.isValid || report.score < 60 || report.severityDistribution.CRITICAL > 0
      ? 'AT_RISK'
      : report.score < 90 || unresolvedCount > 0
      ? 'ATTENTION'
      : 'HEALTHY';

  const generatedExplanation =
    overallHealth === 'HEALTHY'
      ? `Measured score ${report.score}/100 (${report.grade}) with ${unresolvedCount} unresolved recommendations. Dataset is suitable for educational historical analysis.`
      : `Measured score ${report.score}/100 (${report.grade}) with ${unresolvedCount} unresolved recommendation(s). Review flagged evidence before relying on educational backtest outputs.`;

  return {
    overallHealth,
    measuredScore: report.score,
    strengths,
    weaknesses,
    recurringAnomalies,
    unresolvedCount,
    generatedExplanation,
  };
}

export function buildIntelligenceReportMarkdown(
  summary: DatasetHealthSummary,
  recommendations: QualityRecommendation[],
  provenance: string
): string {
  return [
    '# NEXTRADE AI — DATA QUALITY INTELLIGENCE & RECOMMENDATIONS',
    '',
    '- **Mode:** READ_ONLY_EDUCATIONAL',
    `- **Provenance:** ${provenance}`,
    `- **Overall Dataset Health:** ${summary.overallHealth} (Measured Score: ${summary.measuredScore}/100)`,
    `- **Unresolved Recommendations:** ${summary.unresolvedCount}`,
    '',
    '## Strengths (Measured)',
    ...(summary.strengths.length > 0 ? summary.strengths.map((s) => `- ${s}`) : ['- None']),
    '',
    '## Weaknesses (Measured)',
    ...(summary.weaknesses.length > 0 ? summary.weaknesses.map((w) => `- ${w}`) : ['- None']),
    '',
    '## Generated Educational Explanation',
    `- ${summary.generatedExplanation}`,
    '',
    `## Recommendations (${recommendations.length})`,
    ...recommendations.map(
      (r) =>
        `- [${r.priority}] (${r.status}) ${r.title} — Reason: ${r.reason} | Expected Benefit: ${r.expectedBenefit} | Evidence: ${r.evidence}`
    ),
  ].join('\n');
}

export function buildIntelligenceRecommendationsCsv(
  recommendations: QualityRecommendation[],
  provenance: string
): string {
  const esc = escapeCsvCell;
  const header = [
    'rule_key',
    'priority',
    'status',
    'title',
    'reason',
    'expected_benefit',
    'evidence',
    'provenance',
    'updated_at',
  ].join(',');
  const rows = recommendations.map((r) =>
    [
      esc(r.ruleKey),
      esc(r.priority),
      esc(r.status),
      esc(r.title),
      esc(r.reason),
      esc(r.expectedBenefit),
      esc(r.evidence),
      esc(provenance),
      esc(r.updatedAtIso),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export class DataQualityIntelligenceStore {
  private recs: QualityRecommendation[] = [];
  private listeners = new Set<(recs: QualityRecommendation[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.recs = safeReadRecs();
    }
  }

  getRecommendations(): QualityRecommendation[] {
    return [...this.recs];
  }

  subscribe(listener: (recs: QualityRecommendation[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getRecommendations());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteRecs(this.recs);
    const copy = this.getRecommendations();
    this.listeners.forEach((fn) => fn(copy));
  }

  /**
   * Re-evaluates recommendation statuses strictly from actual validation results.
   * Never marks issues RESOLVED if current dataset is invalid.
   */
  evaluate(report: DataQualityReport, snapshots: QualityMonitoringSnapshot[]): QualityRecommendation[] {
    const candidates = deriveCandidateRecommendations(report, snapshots);
    const activeKeys = new Set(candidates.map((c) => c.ruleKey));
    const nowIso = report.provenance.validatedAtIso || new Date().toISOString();
    const canConfirmResolved = report.validation.isValid && report.validation.validRows > 0;

    const byKey = new Map<string, QualityRecommendation>();
    this.recs.forEach((r) => byKey.set(r.ruleKey, r));

    // 1. Update or add currently active recommendations
    candidates.forEach((c) => {
      const existing = byKey.get(c.ruleKey);
      const nextStatus: RecommendationStatus =
        existing && (existing.status === 'REVIEWED' || existing.status === 'DISMISSED')
          ? existing.status
          : 'PENDING';
      byKey.set(c.ruleKey, {
        id: existing?.id || `rec-${c.ruleKey}`,
        ruleKey: c.ruleKey,
        priority: c.priority,
        status: nextStatus,
        title: c.title,
        reason: c.reason,
        expectedBenefit: c.expectedBenefit,
        evidence: c.evidence,
        provenance: report.provenance.origin,
        updatedAtIso: nowIso,
      });
    });

    // 2. Only transition cleared rules to RESOLVED when a valid dataset confirms it
    if (canConfirmResolved) {
      byKey.forEach((rec, key) => {
        if (!activeKeys.has(key) && rec.status !== 'RESOLVED') {
          byKey.set(key, {
            ...rec,
            status: 'RESOLVED',
            updatedAtIso: nowIso,
          });
        }
      });
    }

    const priorityRank: Record<RecommendationPriority, number> = {
      CRITICAL: 0,
      HIGH: 1,
      MEDIUM: 2,
      LOW: 3,
    };
    this.recs = Array.from(byKey.values()).sort(
      (a, b) => priorityRank[a.priority] - priorityRank[b.priority]
    );
    this.emit();
    return this.getRecommendations();
  }

  markAsReviewed(id: string): void {
    let changed = false;
    this.recs = this.recs.map((r) => {
      if (r.id === id && r.status === 'PENDING') {
        changed = true;
        return { ...r, status: 'REVIEWED', updatedAtIso: new Date().toISOString() };
      }
      return r;
    });
    if (changed) this.emit();
  }

  dismissRecommendation(id: string): void {
    let changed = false;
    this.recs = this.recs.map((r) => {
      if (r.id === id && (r.status === 'PENDING' || r.status === 'REVIEWED')) {
        changed = true;
        return { ...r, status: 'DISMISSED', updatedAtIso: new Date().toISOString() };
      }
      return r;
    });
    if (changed) this.emit();
  }

  reopenRecommendation(id: string): void {
    let changed = false;
    this.recs = this.recs.map((r) => {
      if (r.id === id && r.status !== 'PENDING') {
        changed = true;
        return { ...r, status: 'PENDING', updatedAtIso: new Date().toISOString() };
      }
      return r;
    });
    if (changed) this.emit();
  }

  clearHistory(): void {
    this.recs = [];
    this.emit();
  }
}

export const dataQualityIntelligenceService = new DataQualityIntelligenceStore(true);
