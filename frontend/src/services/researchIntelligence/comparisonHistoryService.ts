import type { DatasetComparisonReport } from './types.ts';

const STORAGE_KEY = 'nextrade_phase59_comparison_history_v1';
const MAX_COMPARISONS = 50;

export function parseComparisonHistorySafely(raw: string | null): DatasetComparisonReport[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.datasetARef === 'string' &&
        typeof item.datasetBRef === 'string' &&
        typeof item.compatibilityStatus === 'string' &&
        typeof item.summary === 'string' &&
        typeof item.createdAtIso === 'string' &&
        Array.isArray(item.rows)
    );
  } catch {
    return [];
  }
}

function safeRead(): DatasetComparisonReport[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseComparisonHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(
      0,
      MAX_COMPARISONS
    );
  } catch {
    return [];
  }
}

function safeWrite(items: DatasetComparisonReport[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class ComparisonHistoryStore {
  private reports: DatasetComparisonReport[] = [];
  private listeners = new Set<(reports: DatasetComparisonReport[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.reports = safeRead();
    }
  }

  getReports(): DatasetComparisonReport[] {
    return [...this.reports];
  }

  subscribe(listener: (reports: DatasetComparisonReport[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getReports());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWrite(this.reports);
    const copy = this.getReports();
    this.listeners.forEach((fn) => fn(copy));
  }

  saveComparison(report: DatasetComparisonReport): DatasetComparisonReport {
    const deduped = this.reports.filter((r) => r.id !== report.id);
    this.reports = [report, ...deduped].slice(0, MAX_COMPARISONS);
    this.emit();
    return report;
  }

  deleteComparison(id: string): void {
    const next = this.reports.filter((r) => r.id !== id);
    if (next.length === this.reports.length) return;
    this.reports = next;
    this.emit();
  }

  clearAll(): void {
    this.reports = [];
    this.emit();
  }
}

export const comparisonHistoryService = new ComparisonHistoryStore(true);
