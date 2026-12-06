import type { KnowledgeBaseEntry } from './types.ts';

const STORAGE_KEY = 'nextrade_phase59_knowledge_base_v1';
const MAX_ENTRIES = 100;

export function parseKnowledgeBaseSafely(raw: string | null): KnowledgeBaseEntry[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.category === 'string' &&
        typeof item.summary === 'string' &&
        typeof item.datasetRef === 'string' &&
        typeof item.provenance === 'string' &&
        typeof item.createdAtIso === 'string' &&
        Array.isArray(item.tags) &&
        Array.isArray(item.details)
    );
  } catch {
    return [];
  }
}

function safeReadKb(): KnowledgeBaseEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseKnowledgeBaseSafely(window.localStorage.getItem(STORAGE_KEY)).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

function safeWriteKb(entries: KnowledgeBaseEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class KnowledgeBaseStore {
  private entries: KnowledgeBaseEntry[] = [];
  private listeners = new Set<(entries: KnowledgeBaseEntry[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.entries = safeReadKb();
    }
  }

  getEntries(): KnowledgeBaseEntry[] {
    return [...this.entries];
  }

  subscribe(listener: (entries: KnowledgeBaseEntry[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getEntries());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteKb(this.entries);
    const copy = this.getEntries();
    this.listeners.forEach((fn) => fn(copy));
  }

  saveEntry(entry: KnowledgeBaseEntry): KnowledgeBaseEntry {
    const deduped = this.entries.filter((e) => e.id !== entry.id);
    this.entries = [entry, ...deduped].slice(0, MAX_ENTRIES);
    this.emit();
    return entry;
  }

  deleteEntry(id: string): void {
    const next = this.entries.filter((e) => e.id !== id);
    if (next.length === this.entries.length) return;
    this.entries = next;
    this.emit();
  }

  clearAll(): void {
    this.entries = [];
    this.emit();
  }
}

export const knowledgeBaseService = new KnowledgeBaseStore(true);
