export type BackendHealthStatus = 'ONLINE' | 'DEGRADED' | 'OFFLINE';
export type DatabaseHealthStatus = 'CONNECTED' | 'DISCONNECTED' | 'UNKNOWN';

export interface HealthMonitorSnapshot {
  status: BackendHealthStatus;
  databaseStatus: DatabaseHealthStatus;
  latencyMs: number | null;
  dbLatencyMs: number | null;
  httpStatus: number | null;
  lastSuccessTimestamp: string | null;
  lastCheckedTimestamp: string | null;
  consecutiveFailures: number;
  lastError: string | null;
  isChecking: boolean;
}

type HealthListener = (snapshot: HealthMonitorSnapshot) => void;

const HEALTH_POLL_INTERVAL_MS = 15000;
const HEALTH_TIMEOUT_MS = 5000;

export const resolveHealthCheckUrl = (): string => {
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === 'string') {
    const clean = envUrl.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
    return `${clean}/`;
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return `${window.location.origin}/api/v1/health`;
  }
  return 'http://127.0.0.1:8000/';
};

class HealthMonitorService {
  private listeners = new Set<HealthListener>();
  private state: HealthMonitorSnapshot = {
    status: 'OFFLINE',
    databaseStatus: 'UNKNOWN',
    latencyMs: null,
    dbLatencyMs: null,
    httpStatus: null,
    lastSuccessTimestamp: null,
    lastCheckedTimestamp: null,
    consecutiveFailures: 0,
    lastError: null,
    isChecking: false,
  };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;
  private running = false;
  private visibilityBound = false;

  public getSnapshot(): HealthMonitorSnapshot {
    return this.state;
  }

  public subscribe(listener: HealthListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.bindVisibility();
    this.checkNow();
  }

  public stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.unbindVisibility();
  }

  public async checkNow(): Promise<void> {
    if (!this.running) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    if (this.inFlight) {
      return this.inFlight;
    }

    this.update({ isChecking: true });
    this.inFlight = this.executeProbe().finally(() => {
      this.inFlight = null;
      this.scheduleNext();
    });
    return this.inFlight;
  }

  private async executeProbe(): Promise<void> {
    const url = resolveHealthCheckUrl();
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS)
      : null;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      });

      const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - start);
      const nowIso = new Date().toISOString();
      const contentType = response.headers.get('content-type') || '';

      if (!response.ok || !contentType.includes('application/json')) {
        throw new Error(`HTTP ${response.status} (non-JSON health response)`);
      }

      const data = await response.json();
      const rawStatus = String(data?.status || '').toUpperCase();
      const dbRaw = String(data?.database?.status || '').toUpperCase();

      const status: BackendHealthStatus =
        rawStatus === 'DEGRADED' ? 'DEGRADED' : rawStatus === 'ONLINE' ? 'ONLINE' : 'DEGRADED';
      const databaseStatus: DatabaseHealthStatus =
        dbRaw === 'CONNECTED' ? 'CONNECTED' : dbRaw === 'DISCONNECTED' ? 'DISCONNECTED' : 'UNKNOWN';

      this.state = {
        status,
        databaseStatus,
        latencyMs: elapsed,
        dbLatencyMs: typeof data?.database?.latency_ms === 'number' ? data.database.latency_ms : null,
        httpStatus: response.status,
        lastSuccessTimestamp: nowIso,
        lastCheckedTimestamp: nowIso,
        consecutiveFailures: 0,
        lastError: status === 'DEGRADED' ? 'PostgreSQL database check degraded' : null,
        isChecking: false,
      };
      this.emit();
    } catch (err: any) {
      const nowIso = new Date().toISOString();
      this.state = {
        ...this.state,
        status: 'OFFLINE',
        databaseStatus: 'UNKNOWN',
        latencyMs: null,
        dbLatencyMs: null,
        httpStatus: null,
        lastCheckedTimestamp: nowIso,
        consecutiveFailures: this.state.consecutiveFailures + 1,
        lastError: err?.name === 'AbortError' ? 'Health check timed out' : err?.message || 'Backend unreachable',
        isChecking: false,
      };
      this.emit();
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  private scheduleNext(): void {
    if (!this.running) return;
    if (this.timer) clearTimeout(this.timer);
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.timer = setTimeout(() => {
      this.checkNow();
    }, HEALTH_POLL_INTERVAL_MS);
  }

  private handleVisibility = (): void => {
    if (!this.running) return;
    if (document.visibilityState === 'hidden') {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    } else {
      this.checkNow();
    }
  };

  private bindVisibility(): void {
    if (typeof document !== 'undefined' && !this.visibilityBound) {
      document.addEventListener('visibilitychange', this.handleVisibility);
      this.visibilityBound = true;
    }
  }

  private unbindVisibility(): void {
    if (typeof document !== 'undefined' && this.visibilityBound) {
      document.removeEventListener('visibilitychange', this.handleVisibility);
      this.visibilityBound = false;
    }
  }

  private update(patch: Partial<HealthMonitorSnapshot>): void {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb(this.state));
  }
}

export const healthMonitorService = new HealthMonitorService();
