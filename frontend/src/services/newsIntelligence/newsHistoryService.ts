import type {
  GlobalEventCluster,
  NewsHistoryEntry,
  NewsIntelligenceSnapshot,
} from './types.ts';

const STORAGE_KEY = 'nextrade_phase60_news_history_v1';
const MAX_ENTRIES = 50;

export function parseNewsHistorySafely(raw: string | null): NewsHistoryEntry[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e) =>
        e &&
        typeof e.id === 'string' &&
        typeof e.eventType === 'string' &&
        typeof e.summary === 'string' &&
        typeof e.timestampIso === 'string'
    );
  } catch {
    return [];
  }
}

function safeRead(): NewsHistoryEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseNewsHistorySafely(window.localStorage.getItem(STORAGE_KEY)).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

function safeWrite(entries: NewsHistoryEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota/access errors
  }
}

export class NewsHistoryStore {
  private entries: NewsHistoryEntry[] = [];
  private listeners = new Set<(entries: NewsHistoryEntry[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.entries = safeRead();
    }
  }

  getEntries(): NewsHistoryEntry[] {
    return [...this.entries];
  }

  subscribe(listener: (entries: NewsHistoryEntry[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getEntries());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWrite(this.entries);
    const copy = this.getEntries();
    this.listeners.forEach((fn) => fn(copy));
  }

  record(
    eventType: NewsHistoryEntry['eventType'],
    summary: string,
    origin: NewsHistoryEntry['origin'] = 'ILLUSTRATIVE_SAMPLE_DATA'
  ): NewsHistoryEntry {
    const entry: NewsHistoryEntry = {
      id: `nh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventType,
      summary,
      origin,
      timestampIso: new Date().toISOString(),
    };
    this.entries = [entry, ...this.entries].slice(0, MAX_ENTRIES);
    this.emit();
    return entry;
  }

  clear(): void {
    this.entries = [];
    this.emit();
  }
}

export const newsHistoryService = new NewsHistoryStore(true);

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe}"`;
}

export function buildEventResearchMarkdown(
  snapshot: NewsIntelligenceSnapshot,
  selectedEvent?: GlobalEventCluster
): string {
  const targets = selectedEvent ? [selectedEvent] : snapshot.events;
  const lines = [
    '# News & Global Events Intelligence Report',
    '',
    `- **Mode:** READ_ONLY_EDUCATIONAL`,
    `- **Source Adapter:** ${snapshot.sourceStatus.label}`,
    `- **Origin:** ${snapshot.sourceStatus.origin}`,
    `- **Last Updated:** ${snapshot.sourceStatus.lastUpdatedIso}`,
    `- **Events Included:** ${targets.length}`,
    '',
  ];

  for (const evt of targets) {
    lines.push(`## ${evt.title}`);
    lines.push(`- **Event ID:** ${evt.eventId}`);
    lines.push(`- **Category:** ${evt.category}`);
    lines.push(`- **Verification Status:** ${evt.verificationStatus}`);
    lines.push(`- **Distinct Verified Sources:** ${evt.distinctVerifiedSourceCount}`);
    lines.push(`- **Duplicates Flagged:** ${evt.duplicateCount}`);
    lines.push('');
    lines.push(`**What Happened:** ${evt.whatHappened}`);
    lines.push('');
    lines.push(`**Why It Matters:** ${evt.whyItMatters}`);
    lines.push('');
    lines.push(`**What Remains Uncertain:** ${evt.whatRemainsUncertain}`);
    lines.push('');
    if (evt.confirmedFacts.length > 0) {
      lines.push('### Confirmed Facts');
      evt.confirmedFacts.forEach((f) => lines.push(`- ${f}`));
      lines.push('');
    }
    if (evt.analysisAndSpeculation.length > 0) {
      lines.push('### Analysis & Unverified Public Commentary');
      evt.analysisAndSpeculation.forEach((a) => lines.push(`- ${a}`));
      lines.push('');
    }
    if (evt.conflictingAccounts.length > 0) {
      lines.push('### Conflicting Accounts');
      evt.conflictingAccounts.forEach((c) => lines.push(`- ${c}`));
      lines.push('');
    }
    lines.push('### Chronological Timeline');
    evt.timeline.forEach((t) =>
      lines.push(`- \`${t.timestampIso}\` [${t.isVerifiedReport ? 'VERIFIED_REPORT' : 'UNVERIFIED_PUBLIC_POST'}] ${t.sourceName}: ${t.label}`)
    );
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function buildNewsSnapshotCsv(snapshot: NewsIntelligenceSnapshot): string {
  const header = [
    'id',
    'eventId',
    'recordType',
    'category',
    'sourceOrPlatform',
    'publishedAtIso',
    'isDuplicate',
    'origin',
    'headlineOrContent',
    'originalUrl',
  ].join(',');

  const rows: string[] = [
    ...snapshot.articles.map((a) =>
      [
        csvCell(a.id),
        csvCell(a.eventId),
        csvCell('NEWS_ARTICLE'),
        csvCell(a.category),
        csvCell(a.sourceName),
        csvCell(a.publishedAtIso),
        csvCell(Boolean(a.isDuplicate)),
        csvCell(a.origin),
        csvCell(a.headline),
        csvCell(a.originalUrl),
      ].join(',')
    ),
    ...snapshot.socialPosts.map((p) =>
      [
        csvCell(p.id),
        csvCell(p.eventId),
        csvCell('UNVERIFIED_PUBLIC_POST'),
        csvCell('PUBLIC_SOCIAL'),
        csvCell(`${p.platform}:${p.authorHandle}`),
        csvCell(p.postedAtIso),
        csvCell(Boolean(p.isDuplicate)),
        csvCell(p.origin),
        csvCell(p.content),
        csvCell(p.originalUrl),
      ].join(',')
    ),
  ];

  return [header, ...rows].join('\n');
}
