import React, { useState } from 'react';
import { Database, Lock, RefreshCw, Activity, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { HealthMonitorSnapshot } from '../../services/healthMonitorService';

interface ProvidersPageProps {
  healthMonitor?: HealthMonitorSnapshot | null;
  onCheckHealthNow?: () => void;
}

export const ProvidersPage: React.FC<ProvidersPageProps> = ({ healthMonitor, onCheckHealthNow }) => {
  const [activeProvider, setActiveProvider] = useState('synthetic');
  const [liveGateLocked, setLiveGateLocked] = useState(true);
  const [tokenInput, setTokenInput] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const providers = [
    {
      id: 'synthetic',
      name: 'Synthetic Indian Market Simulator (NSE/BSE)',
      type: 'SIMULATOR',
      status: 'ONLINE',
      isDemo: true,
      description: 'High-fidelity micro-structure simulation with realistic volatility, bid-ask spread, and jump diffusion for educational modeling.',
    },
    {
      id: 'yahoo',
      name: 'Yahoo Finance (Delayed Public)',
      type: 'PUBLIC_API',
      status: 'ONLINE',
      isDemo: false,
      description: 'Delayed public market reference data for NSE/BSE tickers (^NSEI, ^BSESN).',
    },
    {
      id: 'zerodha',
      name: 'Zerodha Kite Connect',
      type: 'BROKER_API',
      status: 'LOCKED (READ_ONLY_EDUCATIONAL)',
      isDemo: false,
      description: 'Disabled in educational mode. No live broker connections are permitted.',
    },
    {
      id: 'upstox',
      name: 'Upstox Pro API v2',
      type: 'BROKER_API',
      status: 'LOCKED (READ_ONLY_EDUCATIONAL)',
      isDemo: false,
      description: 'Disabled in educational mode. No live broker connections are permitted.',
    },
  ];

  const handleSwitch = async (id: string) => {
    try {
      await api.switchProvider(id);
      setActiveProvider(id);
      setMessage(`Switched market data provider to: ${id}`);
    } catch (err: any) {
      setMessage(`Failed to switch: ${err.message}`);
    }
  };

  const renderStatusIcon = (status?: string) => {
    if (status === 'ONLINE') return <CheckCircle2 className="w-5 h-5 text-emerald-400" />;
    if (status === 'DEGRADED') return <AlertTriangle className="w-5 h-5 text-amber-400" />;
    return <XCircle className="w-5 h-5 text-rose-400" />;
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-5 max-w-7xl mx-auto font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            <span>System Health, Database &amp; Data Sources</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live backend availability, PostgreSQL connectivity, and read-only educational data providers.
          </p>
        </div>

        <span className="px-2.5 py-1 rounded-md bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 font-mono text-[10px] font-bold">
          READ_ONLY_EDUCATIONAL · ILLUSTRATIVE_SAMPLE_DATA
        </span>
      </div>

      {/* Primary Production Health & PostgreSQL Monitor */}
      {healthMonitor && (
        <div className="terminal-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div className="flex items-center space-x-2.5">
              {renderStatusIcon(healthMonitor.status)}
              <div>
                <h2 className="font-bold text-sm sm:text-base text-white">
                  Production Health &amp; PostgreSQL Monitor
                </h2>
                <p className="text-[11px] text-slate-400">
                  Continuous availability and latency telemetry for Railway API &amp; PostgreSQL.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span
                className={`px-2.5 py-1 rounded-md font-mono text-xs font-bold border ${
                  healthMonitor.status === 'ONLINE'
                    ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
                    : healthMonitor.status === 'DEGRADED'
                    ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                    : 'bg-rose-950/60 text-rose-400 border-rose-500/40'
                }`}
              >
                {healthMonitor.status}
              </span>
              {onCheckHealthNow && (
                <button
                  onClick={onCheckHealthNow}
                  disabled={healthMonitor.isChecking}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-medium text-slate-100 flex items-center space-x-1.5 transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${healthMonitor.isChecking ? 'animate-spin' : ''}`} />
                  <span>Check Now</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
            <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-400 uppercase">API Response &amp; Latency</div>
              <div className="text-sm font-bold text-white mt-1">
                {healthMonitor.httpStatus ? `HTTP ${healthMonitor.httpStatus}` : 'UNREACHABLE'}{' '}
                <span className="text-cyan-400">
                  {healthMonitor.latencyMs !== null ? `(${healthMonitor.latencyMs} ms)` : ''}
                </span>
              </div>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-400 uppercase">PostgreSQL Connectivity</div>
              <div
                className={`text-sm font-bold mt-1 ${
                  healthMonitor.databaseStatus === 'CONNECTED'
                    ? 'text-emerald-400'
                    : healthMonitor.databaseStatus === 'DISCONNECTED'
                    ? 'text-rose-400'
                    : 'text-amber-300'
                }`}
              >
                {healthMonitor.databaseStatus}
                {healthMonitor.dbLatencyMs !== null ? ` (${healthMonitor.dbLatencyMs} ms)` : ''}
              </div>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-400 uppercase">Last Successful Check</div>
              <div className="text-xs font-semibold text-slate-200 mt-1.5">
                {healthMonitor.lastSuccessTimestamp
                  ? new Date(healthMonitor.lastSuccessTimestamp).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
                  : 'No successful probe yet'}
              </div>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-400 uppercase">Operating Mode</div>
              <div className="text-xs font-bold text-cyan-300 mt-1.5">READ_ONLY_EDUCATIONAL</div>
            </div>
          </div>

          {healthMonitor.lastError && (
            <div className="text-xs font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-2">
              Health Monitor Notice: {healthMonitor.lastError} (failures: {healthMonitor.consecutiveFailures})
            </div>
          )}
        </div>
      )}

      {message && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-lg text-xs font-mono text-emerald-300">
          {message}
        </div>
      )}

      {/* Read-Only Educational Data Sources */}
      <div className="terminal-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80">
          <Database className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-bold text-white">Educational Data Sources</h2>
        </div>

        <div className="space-y-2.5">
          {providers.map((p) => {
            const isActive = activeProvider === p.id;
            const isLockedBroker = p.type === 'BROKER_API';
            return (
              <div
                key={p.id}
                className={`bg-slate-950/90 border rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  isActive ? 'border-cyan-500/50 shadow-sm shadow-cyan-950/40' : 'border-slate-800'
                }`}
              >
                <div className="space-y-1 max-w-xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-white">{p.name}</span>
                    {p.isDemo && (
                      <span className="bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px] px-1.5 py-0.5 rounded font-bold">
                        ILLUSTRATIVE_SAMPLE_DATA
                      </span>
                    )}
                    {isActive && (
                      <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono text-[10px] px-1.5 py-0.5 rounded font-bold">
                        ACTIVE SOURCE
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-xs">{p.description}</p>
                </div>

                <div className="flex items-center space-x-3">
                  <span className="font-mono text-[10px] text-slate-400">{p.status}</span>
                  <button
                    onClick={() => handleSwitch(p.id)}
                    disabled={isActive || isLockedBroker}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      isActive
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default'
                        : isLockedBroker
                        ? 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
                        : 'bg-slate-900 border border-slate-700 hover:border-cyan-500 text-slate-200'
                    }`}
                  >
                    {isActive ? 'ACTIVE' : isLockedBroker ? 'LOCKED' : 'SELECT'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Broker Execution Gate (HARD LOCKED) */}
      <div className="terminal-card border-rose-500/40 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center space-x-2">
            <Lock className="w-4 h-4 text-rose-400" />
            <h2 className="font-bold text-white text-sm">Live Broker Trading Gateway (Restricted)</h2>
          </div>
          <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 font-mono font-bold px-2 py-0.5 rounded text-[10px]">
            {liveGateLocked ? 'STRICTLY LOCKED · READ_ONLY_EDUCATIONAL' : 'UNLOCKED'}
          </span>
        </div>

        <p className="text-slate-400 text-xs leading-relaxed">
          Real-money live broker execution is hard-locked in <code className="text-cyan-300">READ_ONLY_EDUCATIONAL</code> mode. All simulations run exclusively against illustrative virtual capital.
        </p>

        {liveGateLocked ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="password"
              placeholder="Compliance confirmation disabled in educational mode..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 flex-1 min-w-[200px]"
            />
            <button
              onClick={() => setLiveGateLocked(true)}
              className="px-4 py-1.5 rounded-lg bg-rose-950/50 border border-rose-500/50 text-rose-300 font-mono text-xs font-bold cursor-not-allowed"
            >
              LOCKED (EDUCATIONAL)
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
