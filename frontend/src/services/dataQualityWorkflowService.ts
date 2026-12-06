import { analyzeDatasetQuality, escapeCsvCell } from '../lib/dataQualityEngine.ts';
import type { AnomalySeverity, DataQualityReport } from '../lib/dataQualityEngine.ts';
import type { ParsedHistoricalDataset } from '../lib/historicalBacktest.ts';
import {
  dataQualityMonitorService,
  DataQualityMonitorStore,
  detectQualityChanges,
} from './dataQualityMonitorService.ts';
import type { QualityChangeSummary, QualityMonitoringSnapshot } from './dataQualityMonitorService.ts';
import {
  dataQualityIntelligenceService,
  DataQualityIntelligenceStore,
} from './dataQualityIntelligenceService.ts';

export type WorkflowEventType = 'VALIDATION_RUN' | 'REVIEW_ACTION' | 'DATASET_COMPARISON';
export type WorkflowOutcome = 'SUCCESS' | 'WARNING' | 'FAILED';

export interface WorkflowHistoryEntry {
  id: string;
  eventType: WorkflowEventType;
  outcome: WorkflowOutcome;
  datasetName: string;
  datasetVersion: string;
  provenance: string;
  summary: string;
  timestampIso: string;
}

export interface VersionComparisonResult {
  change: QualityChangeSummary;
  severityDeltas: Record<AnomalySeverity, number>;
  snapshotA: QualityMonitoringSnapshot;
  snapshotB: QualityMonitoringSnapshot;
}

export interface WorkflowRunState {
  status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'WARNING' | 'FAILED';
  activeKey: string | null;
  message: string;
}

const STORAGE_KEY = 'nextrade_phase57_workflow_history_v1';
const MAX_HISTORY = 100;

export function parseWorkflowHistorySafely(raw: string | null): WorkflowHistoryEntry[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.eventType === 'string' &&
        typeof item.outcome === 'string' &&
        typeof item.datasetName === 'string' &&
        typeof item.datasetVersion === 'string' &&
        typeof item.provenance === 'string' &&
        typeof item.summary === 'string' &&
        typeof item.timestampIso === 'string'
    );
  } catch {
    return [];
  }
}

function safeReadWorkflowHistory(): WorkflowHistoryEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseWorkflowHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

function safeWriteWorkflowHistory(entries: WorkflowHistoryEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage errors
  }
}

export function buildWorkflowHistoryMarkdown(
  entries: WorkflowHistoryEntry[],
  provenanceLabel = 'READ_ONLY_EDUCATIONAL'
): string {
  return [
    '# NEXTRADE AI — DATA QUALITY WORKFLOW AUDIT REPORT',
    '',
    `- **Mode:** ${provenanceLabel}`,
    '- **Methodology:** Deterministic workflow audit log recording validation runs, review transitions, and dataset comparisons.',
    `- **Total Recorded Events:** ${entries.length}`,
    '',
    '## Workflow History',
    ...(entries.length > 0
      ? entries.map(
          (e) =>
            `- [${e.outcome}] ${e.eventType} @ ${e.timestampIso} | ${e.datasetName} (${e.datasetVersion}, ${e.provenance}) — ${e.summary}`
        )
      : ['- No workflow events recorded yet.']),
  ].join('\n');
}

export function buildWorkflowHistoryCsv(entries: WorkflowHistoryEntry[]): string {
  const esc = escapeCsvCell;
  const header = [
    'timestamp',
    'event_type',
    'outcome',
    'dataset_name',
    'dataset_version',
    'provenance',
    'summary',
  ].join(',');

  const rows = entries.map((e) =>
    [
      esc(e.timestampIso),
      esc(e.eventType),
      esc(e.outcome),
      esc(e.datasetName),
      esc(e.datasetVersion),
      esc(e.provenance),
      esc(e.summary),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export class DataQualityWorkflowStore {
  private history: WorkflowHistoryEntry[] = [];
  private runState: WorkflowRunState = {
    status: 'IDLE',
    activeKey: null,
    message: 'Ready to validate datasets.',
  };
  private listeners = new Set<(state: { history: WorkflowHistoryEntry[]; runState: WorkflowRunState }) => void>();
  private persist: boolean;
  private monitorStore: DataQualityMonitorStore;
  private intelligenceStore: DataQualityIntelligenceStore;

  constructor(
    persist = true,
    monitorStore: DataQualityMonitorStore = dataQualityMonitorService,
    intelligenceStore: DataQualityIntelligenceStore = dataQualityIntelligenceService
  ) {
    this.persist = persist;
    this.monitorStore = monitorStore;
    this.intelligenceStore = intelligenceStore;
    if (persist) {
      this.history = safeReadWorkflowHistory();
    }
  }

  getState(): { history: WorkflowHistoryEntry[]; runState: WorkflowRunState } {
    return {
      history: [...this.history],
      runState: { ...this.runState },
    };
  }

  subscribe(
    listener: (state: { history: WorkflowHistoryEntry[]; runState: WorkflowRunState }) => void
  ): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteWorkflowHistory(this.history);
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  private appendHistory(entry: Omit<WorkflowHistoryEntry, 'id'>): WorkflowHistoryEntry {
    const full: WorkflowHistoryEntry = {
      ...entry,
      id: `wf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    this.history = [full, ...this.history].slice(0, MAX_HISTORY);
    this.emit();
    return full;
  }

  /**
   * Executes an automated validation workflow while preventing duplicate simultaneous runs for the same dataset.
   */
  runValidationWorkflow(
    dataset: ParsedHistoricalDataset,
    options?: { simulateInFlightLock?: boolean }
  ): { skipped: boolean; report?: DataQualityReport; reason?: string } {
    const key = `${dataset.quality.datasetName}::${dataset.quality.totalRows}::${dataset.quality.dateRangeStart || 'na'}`;

    if (this.runState.activeKey === key) {
      return {
        skipped: true,
        reason: `Validation already in progress for ${dataset.quality.datasetName}.`,
      };
    }

    this.runState = {
      status: 'RUNNING',
      activeKey: key,
      message: `Validating ${dataset.quality.datasetName}...`,
    };
    this.emit();

    if (options?.simulateInFlightLock) {
      return { skipped: false };
    }

    const report = analyzeDatasetQuality(dataset);
    this.monitorStore.recordReport(report);
    this.intelligenceStore.evaluate(report, this.monitorStore.getSnapshots());

    const outcome: WorkflowOutcome = !report.validation.isValid
      ? 'FAILED'
      : report.score < 85 || report.anomalies.length > 0
      ? 'WARNING'
      : 'SUCCESS';

    this.runState = {
      status: outcome === 'FAILED' ? 'FAILED' : outcome === 'WARNING' ? 'WARNING' : 'COMPLETED',
      activeKey: null,
      message:
        outcome === 'FAILED'
          ? `Validation failed for ${report.provenance.datasetName} (Score: ${report.score}/100).`
          : outcome === 'WARNING'
          ? `Validation completed with warnings for ${report.provenance.datasetName} (Score: ${report.score}/100).`
          : `Validation passed for ${report.provenance.datasetName} (Score: ${report.score}/100).`,
    };

    this.appendHistory({
      eventType: 'VALIDATION_RUN',
      outcome,
      datasetName: report.provenance.datasetName,
      datasetVersion: report.provenance.version,
      provenance: report.provenance.origin,
      summary: this.runState.message,
      timestampIso: report.provenance.validatedAtIso,
    });

    return { skipped: false, report };
  }

  releaseLock(): void {
    this.runState = { status: 'IDLE', activeKey: null, message: 'Ready to validate datasets.' };
    this.emit();
  }

  recordReviewAction(
    action: 'REVIEW' | 'DISMISS' | 'REOPEN',
    recId: string,
    recTitle: string,
    datasetName: string,
    datasetVersion: string,
    provenance: string
  ): void {
    if (action === 'REVIEW') this.intelligenceStore.markAsReviewed(recId);
    else if (action === 'DISMISS') this.intelligenceStore.dismissRecommendation(recId);
    else this.intelligenceStore.reopenRecommendation(recId);

    this.appendHistory({
      eventType: 'REVIEW_ACTION',
      outcome: 'SUCCESS',
      datasetName,
      datasetVersion,
      provenance,
      summary: `${action} applied to recommendation: ${recTitle}`,
      timestampIso: new Date().toISOString(),
    });
  }

  compareSnapshots(
    snapshotA: QualityMonitoringSnapshot,
    snapshotB: QualityMonitoringSnapshot
  ): VersionComparisonResult {
    const change = detectQualityChanges(snapshotA, snapshotB);
    const severityDeltas: Record<AnomalySeverity, number> = {
      CRITICAL: snapshotA.severityDistribution.CRITICAL - snapshotB.severityDistribution.CRITICAL,
      HIGH: snapshotA.severityDistribution.HIGH - snapshotB.severityDistribution.HIGH,
      MEDIUM: snapshotA.severityDistribution.MEDIUM - snapshotB.severityDistribution.MEDIUM,
      LOW: snapshotA.severityDistribution.LOW - snapshotB.severityDistribution.LOW,
    };

    this.appendHistory({
      eventType: 'DATASET_COMPARISON',
      outcome: change.scoreDelta < 0 ? 'WARNING' : 'SUCCESS',
      datasetName: `${snapshotA.datasetName} vs ${snapshotB.datasetName}`,
      datasetVersion: `${snapshotA.version} vs ${snapshotB.version}`,
      provenance: snapshotA.origin,
      summary: change.explanation,
      timestampIso: new Date().toISOString(),
    });

    return { change, severityDeltas, snapshotA, snapshotB };
  }

  clearHistory(): void {
    this.history = [];
    this.emit();
  }
}

export const dataQualityWorkflowService = new DataQualityWorkflowStore(true);
