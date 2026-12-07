// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrencyInr,
  formatFiniteNumber,
  isFiniteNumber,
} from '../../lib/numberFormat.ts';
import { fetchOptionExpiriesSafely } from '../optionChainLoader.ts';
import {
  resolveLogoutNotice,
  shouldTriggerRemoteLogout,
} from '../logoutNotice.ts';

test('Issue 1 regression: safe finite-number formatting handles undefined, null, NaN, and Infinity', () => {
  for (const invalid of [undefined, null, NaN, Infinity, -Infinity, '123', {}]) {
    assert.equal(isFiniteNumber(invalid), false);
    assert.equal(formatFiniteNumber(invalid, 2), 'N/A');
    assert.equal(formatCurrencyInr(invalid, 2), 'N/A');
  }
  assert.equal(isFiniteNumber(24150.5), true);
  assert.equal(formatFiniteNumber(24150.5, 2), '24150.50');
  assert.equal(formatCurrencyInr(23800, 2), '₹23800.00');
});

test('Issue 2 regression: fetchOptionExpiriesSafely handles HTTP 404, network errors, empty responses, timeout, and retry', async () => {
  // HTTP 404
  const notFound = await fetchOptionExpiriesSafely(async () => {
    throw new Error('ApiError: Not Found');
  });
  assert.equal(notFound.status, 'UNAVAILABLE');
  assert.deepEqual(notFound.expiries, []);
  assert.equal(notFound.selectedExpiry, '');
  assert.ok(notFound.error.includes('READ_ONLY_EDUCATIONAL'));

  // Network error
  const netErr = await fetchOptionExpiriesSafely(async () => {
    throw new TypeError('Failed to fetch');
  });
  assert.equal(netErr.status, 'UNAVAILABLE');
  assert.ok(netErr.error.includes('Failed to fetch'));

  // Empty response
  const emptyRes = await fetchOptionExpiriesSafely(async () => []);
  assert.equal(emptyRes.status, 'EMPTY');
  assert.deepEqual(emptyRes.expiries, []);
  assert.ok(emptyRes.error.includes('No NIFTY option expiry dates'));

  // Timeout
  const timedOut = await fetchOptionExpiriesSafely(
    () => new Promise(() => {}),
    '',
    20
  );
  assert.equal(timedOut.status, 'UNAVAILABLE');
  assert.ok(timedOut.error.includes('timed out'));

  // Retry succeeds when backend returns valid expiries
  const retryOk = await fetchOptionExpiriesSafely(async () => ['2026-12-10', '2026-12-17']);
  assert.equal(retryOk.status, 'LOADED');
  assert.equal(retryOk.selectedExpiry, '2026-12-10');
  assert.equal(retryOk.error, null);
});

test('Issue 3 regression: logout notice distinguishes local logout from remote-tab logout and ignores non-string event objects', () => {
  assert.equal(resolveLogoutNotice('local'), 'You have been signed out securely.');
  assert.equal(resolveLogoutNotice('remote_tab'), 'Signed out from another tab.');
  assert.equal(
    resolveLogoutNotice('expired'),
    'Session expired after 30 minutes. Please sign in again.'
  );
  // Non-string (e.g., SyntheticEvent) falls back to local notice
  assert.equal(
    resolveLogoutNotice('local', { type: 'click' }),
    'You have been signed out securely.'
  );

  // Same-tab / local-logout-in-progress suppresses remote notice
  assert.equal(shouldTriggerRemoteLogout(true, 'tab-2', 'tab-1'), false);
  assert.equal(shouldTriggerRemoteLogout(false, 'tab-1', 'tab-1'), false);
  assert.equal(shouldTriggerRemoteLogout(false, 'tab-2', 'tab-1'), true);
});
