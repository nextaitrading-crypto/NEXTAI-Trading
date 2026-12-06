// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { NotificationCenterStore } from '../notificationCenterService.ts';

test('NotificationCenterStore deduplicates repeated alerts and prevents storms', () => {
  const store = new NotificationCenterStore(false);
  const t0 = 1796300000000;

  const first = store.addNotification({
    category: 'BACKEND_HEALTH',
    severity: 'WARNING',
    title: 'Backend Health Changed: DEGRADED',
    message: 'Latency spike detected.',
    dedupeKey: 'health-DEGRADED',
    cooldownMs: 60000,
    nowMs: t0,
    persist: false,
  });
  const duplicateWithinCooldown = store.addNotification({
    category: 'BACKEND_HEALTH',
    severity: 'WARNING',
    title: 'Backend Health Changed: DEGRADED',
    message: 'Latency spike detected.',
    dedupeKey: 'health-DEGRADED',
    cooldownMs: 60000,
    nowMs: t0 + 10000,
    persist: false,
  });

  assert.equal(first, true);
  assert.equal(duplicateWithinCooldown, false);
  assert.equal(store.getSnapshot().notifications.length, 2); // initial + 1
});

test('NotificationCenterStore tracks read/unread states and markAllAsRead', () => {
  const store = new NotificationCenterStore(false);
  store.addNotification({
    category: 'POSTGRESQL',
    severity: 'SUCCESS',
    title: 'PostgreSQL Connected',
    message: 'Database probe succeeded.',
    dedupeKey: 'db-CONNECTED',
    persist: false,
  });

  assert.equal(store.getSnapshot().unreadCount, 2);
  const newestId = store.getSnapshot().notifications[0].id;
  store.markAsRead(newestId, false);
  assert.equal(store.getSnapshot().unreadCount, 1);

  store.markAllAsRead(false);
  assert.equal(store.getSnapshot().unreadCount, 0);
});

test('NotificationCenterStore respects category toggles and widget reorder/visibility', () => {
  const store = new NotificationCenterStore(false);

  store.toggleCategory('AI_AGENT', false);
  const blocked = store.addNotification({
    category: 'AI_AGENT',
    severity: 'INFO',
    title: 'Agent Eval',
    message: 'Should be suppressed when disabled.',
    dedupeKey: 'agent-eval',
    persist: false,
  });
  assert.equal(blocked, false);

  const initialOrder = store.getSnapshot().preferences.dashboardWidgets.map((w) => w.id);
  assert.equal(initialOrder[0], 'executive_kpis');

  store.moveWidget('decision_dock', 'up', false);
  const reordered = store.getSnapshot().preferences.dashboardWidgets.map((w) => w.id);
  assert.equal(reordered[1], 'decision_dock');

  store.toggleWidgetVisibility('executive_kpis', false);
  assert.equal(
    store.getSnapshot().preferences.dashboardWidgets.find((w) => w.id === 'executive_kpis')?.visible,
    false
  );

  store.resetPreferences(false);
  assert.equal(store.getSnapshot().preferences.enabledCategories.AI_AGENT, true);
  assert.equal(
    store.getSnapshot().preferences.dashboardWidgets.find((w) => w.id === 'executive_kpis')?.visible,
    true
  );
});
