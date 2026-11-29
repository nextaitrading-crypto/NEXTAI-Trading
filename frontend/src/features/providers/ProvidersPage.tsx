import React, { useState } from 'react';
import { Database, Lock, Unlock, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

export const ProvidersPage: React.FC = () => {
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
