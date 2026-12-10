import { api } from './api';

export interface ResearchSyncResult {
  backendAvailable: boolean;
  migratedCount: number;
  error?: string;
}

/**
 * Safe one-way additive migration of existing browser localStorage records
 * into authenticated PostgreSQL without deleting localStorage data.
 */
export async function syncLocalStorageResearchToBackend(): Promise<ResearchSyncResult> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { backendAvailable: false, migratedCount: 0 };
  }

  let migratedCount = 0;
  try {
    // 1. Migrate Research Assistant conversations (additive & idempotent by conversationId/messageId)
    const rawConvs = window.localStorage.getItem('nextrade_phase60_assistant_conversations_v1');
    if (rawConvs) {
      const parsed = JSON.parse(rawConvs);
      if (Array.isArray(parsed)) {
        for (const conv of parsed.slice(0, 15)) {
          if (!conv?.id) continue;
          await api.createAssistantConversation({
            conversationId: String(conv.id).slice(0, 64),
            title: String(conv.title || 'Migrated Educational Research').slice(0, 200),
            topic: String(conv.topic || 'Migrated Research').slice(0, 120),
          });
          if (Array.isArray(conv.messages)) {
            for (const m of conv.messages.slice(0, 40)) {
              if (!m?.id || !m?.content) continue;
              const role = m.role === 'assistant' ? 'assistant' : 'user';
              await api.appendAssistantMessage(String(conv.id).slice(0, 64), {
                messageId: String(m.id).slice(0, 64),
                role,
                content: String(m.content).slice(0, 12000),
                citations: [],
              });
            }
          }
          migratedCount += 1;
        }
      }
    }

    // 2. Migrate Research Intelligence History reports
    const rawIntel = window.localStorage.getItem('nextrade_phase58_research_history_v1');
    if (rawIntel) {
      const parsed = JSON.parse(rawIntel);
      if (Array.isArray(parsed)) {
        for (const r of parsed.slice(0, 15)) {
          if (!r?.id && !r?.reportId) continue;
          const uid = String(r.reportId || r.id).slice(0, 64);
          await api.saveResearchReport({
            reportId: uid,
            title: String(r.title || r.datasetName || 'Migrated Research Report').slice(0, 240),
            reportType: 'RESEARCH_REPORT',
            summary: String(r.executiveSummary || r.summary || 'Migrated educational research report.').slice(0, 8000),
            findings: { migratedFromLocalStorage: true },
            provenance: r.provenance === 'USER_UPLOADED_CSV' ? 'USER_UPLOADED_CSV' : 'ILLUSTRATIVE_SAMPLE_DATA',
            idempotencyKey: `mig-rep-${uid}`,
          });
          migratedCount += 1;
        }
      }
    }

    // 3. Migrate Notifications (deduped by dedupeKey)
    const rawNotifs = window.localStorage.getItem('nextrade_phase56_notifications_v1');
    if (rawNotifs) {
      const parsed = JSON.parse(rawNotifs);
      if (Array.isArray(parsed)) {
        for (const n of parsed.slice(0, 30)) {
          if (!n?.dedupeKey || !n?.title) continue;
          await api.createUserNotification({
            id: n.id ? String(n.id).slice(0, 64) : undefined,
            dedupeKey: String(n.dedupeKey).slice(0, 128),
            category: String(n.category || 'DASHBOARD_SYNC').slice(0, 48),
            severity: String(n.severity || 'INFO').slice(0, 24),
            title: String(n.title).slice(0, 200),
            message: String(n.message || '').slice(0, 2000),
            read: Boolean(n.read),
          });
          migratedCount += 1;
        }
      }
    }

    return { backendAvailable: true, migratedCount };
  } catch (err: any) {
    return {
      backendAvailable: false,
      migratedCount,
      error: err?.message || 'Backend persistence route unavailable; localStorage preserved.',
    };
  }
}
