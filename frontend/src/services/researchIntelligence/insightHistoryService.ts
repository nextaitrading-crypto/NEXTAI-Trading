import type { ExplainableResearchInsight } from './types.ts';

const STORAGE_KEY = 'nextrade_phase59_insight_history_v1';
const MAX_INSIGHTS = 60;

export function parseInsightHistorySafely(raw: string | null): ExplainableResearchInsight[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.category === 'string' &&
        typeof item.title === 'string' &&
        typeof item.datasetRef === 'string' &&
        typeof item.provenance === 'string' &&
        typeof item.evidenceSufficiency === 'string' &&
        typeof item.createdAtIso === 'string' &&
        Array.isArray(item.measuredObservations)
    );
  } catch {
    return [];
  }
}

function safeRead(): ExplainableResearchInsight[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseInsightHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(
      0,
      MAX_INSIGHTS
    );
  } catch {
    return [];
  }
}

function safeWrite(items: ExplainableResearchInsight[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class InsightHistoryStore {
  private items: ExplainableResearchInsight[] = [];
  private listeners = new Set<(items: ExplainableResearchInsight[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.items = safeRead();
    }
  }

  getInsights(): ExplainableResearchInsight[] {
    return [...this.items];
  }

  subscribe(listener: (items: ExplainableResearchInsight[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getInsights());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWrite(this.items);
    const copy = this.getInsights();
    this.listeners.forEach((fn) => fn(copy));
  }

  saveInsights(newItems: ExplainableResearchInsight[]): void {
    const existingIds = new Set(newItems.map((n) => n.id));
    const kept = this.items.filter((i) => !existingIds.has(i.id));
    this.items = [...newItems, ...kept].slice(0, MAX_INSIGHTS);
    this.emit();
  }

  deleteInsight(id: string): void {
    const next = this.items.filter((i) => i.id !== id);
    if (next.length === this.items.length) return;
    this.items = next;
    this.emit();
  }

  clearAll(): void {
    this.items = [];
    this.emit();
  }
}

export const insightHistoryService = new InsightHistoryStore(true);
