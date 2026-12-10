import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell, CheckCheck, Search, Sliders, RotateCcw,
  ArrowUp, ArrowDown, Eye, EyeOff, Check
} from 'lucide-react';
import { api } from '../../services/api';
import {
  NOTIFICATION_CATEGORY_LABELS,
  NotificationCategory,
  NotificationCenterSnapshot,
  notificationCenterService,
  NotificationSeverity,
} from '../../services/notificationCenterService';

const SEVERITY_BADGE_CLASS: Record<NotificationSeverity, string> = {
  INFO: 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40',
  SUCCESS: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
  WARNING: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
  CRITICAL: 'bg-rose-950/60 text-rose-300 border-rose-500/40',
};

export const NotificationsPage: React.FC = () => {
  const [snapshot, setSnapshot] = useState<NotificationCenterSnapshot>(() =>
    notificationCenterService.getSnapshot()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NotificationCategory>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    const unsub = notificationCenterService.subscribe(setSnapshot);
    Promise.allSettled([
      api.listUserNotifications(50, 0),
      api.getUserNotificationPreferences(),
    ]).then(([nRes, pRes]) => {
      const items = nRes.status === 'fulfilled' && Array.isArray(nRes.value?.items) ? nRes.value.items : undefined;
      const prefs = pRes.status === 'fulfilled' ? pRes.value : undefined;
      if (items || prefs) {
        notificationCenterService.hydrateFromBackend(items, prefs);
      }
    }).catch(() => {});
    return unsub;
  }, []);

  const syncPrefsToBackend = () => {
    const prefs = notificationCenterService.getSnapshot().preferences;
    void api.saveUserNotificationPreferences(prefs).catch(() => {});
  };

  const handleMarkAllRead = () => {
    notificationCenterService.markAllAsRead();
    void api.markUserNotificationsRead().catch(() => {});
  };

  const handleMarkOneRead = (id: string) => {
    notificationCenterService.markAsRead(id);
    void api.markUserNotificationsRead(id).catch(() => {});
  };

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.notifications.filter((n) => {
      const matchesCat = categoryFilter === 'ALL' || n.category === categoryFilter;
      const matchesUnread = !unreadOnly || !n.read;
      const matchesQuery =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        NOTIFICATION_CATEGORY_LABELS[n.category].toLowerCase().includes(q);
      return matchesCat && matchesUnread && matchesQuery;
    });
  }, [snapshot.notifications, categoryFilter, unreadOnly, searchQuery]);

  const categories = Object.keys(NOTIFICATION_CATEGORY_LABELS) as NotificationCategory[];

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-5 max-w-7xl mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex flex-wrap items-center gap-2">
            <Bell className="w-5 h-5 text-cyan-400" />
            <span>Notification Center &amp; Personalization</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
              READ_ONLY_EDUCATIONAL
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-500/40">
              ILLUSTRATIVE_SAMPLE_DATA
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Deduplicated system alerts, category controls, and persistent dashboard layout preferences.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300">
            Unread: <strong>{snapshot.unreadCount}</strong>
          </span>
          <button
            onClick={handleMarkAllRead}
            disabled={snapshot.unreadCount === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition disabled:opacity-40"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mark All as Read</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (7 cols): Centralized Notification Stream */}
        <div className="lg:col-span-7 terminal-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
            <span className="text-sm font-bold text-white">
              Notification Stream ({filteredNotifications.length})
            </span>

            <button
              onClick={() => setUnreadOnly((prev) => !prev)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-mono transition ${
                unreadOnly
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {unreadOnly ? 'Showing Unread Only' : 'All Notifications'}
            </button>
          </div>

          {/* Search & Category Filters */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notifications by title, category, or details..."
                aria-label="Search notifications"
                className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
              <button
                onClick={() => setCategoryFilter('ALL')}
                className={`px-2 py-1 rounded-md border transition ${
                  categoryFilter === 'ALL'
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ALL
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 rounded-md border transition ${
                    categoryFilter === cat
                      ? 'bg-indigo-500 text-white border-indigo-400 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {NOTIFICATION_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Notification Items */}
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-slate-400 bg-slate-950/60 rounded-lg border border-slate-800">
                No notifications match the selected filters.
              </div>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-lg border transition space-y-1.5 ${
                    n.read
                      ? 'bg-slate-950/60 border-slate-800/80 opacity-80'
                      : 'bg-slate-950 border-cyan-500/40 shadow-sm'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-cyan-400" />}
                      <span className={`px-1.5 py-0.5 rounded border font-bold ${SEVERITY_BADGE_CLASS[n.severity]}`}>
                        {n.severity}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                        {NOTIFICATION_CATEGORY_LABELS[n.category]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                        {new Date(n.timestampIso).toLocaleTimeString('en-IN', { hour12: false })} IST
                      </span>
                      {!n.read && (
                        <button
                          onClick={() => handleMarkOneRead(n.id)}
                          className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Mark read</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-xs font-bold text-white">{n.title}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* RIGHT (5 cols): Preferences & Dashboard Personalization */}
        <div className="lg:col-span-5 space-y-4">
          {/* Category Preferences */}
          <div className="terminal-card p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-white">Notification Categories</h2>
              </div>
              <button
                onClick={() => { notificationCenterService.resetPreferences(); syncPrefsToBackend(); }}
                className="flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-cyan-300 transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {categories.map((cat) => {
                const enabled = snapshot.preferences.enabledCategories[cat];
                return (
                  <label
                    key={cat}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                  >
                    <span className="text-slate-200 font-medium">
                      {NOTIFICATION_CATEGORY_LABELS[cat]}
                    </span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => { notificationCenterService.toggleCategory(cat); syncPrefsToBackend(); }}
                      className="accent-cyan-400 w-4 h-4"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Dashboard Layout & Display Personalization */}
          <div className="terminal-card p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
              <h2 className="text-sm font-bold text-white">Dashboard Personalization</h2>
              <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px] font-mono">
                {(['comfortable', 'compact'] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => { notificationCenterService.setDisplayDensity(d); syncPrefsToBackend(); }}
                    className={`px-2 py-1 rounded-md capitalize transition ${
                      snapshot.preferences.displayDensity === d
                        ? 'bg-cyan-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Reorder or show/hide sections on the Overview dashboard. Preferences are saved across sessions.
            </p>

            <div className="space-y-2 text-xs">
              {snapshot.preferences.dashboardWidgets.map((widget, idx) => (
                <div
                  key={widget.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/90 border border-slate-800"
                >
                  <span className={`font-medium truncate ${widget.visible ? 'text-white' : 'text-slate-500 line-through'}`}>
                    {widget.label}
                  </span>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => { notificationCenterService.moveWidget(widget.id, 'up'); syncPrefsToBackend(); }}
                      disabled={idx === 0}
                      title="Move up"
                      aria-label={`Move ${widget.label} up`}
                      className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => { notificationCenterService.moveWidget(widget.id, 'down'); syncPrefsToBackend(); }}
                      disabled={idx === snapshot.preferences.dashboardWidgets.length - 1}
                      title="Move down"
                      aria-label={`Move ${widget.label} down`}
                      className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => { notificationCenterService.toggleWidgetVisibility(widget.id); syncPrefsToBackend(); }}
                      title={widget.visible ? 'Hide widget' : 'Show widget'}
                      aria-label={widget.visible ? `Hide ${widget.label}` : `Show ${widget.label}`}
                      className={`p-1 rounded border ${
                        widget.visible
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {widget.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
