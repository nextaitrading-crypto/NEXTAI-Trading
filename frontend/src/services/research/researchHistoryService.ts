import type { ResearchReport } from './types.ts';

const STORAGE_KEY = 'nextrade_phase58_research_history_v1';
const MAX_REPORTS = 50;

export function parseResearchHistorySafely(raw: string | null): ResearchReport[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.datasetName === 'string' &&
          typeof item.datasetVersion === 'string' &&
          typeof item.provenance === 'string' &&
          typeof item.createdAtIso === 'string' &&
          Array.isArray(item.observedResults) &&
          Array.isArray(item.educationalInterpretation) &&
          Array.isArray(item.limitations)
      )
      .map((item) => ({
        ...item,
        reportVersion: typeof item.reportVersion === 'number' ? item.reportVersion : 1,
        includedSections: Array.isArray(item.includedSections) ? item.includedSections : [],
        sections: Array.isArray(item.sections) ? item.sections : [],
        evidenceNotes: Array.isArray(item.evidenceNotes) ? item.evidenceNotes : [],
      }));
  } catch {
    return [];
  }
}

function safeReadHistory(): ResearchReport[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseResearchHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(0, MAX_REPORTS);
  } catch {
    return [];
  }
}

function safeWriteHistory(reports: ResearchReport[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class ResearchHistoryStore {
  private reports: ResearchReport[] = [];
  private listeners = new Set<(reports: ResearchReport[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.reports = safeReadHistory();
    }
  }

  getReports(): ResearchReport[] {
    return [...this.reports];
  }

  subscribe(listener: (reports: ResearchReport[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getReports());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteHistory(this.reports);
    const copy = this.getReports();
    this.listeners.forEach((fn) => fn(copy));
  }

  saveReport(report: ResearchReport): ResearchReport {
    const existingMaxVersion = this.reports
      .filter((r) => r.title === report.title && r.datasetName === report.datasetName)
      .reduce((max, r) => Math.max(max, r.reportVersion || 1), 0);
    const nextVersion = existingMaxVersion > 0 ? existingMaxVersion + 1 : report.reportVersion || 1;
    const versioned: ResearchReport = { ...report, reportVersion: nextVersion };

    const deduped = this.reports.filter((r) => r.id !== report.id);
    this.reports = [versioned, ...deduped].slice(0, MAX_REPORTS);
    this.emit();
    return versioned;
  }

  deleteReport(id: string): void {
    const next = this.reports.filter((r) => r.id !== id);
    if (next.length === this.reports.length) return;
    this.reports = next;
    this.emit();
  }

  clearHistory(): void {
    this.reports = [];
    this.emit();
  }
}

export const researchHistoryService = new ResearchHistoryStore(true);
