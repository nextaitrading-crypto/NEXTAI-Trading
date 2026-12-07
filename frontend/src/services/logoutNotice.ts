export type LogoutOrigin = 'local' | 'remote_tab' | 'expired' | 'ended';

export function resolveLogoutNotice(origin: LogoutOrigin, customNotice?: unknown): string {
  if (typeof customNotice === 'string' && customNotice.trim().length > 0) {
    return customNotice;
  }
  switch (origin) {
    case 'remote_tab':
      return 'Signed out from another tab.';
    case 'expired':
      return 'Session expired after 30 minutes. Please sign in again.';
    case 'ended':
      return 'Session ended. Please sign in.';
    case 'local':
    default:
      return 'You have been signed out securely.';
  }
}

export function shouldTriggerRemoteLogout(
  localLogoutInProgress: boolean,
  senderTabId?: string,
  currentTabId?: string
): boolean {
  if (localLogoutInProgress) return false;
  if (senderTabId && currentTabId && senderTabId === currentTabId) return false;
  return true;
}
