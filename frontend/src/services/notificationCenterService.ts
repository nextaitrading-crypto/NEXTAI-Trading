export type NotificationCategory =
  | 'BACKEND_HEALTH'
  | 'POSTGRESQL'
  | 'AI_AGENT'
  | 'RISK_GATE'
  | 'HISTORICAL_ANALYSIS'
  | 'BACKTESTING'
  | 'DASHBOARD_SYNC';

export type NotificationSeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';

export type DashboardWidgetId =
  | 'executive_kpis'
  | 'market_chart'
  | 'decision_dock'
  | 'advanced_analytics';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  timestampIso: string;
  read: boolean;
  dedupeKey: string;
}

export interface DashboardWidgetPref {
  id: DashboardWidgetId;
  label: string;
  visible: boolean;
}

export interface UserPreferences {
  enabledCategories: Record<NotificationCategory, boolean>;
  displayDensity: 'comfortable' | 'compact';
  dashboardWidgets: DashboardWidgetPref[];
}

export interface NotificationCenterSnapshot {
  notifications: NotificationItem[];
  unreadCount: number;
  preferences: UserPreferences;
}

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  BACKEND_HEALTH: 'Backend Health',
  POSTGRESQL: 'PostgreSQL DB',
  AI_AGENT: 'AI Agents',
  RISK_GATE: 'Risk Gates',
  HISTORICAL_ANALYSIS: 'Historical Data',
  BACKTESTING: 'Backtesting',
  DASHBOARD_SYNC: 'Dashboard Sync',
};

const STORAGE_KEY_PREFS = 'nextrade_phase56_preferences_v1';
const STORAGE_KEY_NOTIFS = 'nextrade_phase56_notifications_v1';
const MAX_NOTIFICATIONS = 100;

export function getDefaultPreferences(): UserPreferences {
  return {
    enabledCategories: {
      BACKEND_HEALTH: true,
      POSTGRESQL: true,
      AI_AGENT: true,
      RISK_GATE: true,
      HISTORICAL_ANALYSIS: true,
      BACKTESTING: true,
      DASHBOARD_SYNC: true,
    },
    displayDensity: 'comfortable',
    dashboardWidgets: [
      { id: 'executive_kpis', label: 'Executive Summary KPIs', visible: true },
      { id: 'market_chart', label: 'NIFTY 50 Price & Option Chain', visible: true },
      { id: 'decision_dock', label: 'AI, Portfolio & Risk Dock', visible: true },
      { id: 'advanced_analytics', label: 'Advanced Educational Analytics', visible: true },
    ],
  };
}

function safeReadStorage<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export class NotificationCenterStore {
  private notifications: NotificationItem[] = [];
  private preferences: UserPreferences = getDefaultPreferences();
  private lastDedupeEpoch = new Map<string, number>();
  private listeners = new Set<(snap: NotificationCenterSnapshot) => void>();

  constructor(persist = true) {
    if (persist) {
      const savedPrefs = safeReadStorage<UserPreferences>(STORAGE_KEY_PREFS);
      if (savedPrefs && savedPrefs.enabledCategories && Array.isArray(savedPrefs.dashboardWidgets)) {
        const defaults = getDefaultPreferences();
        this.preferences = {
          enabledCategories: { ...defaults.enabledCategories, ...savedPrefs.enabledCategories },
          displayDensity: savedPrefs.displayDensity === 'compact' ? 'compact' : 'comfortable',
          dashboardWidgets:
            savedPrefs.dashboardWidgets.length === defaults.dashboardWidgets.length
              ? savedPrefs.dashboardWidgets
              : defaults.dashboardWidgets,
        };
      }
      const savedNotifs = safeReadStorage<NotificationItem[]>(STORAGE_KEY_NOTIFS);
      if (Array.isArray(savedNotifs)) {
        this.notifications = savedNotifs.slice(0, MAX_NOTIFICATIONS);
      }
    }

    if (this.notifications.length === 0) {
      this.notifications = [
        {
          id: 'init-educational-mode',
          category: 'RISK_GATE',
          severity: 'INFO',
          title: 'READ_ONLY_EDUCATIONAL Mode Active',
          message: 'All 15 deterministic pre-trade risk gates are armed. Live broker execution is strictly locked.',
          timestampIso: new Date().toISOString(),
          read: false,
          dedupeKey: 'init-educational-mode',
        },
      ];
    }
  }

  getSnapshot(): NotificationCenterSnapshot {
    const unreadCount = this.notifications.filter((n) => !n.read).length;
    return {
      notifications: [...this.notifications],
      unreadCount,
      preferences: {
        ...this.preferences,
        enabledCategories: { ...this.preferences.enabledCategories },
        dashboardWidgets: this.preferences.dashboardWidgets.map((w) => ({ ...w })),
      },
    };
  }

  subscribe(listener: (snap: NotificationCenterSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(persist = true): void {
    if (persist) {
      safeWriteStorage(STORAGE_KEY_PREFS, this.preferences);
      safeWriteStorage(STORAGE_KEY_NOTIFS, this.notifications);
    }
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  /**
   * Adds a notification if its category is enabled and it passes deduplication/cooldown checks.
   */
  addNotification(input: {
    category: NotificationCategory;
    severity: NotificationSeverity;
    title: string;
    message: string;
    dedupeKey: string;
    cooldownMs?: number;
    nowMs?: number;
    persist?: boolean;
  }): boolean {
    if (!this.preferences.enabledCategories[input.category]) {
      return false;
    }

    const nowMs = input.nowMs ?? Date.now();
    const cooldownMs = input.cooldownMs ?? 60000;
    const prevEpoch = this.lastDedupeEpoch.get(input.dedupeKey);
    if (prevEpoch !== undefined && nowMs - prevEpoch < cooldownMs) {
      return false;
    }

    const latestSameKey = this.notifications.find((n) => n.dedupeKey === input.dedupeKey);
    if (
      latestSameKey &&
      !latestSameKey.read &&
      latestSameKey.title === input.title &&
      latestSameKey.message === input.message
    ) {
      return false;
    }

    this.lastDedupeEpoch.set(input.dedupeKey, nowMs);
    const item: NotificationItem = {
      id: `${input.category}-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
      category: input.category,
      severity: input.severity,
      title: input.title,
      message: input.message,
      timestampIso: new Date(nowMs).toISOString(),
      read: false,
      dedupeKey: input.dedupeKey,
    };

    this.notifications = [item, ...this.notifications].slice(0, MAX_NOTIFICATIONS);
    this.emit(input.persist ?? true);
    return true;
  }

  markAsRead(id: string, persist = true): void {
    let changed = false;
    this.notifications = this.notifications.map((n) => {
      if (n.id === id && !n.read) {
        changed = true;
        return { ...n, read: true };
      }
      return n;
    });
    if (changed) this.emit(persist);
  }

  markAllAsRead(persist = true): void {
    if (!this.notifications.some((n) => !n.read)) return;
    this.notifications = this.notifications.map((n) => ({ ...n, read: true }));
    this.emit(persist);
  }

  toggleCategory(category: NotificationCategory, persist = true): void {
    this.preferences = {
      ...this.preferences,
      enabledCategories: {
        ...this.preferences.enabledCategories,
        [category]: !this.preferences.enabledCategories[category],
      },
    };
    this.emit(persist);
  }

  setDisplayDensity(density: 'comfortable' | 'compact', persist = true): void {
    this.preferences = { ...this.preferences, displayDensity: density };
    this.emit(persist);
  }

  toggleWidgetVisibility(id: DashboardWidgetId, persist = true): void {
    this.preferences = {
      ...this.preferences,
      dashboardWidgets: this.preferences.dashboardWidgets.map((w) =>
        w.id === id ? { ...w, visible: !w.visible } : w
      ),
    };
    this.emit(persist);
  }

  moveWidget(id: DashboardWidgetId, direction: 'up' | 'down', persist = true): void {
    const list = [...this.preferences.dashboardWidgets];
    const idx = list.findIndex((w) => w.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    this.preferences = { ...this.preferences, dashboardWidgets: list };
    this.emit(persist);
  }

  resetPreferences(persist = true): void {
    this.preferences = getDefaultPreferences();
    this.emit(persist);
  }

  hydrateFromBackend(
    backendItems?: Array<{
      id: string;
      dedupeKey: string;
      category: NotificationCategory;
      severity: NotificationSeverity;
      title: string;
      message: string;
      read: boolean;
      timestampIso: string;
    }>,
    backendPrefs?: {
      enabledCategories?: Record<NotificationCategory, boolean> | null;
      displayDensity?: 'comfortable' | 'compact' | null;
      dashboardWidgets?: DashboardWidgetPref[] | null;
    } | null
  ): void {
    if (Array.isArray(backendItems) && backendItems.length > 0) {
      const byDedupe = new Map<string, NotificationItem>();
      for (const n of this.notifications) {
        byDedupe.set(n.dedupeKey, n);
      }
      for (const b of backendItems) {
        const existing = byDedupe.get(b.dedupeKey);
        if (!existing) {
          byDedupe.set(b.dedupeKey, {
            id: b.id,
            dedupeKey: b.dedupeKey,
            category: b.category,
            severity: b.severity,
            title: b.title,
            message: b.message,
            read: Boolean(b.read),
            timestampIso: b.timestampIso || new Date().toISOString(),
          });
        } else if (b.read && !existing.read) {
          byDedupe.set(b.dedupeKey, { ...existing, id: b.id, read: true });
        }
      }
      this.notifications = Array.from(byDedupe.values())
        .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
        .slice(0, MAX_NOTIFICATIONS);
    }

    if (backendPrefs) {
      const defaults = getDefaultPreferences();
      this.preferences = {
        enabledCategories: backendPrefs.enabledCategories
          ? { ...defaults.enabledCategories, ...backendPrefs.enabledCategories }
          : this.preferences.enabledCategories,
        displayDensity:
          backendPrefs.displayDensity === 'compact' || backendPrefs.displayDensity === 'comfortable'
            ? backendPrefs.displayDensity
            : this.preferences.displayDensity,
        dashboardWidgets:
          Array.isArray(backendPrefs.dashboardWidgets) && backendPrefs.dashboardWidgets.length > 0
            ? backendPrefs.dashboardWidgets
            : this.preferences.dashboardWidgets,
      };
    }

    this.emit(true);
  }
}

export const notificationCenterService = new NotificationCenterStore(true);
