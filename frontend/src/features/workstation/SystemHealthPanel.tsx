import React from 'react';
import {
  Activity, CheckCircle2, AlertTriangle, XCircle, ShieldCheck, Database,
  Cpu, HardDrive, Clock, Lock, RefreshCw
} from 'lucide-react';
import { WorkstationSystemHealth } from '../../types';

interface SystemHealthPanelProps {
  healthData: WorkstationSystemHealth | null;
  onRefresh: () => void;
  isLoading?: boolean;
}

export const SystemHealthPanel: React.FC<SystemHealthPanelProps> = ({
  healthData,
  onRefresh,
  isLoading = false,
}) => {
  if (!healthData) {
    return (
      <div className="flex items-center justify-center h-64 bg-slate-900 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-3 text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
          <span>Polling System Telemetry...</span>
        </div>
      </div>
    );
  }

  const formatUptime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs}h ${mins}m ${secs}s`;
  };

  return (
    <div className="space-y-6">
      {/* Top Health Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-600/20 rounded-xl border border-emerald-500/30">
            <Activity className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-wide">SYSTEM OPERATIONAL RELIABILITY</h2>
              <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${
                healthData.overall_health === 'HEALTHY'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-950 text-rose-300 border border-rose-500/40'
              }`}>
                ● {healthData.overall_health}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Real-time telemetry and component integrity across market feeds, database, archivers, and risk engine.
            </p>
          </div>
        </div>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Health
        </button>
      </div>

      {/* Security & Isolation Guardrails */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 bg-emerald-950 rounded-lg border border-emerald-700">
            <Lock className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Broker Execution Lock</div>
            <div className="text-sm font-bold text-white">LIVE_TRADING_ENABLED=false</div>
            <div className="text-[10px] text-emerald-400 font-mono mt-0.5">Isolated from Live Exchanges</div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 bg-indigo-950 rounded-lg border border-indigo-700">
            <HardDrive className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Simulation Storage</div>
            <div className="text-sm font-bold text-white">SQLite WAL Mode</div>
            <div className="text-[10px] text-indigo-300 font-mono mt-0.5">ACID Compliant Local DB</div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 bg-purple-950 rounded-lg border border-purple-700">
            <Clock className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Workstation Uptime</div>
            <div className="text-sm font-bold text-white font-mono">{formatUptime(healthData.uptime_seconds)}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Threads: {healthData.active_threads}</div>
          </div>
        </div>
      </div>

      {/* Subsystem Health Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-3 border-b border-slate-800 font-semibold text-xs text-slate-300 uppercase tracking-wider">
          Subsystems Status & Heartbeats
        </div>
        <div className="divide-y divide-slate-800">
          {healthData.subsystems.map((sub) => (
            <div key={sub.subsystem_name} className="p-4 flex items-center justify-between hover:bg-slate-850/50 transition">
              <div className="flex items-center gap-3">
                {sub.status === 'ONLINE' || sub.status === 'HEALTHY' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                )}
                <div>
                  <div className="text-sm font-bold text-white">{sub.subsystem_name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{sub.details}</div>
                </div>
              </div>

              <div className="text-right">
                <span className={`px-2 py-0.5 text-xs font-bold rounded ${
                  sub.status === 'ONLINE' || sub.status === 'HEALTHY'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                    : 'bg-amber-950 text-amber-300 border border-amber-700'
                }`}>
                  {sub.status}
                </span>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  Latency: {sub.latency_ms.toFixed(1)}ms
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
