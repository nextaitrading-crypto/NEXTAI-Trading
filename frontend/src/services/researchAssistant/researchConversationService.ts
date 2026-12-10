import type { ResearchDatasetPresetId } from '../research/types.ts';
import type {
  ConversationMemoryContext,
  ResearchChatMessage,
  ResearchConversation,
} from './types.ts';

const STORAGE_KEY = 'nextrade_phase60_assistant_conversations_v1';
const MAX_CONVERSATIONS = 40;

export function createEmptyConversationMemory(
  datasetId: ResearchDatasetPresetId = 'NIFTY_1D_120'
): ConversationMemoryContext {
  return {
    activeDatasetId: datasetId,
    lastTopic: null,
    recentTopics: [],
    referencedIndicators: [],
    referencedPatterns: [],
    referencedInsights: [],
  };
}

function sanitizeMemory(
  raw: unknown,
  fallbackDatasetId: ResearchDatasetPresetId
): ConversationMemoryContext {
  if (!raw || typeof raw !== 'object') {
    return createEmptyConversationMemory(fallbackDatasetId);
  }
  const obj = raw as Record<string, unknown>;
  return {
    activeDatasetId:
      obj.activeDatasetId === 'NIFTY_15M_90' ? 'NIFTY_15M_90' : fallbackDatasetId,
    lastTopic: typeof obj.lastTopic === 'string' ? (obj.lastTopic as ConversationMemoryContext['lastTopic']) : null,
    recentTopics: Array.isArray(obj.recentTopics)
      ? obj.recentTopics.filter((t): t is NonNullable<ConversationMemoryContext['lastTopic']> => typeof t === 'string')
      : [],
    referencedIndicators: Array.isArray(obj.referencedIndicators)
      ? obj.referencedIndicators.filter((s): s is string => typeof s === 'string')
      : [],
    referencedPatterns: Array.isArray(obj.referencedPatterns)
      ? obj.referencedPatterns.filter((s): s is string => typeof s === 'string')
      : [],
    referencedInsights: Array.isArray(obj.referencedInsights)
      ? obj.referencedInsights.filter((s): s is string => typeof s === 'string')
      : [],
    lastQuestionSummary:
      typeof obj.lastQuestionSummary === 'string' ? obj.lastQuestionSummary : undefined,
  };
}

export function parseConversationsSafely(raw: string | null): ResearchConversation[] {
  try {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c) =>
          c &&
          typeof c.id === 'string' &&
          typeof c.title === 'string' &&
          typeof c.createdAtIso === 'string' &&
          typeof c.updatedAtIso === 'string' &&
          Array.isArray(c.messages)
      )
      .map((c) => {
        const datasetId: ResearchDatasetPresetId =
          c.datasetId === 'NIFTY_15M_90' ? 'NIFTY_15M_90' : 'NIFTY_1D_120';
        return {
          ...c,
          datasetId,
          memory: sanitizeMemory(c.memory, datasetId),
          messages: c.messages
            .filter(
              (m: ResearchChatMessage) =>
                m &&
                typeof m.id === 'string' &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.content === 'string' &&
                typeof m.createdAtIso === 'string'
            )
            .map((m: ResearchChatMessage) => {
              if (!m.structured) return m;
              return {
                ...m,
                structured: {
                  ...m.structured,
                  topicsMatched: Array.isArray(m.structured.topicsMatched)
                    ? m.structured.topicsMatched
                    : [m.structured.topic],
                  answerStructureType:
                    m.structured.answerStructureType || 'SINGLE_TOPIC_SUMMARY',
                  isFollowUp: Boolean(m.structured.isFollowUp),
                  directAnswer:
                    typeof m.structured.directAnswer === 'string'
                      ? m.structured.directAnswer
                      : m.structured.generatedExplanation || '',
                  methodologyNotes: Array.isArray(m.structured.methodologyNotes)
                    ? m.structured.methodologyNotes
                    : [],
                  conflictingEvidence: Array.isArray(m.structured.conflictingEvidence)
                    ? m.structured.conflictingEvidence
                    : [],
                  missingOrInsufficientEvidence: Array.isArray(
                    m.structured.missingOrInsufficientEvidence
                  )
                    ? m.structured.missingOrInsufficientEvidence
                    : [],
                  evidenceSufficiencySummary: m.structured.evidenceSufficiencySummary || {
                    overallLevel: m.structured.isSupported ? 'SUFFICIENT' : 'INSUFFICIENT',
                    rationale:
                      'Evidence sufficiency (not a prediction or trading confidence score): Hydrated from archived conversation.',
                  },
                  rankedEvidence: Array.isArray(m.structured.rankedEvidence)
                    ? m.structured.rankedEvidence.map((ev) => ({
                        ...ev,
                        evidenceTier: ev.evidenceTier || 'SUPPORTING',
                        timeRangeOrSampleSize: ev.timeRangeOrSampleSize || 'Archived sample',
                        selectionReason: ev.selectionReason || ev.relevanceReason || '',
                        limitations: ev.limitations || '',
                      }))
                    : [],
                  followUpSuggestions: Array.isArray(m.structured.followUpSuggestions)
                    ? m.structured.followUpSuggestions
                    : [],
                },
              };
            }),
        };
      });
  } catch {
    return [];
  }
}

function safeRead(): ResearchConversation[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    return parseConversationsSafely(window.localStorage.getItem(STORAGE_KEY)).slice(
      0,
      MAX_CONVERSATIONS
    );
  } catch {
    return [];
  }
}

function safeWrite(items: ResearchConversation[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class ResearchConversationStore {
  private conversations: ResearchConversation[] = [];
  private listeners = new Set<(conversations: ResearchConversation[]) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist) {
      this.conversations = safeRead();
    }
    if (this.conversations.length === 0) {
      const now = new Date().toISOString();
      this.conversations = [
        {
          id: `conv-${Date.now()}-init`,
          title: 'Research Session 1',
          datasetId: 'NIFTY_1D_120',
          memory: createEmptyConversationMemory('NIFTY_1D_120'),
          createdAtIso: now,
          updatedAtIso: now,
          messages: [],
        },
      ];
    }
  }

  getConversations(): ResearchConversation[] {
    return [...this.conversations];
  }

  subscribe(listener: (conversations: ResearchConversation[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getConversations());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWrite(this.conversations);
    const copy = this.getConversations();
    this.listeners.forEach((fn) => fn(copy));
  }

  createConversation(
    title = `Research Session ${this.conversations.length + 1}`,
    datasetId: ResearchDatasetPresetId = 'NIFTY_1D_120'
  ): ResearchConversation {
    const now = new Date().toISOString();
    const conv: ResearchConversation = {
      id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      datasetId,
      memory: createEmptyConversationMemory(datasetId),
      createdAtIso: now,
      updatedAtIso: now,
      messages: [],
    };
    this.conversations = [conv, ...this.conversations].slice(0, MAX_CONVERSATIONS);
    this.emit();
    return conv;
  }

  renameConversation(id: string, title: string): void {
    const trimmed = title.trim();
    if (!trimmed) return;
    this.conversations = this.conversations.map((c) =>
      c.id === id ? { ...c, title: trimmed, updatedAtIso: new Date().toISOString() } : c
    );
    this.emit();
  }

  setConversationDataset(id: string, datasetId: ResearchDatasetPresetId): void {
    this.conversations = this.conversations.map((c) =>
      c.id === id
        ? {
            ...c,
            datasetId,
            memory: {
              ...(c.memory || createEmptyConversationMemory(datasetId)),
              activeDatasetId: datasetId,
            },
            updatedAtIso: new Date().toISOString(),
          }
        : c
    );
    this.emit();
  }

  isDuplicateRecentUserMessage(
    conversationId: string,
    userContent: string,
    windowMs = 3000
  ): boolean {
    const conv = this.conversations.find((c) => c.id === conversationId);
    if (!conv) return false;
    const normalized = userContent.trim().toLowerCase();
    const lastUser = [...conv.messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return false;
    if (lastUser.content.trim().toLowerCase() !== normalized) return false;
    const ageMs = Date.now() - Date.parse(lastUser.createdAtIso);
    return Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= windowMs;
  }

  appendMessages(
    conversationId: string,
    newMessages: ResearchChatMessage[],
    updatedMemory?: ConversationMemoryContext
  ): void {
    const incomingUser = newMessages.find((m) => m.role === 'user');
    if (incomingUser && this.isDuplicateRecentUserMessage(conversationId, incomingUser.content)) {
      return;
    }

    const now = new Date().toISOString();
    this.conversations = this.conversations.map((c) => {
      if (c.id !== conversationId) return c;
      const autoTitle =
        c.messages.length === 0 && newMessages[0]?.role === 'user'
          ? newMessages[0].content.slice(0, 42) + (newMessages[0].content.length > 42 ? '…' : '')
          : c.title;
      return {
        ...c,
        title: autoTitle,
        memory: updatedMemory || c.memory || createEmptyConversationMemory(c.datasetId),
        updatedAtIso: now,
        messages: [...c.messages, ...newMessages],
      };
    });
    this.emit();
  }

  clearConversationMessages(id: string): void {
    this.conversations = this.conversations.map((c) =>
      c.id === id
        ? {
            ...c,
            messages: [],
            memory: createEmptyConversationMemory(c.datasetId),
            updatedAtIso: new Date().toISOString(),
          }
        : c
    );
    this.emit();
  }

  deleteConversation(id: string): void {
    const next = this.conversations.filter((c) => c.id !== id);
    if (next.length === 0) {
      const now = new Date().toISOString();
      this.conversations = [
        {
          id: `conv-${Date.now()}-init`,
          title: 'Research Session 1',
          datasetId: 'NIFTY_1D_120',
          memory: createEmptyConversationMemory('NIFTY_1D_120'),
          createdAtIso: now,
          updatedAtIso: now,
          messages: [],
        },
      ];
    } else {
      this.conversations = next;
    }
    this.emit();
  }

  hydrateFromBackend(backendItems: unknown[]): void {
    if (!Array.isArray(backendItems) || backendItems.length === 0) return;

    const mapById = new Map<string, ResearchConversation>();
    for (const conv of this.conversations) {
      mapById.set(conv.id, conv);
    }

    let changed = false;
    for (const raw of backendItems) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = String(item.conversationId ?? item.conversation_uid ?? item.id ?? '').trim();
      if (!id) continue;

      const rawMsgs = Array.isArray(item.messages) ? item.messages : [];
      const parsedMsgs: ResearchChatMessage[] = [];
      for (const rm of rawMsgs) {
        if (!rm || typeof rm !== 'object') continue;
        const m = rm as Record<string, unknown>;
        const msgId = String(m.messageId ?? m.message_uid ?? m.id ?? '').trim();
        const role = m.role === 'user' || m.role === 'assistant' ? m.role : null;
        const content = typeof m.content === 'string' ? m.content : '';
        if (!msgId || !role || !content) continue;
        const createdAtIso =
          typeof m.timestampIso === 'string'
            ? m.timestampIso
            : typeof m.createdAt === 'string'
            ? m.createdAt
            : typeof m.created_at === 'string'
            ? m.created_at
            : new Date().toISOString();
        parsedMsgs.push({
          id: msgId,
          role,
          content,
          createdAtIso,
        });
      }

      const existing = mapById.get(id);
      if (existing) {
        const existingMsgMap = new Map<string, ResearchChatMessage>();
        for (const em of existing.messages) {
          existingMsgMap.set(em.id, em);
        }
        let addedMsg = false;
        for (const pm of parsedMsgs) {
          if (!existingMsgMap.has(pm.id)) {
            existingMsgMap.set(pm.id, pm);
            addedMsg = true;
          }
        }
        if (addedMsg) {
          const mergedMsgs = Array.from(existingMsgMap.values()).sort(
            (a, b) => new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime()
          );
          const backendUpdated =
            typeof item.updatedAt === 'string'
              ? item.updatedAt
              : typeof item.updated_at === 'string'
              ? item.updated_at
              : existing.updatedAtIso;
          mapById.set(id, {
            ...existing,
            messages: mergedMsgs,
            updatedAtIso:
              new Date(backendUpdated).getTime() > new Date(existing.updatedAtIso).getTime()
                ? backendUpdated
                : existing.updatedAtIso,
          });
          changed = true;
        }
      } else {
        const title =
          typeof item.title === 'string' && item.title.trim()
            ? item.title.trim()
            : 'Research Session';
        const createdAtIso =
          typeof item.createdAt === 'string'
            ? item.createdAt
            : typeof item.created_at === 'string'
            ? item.created_at
            : new Date().toISOString();
        const updatedAtIso =
          typeof item.updatedAt === 'string'
            ? item.updatedAt
            : typeof item.updated_at === 'string'
            ? item.updated_at
            : createdAtIso;
        const sortedMsgs = [...parsedMsgs].sort(
          (a, b) => new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime()
        );
        mapById.set(id, {
          id,
          title,
          datasetId: 'NIFTY_1D_120',
          memory: createEmptyConversationMemory('NIFTY_1D_120'),
          createdAtIso,
          updatedAtIso,
          messages: sortedMsgs,
        });
        changed = true;
      }
    }

    if (changed) {
      this.conversations = Array.from(mapById.values())
        .sort((a, b) => new Date(b.updatedAtIso).getTime() - new Date(a.updatedAtIso).getTime())
        .slice(0, MAX_CONVERSATIONS);
      this.emit();
    }
  }
}

export const researchConversationService = new ResearchConversationStore(true);
