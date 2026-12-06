import type {
  IntelligenceEventType,
  IntelligenceHistoryEntry,
  IntelligenceOutcome,
} from './types.ts';

const STORAGE_KEY = 'nextrade_phase59_intel_history_v1';
const MAX_HISTORY = 100;

export function parseIntelligenceHistorySafely(raw: string | null): IntelligenceHistoryEntry[] {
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
        typeof item.datasetRef === 'string' &&
        typeof item.provenance === 'string' &&
        typeof item.summary === 'string' &&
        typeof item.timestampIso === 'string'
    );
  } catch {
    return [];
  }
}

function safeReadHistory(): IntelligenceHistoryEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseIntelligenceHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(
      0,
      MAX_HISTORY
    );
  } catch {
    return [];
  }
}

function safeWriteHistory(entries: IntelligenceHistoryEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class IntelligenceHistoryStore {
  private entries: IntelligenceHistoryEntry[] = [];
  private listeners = new Set<(entries: IntelligenceHistoryEntry[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.entries = safeReadHistory();
    }
  }

  getEntries(): IntelligenceHistoryEntry[] {
    return [...this.entries];
  }

  subscribe(listener: (entries: IntelligenceHistoryEntry[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getEntries());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteHistory(this.entries);
    const copy = this.getEntries();
    this.listeners.forEach((fn) => fn(copy));
  }

  recordEvent(
    eventType: IntelligenceEventType,
    outcome: IntelligenceOutcome,
    datasetRef: string,
    provenance: string,
    summary: string,
    timestampIso = new Date().toISOString()
  ): IntelligenceHistoryEntry {
    const entry: IntelligenceHistoryEntry = {
      id: `ih-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventType,
      outcome,
      datasetRef,
      provenance,
      summary,
      timestampIso,
    };
    this.entries = [entry, ...this.entries].slice(0, MAX_HISTORY);
    this.emit();
    return entry;
  }

  clearHistory(): void {
    this.entries = [];
    this.emit();
  }
}

export const intelligenceHistoryService = new IntelligenceHistoryStore(true);
