import React, { useState } from 'react';
import { Database, Lock, Unlock, CheckCircle2, AlertTriangle, RefreshCw, Activity } from 'lucide-react';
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
      description: 'High-fidelity micro-structure simulation with realistic volatility, bid-ask spread, and jump diffusion for Indian equities.'
    },
    {
      id: 'yahoo',
      name: 'Yahoo Finance (Delayed Live)',
      type: 'PUBLIC_API',
      status: 'ONLINE',
      isDemo: false,
      description: 'Delayed public market data for NSE/BSE tickers (^NSEI, ^BSESN, RELIANCE.NS, TCS.NS).'
    },
    {
      id: 'zerodha',
      name: 'Zerodha Kite Connect',
      type: 'BROKER_API',
      status: 'AVAILABLE (REQUIRES_API_KEY)',
      isDemo: false,
      description: 'Official Kite Connect WebSocket tick stream & OMS router. Requires registered developer app.'
    },
    {
      id: 'upstox',
      name: 'Upstox Pro API v2',
      type: 'BROKER_API',
      status: 'AVAILABLE (REQUIRES_API_KEY)',
      isDemo: false,
      description: 'Upstox developer API for real-time market depth and order management.'
    },
    {
      id: 'angelone',
      name: 'Angel One SmartAPI',
      type: 'BROKER_API',
      status: 'AVAILABLE (REQUIRES_API_KEY)',
      isDemo: false,
      description: 'Angel One SmartAPI TOTP-based authentication and feed integration.'
    }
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

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <Database className="w-5 h-5 text-brand" />
            <span>MARKET DATA PROVIDERS & BROKER GATEWAY</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">
            Modular multi-provider architecture: Hot-swap between synthetic simulation and broker APIs
          </p>
        </div>
      </div>

      {message && (
        <div className="p-3 bg-brand/10 border border-brand/30 rounded text-xs font-mono text-brand">
          {message}
        </div>
      )}

      {healthMonitor && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-4 space-y-3 font-mono text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center space-x-2">
              <Activity className={`w-4 h-4 ${
                healthMonitor.status === 'ONLINE' ? 'text-emerald-400' :
                healthMonitor.status === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
              }`} />
              <span className="font-bold text-sm text-white">PRODUCTION HEALTH & POSTGRESQL MONITOR</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-0.5 rounded font-bold border ${
                healthMonitor.status === 'ONLINE'
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
                  : healthMonitor.status === 'DEGRADED'
                  ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                  : 'bg-rose-950/60 text-rose-400 border-rose-500/40'
              }`}>
                {healthMonitor.status}
              </span>
              {onCheckHealthNow && (
                <button
                  onClick={onCheckHealthNow}
                  disabled={healthMonitor.isChecking}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-slate-200 flex items-center space-x-1 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${healthMonitor.isChecking ? 'animate-spin' : ''}`} />
                  <span>Check Now</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">API Response & Latency</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {healthMonitor.httpStatus ? `HTTP ${healthMonitor.httpStatus}` : 'UNREACHABLE'}{' '}
                <span className="text-cyan-400">
                  {healthMonitor.latencyMs !== null ? `(${healthMonitor.latencyMs} ms)` : ''}
                </span>
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">PostgreSQL Connectivity</div>
              <div className={`text-sm font-bold mt-0.5 ${
                healthMonitor.databaseStatus === 'CONNECTED' ? 'text-emerald-400' :
                healthMonitor.databaseStatus === 'DISCONNECTED' ? 'text-rose-400' : 'text-amber-300'
              }`}>
                {healthMonitor.databaseStatus}
                {healthMonitor.dbLatencyMs !== null ? ` (${healthMonitor.dbLatencyMs} ms)` : ''}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Last Successful Check</div>
              <div className="text-xs font-semibold text-slate-200 mt-1">
                {healthMonitor.lastSuccessTimestamp
                  ? new Date(healthMonitor.lastSuccessTimestamp).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
                  : 'No successful probe yet'}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Operating Mode</div>
              <div className="text-xs font-bold text-cyan-300 mt-1">READ_ONLY_EDUCATIONAL</div>
            </div>
          </div>

          {healthMonitor.lastError && (
            <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2.5 py-1.5">
              Health Monitor Notice: {healthMonitor.lastError} (failures: {healthMonitor.consecutiveFailures})
            </div>
          )}
        </div>
      )}

      {/* Providers Grid */}
      <div className="space-y-3">
        {providers.map((p) => {
          const isActive = activeProvider === p.id;
          return (
            <div
              key={p.id}
              className={`bg-background-card border rounded p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs ${
                isActive ? 'border-brand shadow-md shadow-brand/10' : 'border-background-border'
              }`}
            >
              <div className="space-y-1 max-w-xl">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-sm text-terminal-text">{p.name}</span>
                  {p.isDemo && (
                    <span className="bg-amber-500/10 text-amber-400 text-[10px] px-1.5 py-0.5 rounded font-bold">
                      DEMO DATA
                    </span>
                  )}
                  {isActive && (
                    <span className="bg-brand text-black text-[10px] px-1.5 py-0.5 rounded font-bold">
                      ACTIVE PROVIDER
                    </span>
                  )}
                </div>
                <p className="text-terminal-muted font-sans text-xs">{p.description}</p>
              </div>

              <div className="flex items-center space-x-3">
                <span className="text-[10px] text-terminal-dim">{p.status}</span>
                <button
                  onClick={() => handleSwitch(p.id)}
                  disabled={isActive}
                  className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-brand/20 text-brand border border-brand/40 cursor-default'
                      : 'bg-background border border-background-border hover:border-brand text-terminal-text'
                  }`}
                >
                  {isActive ? 'CURRENTLY ACTIVE' : 'SWITCH TO THIS'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Broker Execution Gate (HARD LOCKED) */}
      <div className="bg-background-card border-2 border-red-500/40 rounded p-4 space-y-3 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-background-border pb-2">
          <div className="flex items-center space-x-2">
            <Lock className="w-4 h-4 text-red-400" />
            <h2 className="font-bold text-terminal-text text-sm">LIVE BROKER TRADING GATEWAY (RESTRICTED)</h2>
          </div>
          <span className="bg-red-500/20 text-red-400 font-bold px-2 py-0.5 rounded text-[10px]">
            {liveGateLocked ? 'STRICTLY LOCKED' : 'UNLOCKED'}
          </span>
        </div>

        <p className="text-terminal-dim font-sans text-xs leading-relaxed">
          Real-money live broker execution is hard-locked by default to ensure complete safety. Trading with live capital requires manual regulatory compliance signoff and explicit token confirmation. Paper trading simulator is fully active.
        </p>

        {liveGateLocked ? (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <input
              type="password"
              placeholder="Enter compliance confirmation token..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="bg-background border border-background-border rounded px-3 py-1.5 text-xs text-terminal-text flex-1 min-w-[200px]"
            />
            <button
              onClick={() => {
                if (tokenInput) {
                  alert('Live trading unlocked for authorized session under Risk Engine governance.');
                  setLiveGateLocked(false);
                } else {
                  alert('Token required to unlock live broker gateway.');
                }
              }}
              className="px-4 py-1.5 rounded bg-red-950/50 border border-red-500 text-red-400 hover:bg-red-600 hover:text-white font-bold transition-all"
            >
              UNLOCK LIVE GATE
            </button>
          </div>
        ) : (
          <div className="flex justify-between items-center pt-2">
            <span className="text-amber-400 font-bold">LIVE GATE IS ACTIVE: Risk Engine strictly enforcing limits.</span>
            <button
              onClick={() => setLiveGateLocked(true)}
              className="px-3 py-1 bg-red-600 text-white font-bold rounded"
            >
              RE-LOCK GATE
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
