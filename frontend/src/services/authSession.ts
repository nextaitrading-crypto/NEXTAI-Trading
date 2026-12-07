import { api, getAuthToken, setAuthToken, clearAuthToken } from './api';

export type AuthMode = 'backend_user' | 'backend_token' | 'read_only_demo';

export interface AuthSessionState {
  authenticated: boolean;
  mode: AuthMode;
  userLabel: string;
  role?: string;
  issuedAt: number;
  expiresAt: number;
}

const SESSION_STORAGE_KEY = 'nextrade_auth_session_v1';
export const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes

const readStoredSession = (): AuthSessionState | null => {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSessionState;
    if (!parsed || !parsed.authenticated || typeof parsed.expiresAt !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const writeStoredSession = (session: AuthSessionState): void => {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
};

export const clearStoredSession = (): void => {
  clearAuthToken();
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const getActiveSession = (): AuthSessionState | null => {
  const session = readStoredSession();
  if (!session) return null;

  if (Date.now() >= session.expiresAt) {
    clearStoredSession();
    return null;
  }

  if ((session.mode === 'backend_user' || session.mode === 'backend_token') && !getAuthToken()) {
    clearStoredSession();
    return null;
  }

  return session;
};

export const isSessionExpired = (): boolean => {
  const session = readStoredSession();
  if (!session) return false;
  return Date.now() >= session.expiresAt;
};

/**
 * Restores a valid active session on mount or initializes local dev backend session.
 * Never auto-authenticates unauthenticated visitors in standalone/production mode.
 */
export const restoreOrInitializeSession = async (): Promise<AuthSessionState | null> => {
  const active = getActiveSession();
  if (active) {
    if (active.mode === 'backend_user' || active.mode === 'backend_token') {
      const token = getAuthToken();
      if (!token) {
        clearStoredSession();
        return null;
      }
      try {
        await api.verifyToken(token);
        return active;
      } catch (err: any) {
        const msg = (err?.message || '').toLowerCase();
        if (msg.includes('invalid') || msg.includes('expired') || msg.includes('unauthorized')) {
          clearStoredSession();
          return null;
        }
        return active;
      }
    }
    return active;
  }

  // Only attempt dev auto-handshake if running on localhost and backend dev /auth/session allows it
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    const devToken = await api.initializeAuthSession();
    if (devToken) {
      const now = Date.now();
      const devSession: AuthSessionState = {
        authenticated: true,
        mode: 'backend_token',
        userLabel: 'Local Dev Operator',
        role: 'operator',
        issuedAt: now,
        expiresAt: now + SESSION_TTL_MS,
      };
      writeStoredSession(devSession);
      return devSession;
    }
  }

  return null;
};

/**
 * Authenticates via username/email + password against the backend /auth/login endpoint.
 * Stores the signed expiring JWT returned by the server.
 */
export const loginWithCredentials = async (identifier: string, password: string): Promise<AuthSessionState> => {
  const cleanId = identifier.trim();
  if (!cleanId || !password) {
    throw new Error('Username/email and password are required.');
  }

  const res = await api.login({ identifier: cleanId, password });
  if (!res?.access_token) {
    throw new Error('Server did not return a valid session token.');
  }

  setAuthToken(res.access_token);
  const now = Date.now();
  const expiresAt = typeof res.expires_at === 'number' ? res.expires_at : now + SESSION_TTL_MS;
  const session: AuthSessionState = {
    authenticated: true,
    mode: 'backend_user',
    userLabel: res.user?.username || cleanId,
    role: res.user?.role || 'trader',
    issuedAt: now,
    expiresAt,
  };
  writeStoredSession(session);
  return session;
};

/**
 * Registers a new user account on the backend /auth/register endpoint and starts a signed session.
 */
export const registerAccount = async (username: string, email: string, password: string): Promise<AuthSessionState> => {
  const cleanUser = username.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanUser.length < 3) {
    throw new Error('Username must be at least 3 characters.');
  }
  if (!cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const res = await api.register({ username: cleanUser, email: cleanEmail, password });
  if (!res?.access_token) {
    throw new Error('Registration succeeded but no session token was returned.');
  }

  setAuthToken(res.access_token);
  const now = Date.now();
  const expiresAt = typeof res.expires_at === 'number' ? res.expires_at : now + SESSION_TTL_MS;
  const session: AuthSessionState = {
    authenticated: true,
    mode: 'backend_user',
    userLabel: res.user?.username || cleanUser,
    role: res.user?.role || 'trader',
    issuedAt: now,
    expiresAt,
  };
  writeStoredSession(session);
  return session;
};

/**
 * Authenticates against the backend server using a Bearer Access Token.
 */
export const loginWithBackendToken = async (rawToken: string): Promise<AuthSessionState> => {
  const token = rawToken.trim();
  if (!token) {
    throw new Error('Access token is required.');
  }

  const res = await api.verifyToken(token);
  setAuthToken(token);

  const now = Date.now();
  const expiresAt = typeof res?.expires_at === 'number' ? res.expires_at : now + SESSION_TTL_MS;
  const session: AuthSessionState = {
    authenticated: true,
    mode: 'backend_token',
    userLabel: res?.user || 'Verified Operator',
    role: 'operator',
    issuedAt: now,
    expiresAt,
  };
  writeStoredSession(session);
  return session;
};

/**
 * Starts a time-bounded read-only educational session ONLY when no backend auth server is reachable
 * (e.g., standalone Vercel deployment). If a backend is reachable and enforces auth, rejects bypass.
 */
export const loginReadOnlyEducationalDemo = async (operatorName?: string): Promise<AuthSessionState> => {
  try {
    const status = await api.getAuthStatus();
    if (status && status.require_auth) {
      throw new Error('Backend authentication is active. Please sign in with your account or API Access Token.');
    }
  } catch (err: any) {
    if (err?.message?.includes('Backend authentication is active')) {
      throw err;
    }
    // Backend is unreachable (expected in standalone Vercel read-only deployment)
  }

  clearAuthToken();
  const now = Date.now();
  const cleanLabel = (operatorName || '').trim() || 'Educational Reviewer';
  const session: AuthSessionState = {
    authenticated: true,
    mode: 'read_only_demo',
    userLabel: cleanLabel,
    role: 'viewer',
    issuedAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  writeStoredSession(session);
  return session;
};

export {
  type LogoutOrigin,
  resolveLogoutNotice,
  shouldTriggerRemoteLogout,
} from './logoutNotice';

export const logoutSession = (): void => {
  const active = readStoredSession();
  if (active && (active.mode === 'backend_user' || active.mode === 'backend_token') && getAuthToken()) {
    // Best-effort server-side token revocation
    api.logoutServer().catch(() => {});
  }
  clearStoredSession();
};
