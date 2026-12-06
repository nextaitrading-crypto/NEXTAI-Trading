import type { PatternDiscoveryRun } from './types.ts';

const STORAGE_KEY = 'nextrade_phase59_pattern_history_v1';
const MAX_RUNS = 50;

export function parsePatternHistorySafely(raw: string | null): PatternDiscoveryRun[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.datasetRef === 'string' &&
        typeof item.provenance === 'string' &&
        typeof item.summary === 'string' &&
        typeof item.createdAtIso === 'string' &&
        Array.isArray(item.patterns)
    );
  } catch {
    return [];
  }
}

function safeRead(): PatternDiscoveryRun[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parsePatternHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(0, MAX_RUNS);
  } catch {
    return [];
  }
}

function safeWrite(runs: PatternDiscoveryRun[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class PatternHistoryStore {
  private runs: PatternDiscoveryRun[] = [];
  private listeners = new Set<(runs: PatternDiscoveryRun[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.runs = safeRead();
    }
  }

  getRuns(): PatternDiscoveryRun[] {
    return [...this.runs];
  }

  subscribe(listener: (runs: PatternDiscoveryRun[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getRuns());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWrite(this.runs);
    const copy = this.getRuns();
    this.listeners.forEach((fn) => fn(copy));
  }

  saveRun(run: PatternDiscoveryRun): PatternDiscoveryRun {
    const deduped = this.runs.filter((r) => r.id !== run.id);
    this.runs = [run, ...deduped].slice(0, MAX_RUNS);
    this.emit();
    return run;
  }

  deleteRun(id: string): void {
    const next = this.runs.filter((r) => r.id !== id);
    if (next.length === this.runs.length) return;
    this.runs = next;
    this.emit();
  }

  clearAll(): void {
    this.runs = [];
    this.emit();
  }
}

export const patternHistoryService = new PatternHistoryStore(true);
