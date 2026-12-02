import React from 'react';
import {
  ShieldAlert, Activity, Bell, Cpu, RefreshCw, Power, Lock, CheckCircle2, AlertTriangle, Layers, LogOut
} from 'lucide-react';
import { RiskStatus, WorkstationDashboardSummary, WorkstationSystemHealth } from '../../types';
import { AuthSessionState } from '../../services/authSession';
import { SyncConnectionState } from '../../services/dashboardDataService';
import { HealthMonitorSnapshot } from '../../services/healthMonitorService';

interface TopNavbarProps {
  summary?: WorkstationDashboardSummary | null;
  systemHealth?: WorkstationSystemHealth | null;
  healthMonitor?: HealthMonitorSnapshot | null;
  riskStatus?: RiskStatus | null;
  feedStatusBadge?: string;
  syncState?: SyncConnectionState;
  reconnectAttempt?: number;
  lastUpdatedIso?: string;
  dataProvenance?: string;
  syncError?: string | null;
  unreadAlertCount?: number;
  authSession?: AuthSessionState | null;
  onLogout?: () => void;
  onOpenKillSwitch: () => void;
  onOpenNotifications: () => void;
  onNavigateToHealth: () => void;
  onRefreshData?: () => void;
  isRefreshing?: boolean;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  summary,
  systemHealth,
  healthMonitor,
  riskStatus,
  feedStatusBadge = 'NOT_CONFIGURED',
  syncState = 'CONNECTED',
  reconnectAttempt = 0,
  lastUpdatedIso,
  dataProvenance = 'ILLUSTRATIVE_SAMPLE_DATA',
  syncError = null,
  unreadAlertCount = 0,
  authSession,
  onLogout,
  onOpenKillSwitch,
  onOpenNotifications,
  onNavigateToHealth,
  onRefreshData,
  isRefreshing = false,
}) => {
  const spotPrice = summary?.spot_price ?? 24150.0;
  const pointChange = summary?.spot_change ?? 0.0;
  const pctChange = summary?.spot_pct_change ?? 0.0;
  const isUp = pctChange >= 0;

  const marketStatus = summary?.market_session_status || 'SIMULATION';
  const effectiveTs = lastUpdatedIso || summary?.last_updated_timestamp;
  const lastUpdated = effectiveTs
    ? new Date(effectiveTs).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
    : 'SYNCING';

  // Overall system health indicator (prefer live healthMonitor probe when available)
  const healthStatus = healthMonitor?.status || systemHealth?.overall_health || 'OFFLINE';
  const healthLatencyLabel =
    typeof healthMonitor?.latencyMs === 'number' ? `${healthMonitor.latencyMs}ms` : '';
  const healthTooltip = healthMonitor
    ? `Backend: ${healthMonitor.status} | DB: ${healthMonitor.databaseStatus}${
        healthMonitor.lastSuccessTimestamp
          ? ` | Last OK: ${new Date(healthMonitor.lastSuccessTimestamp).toLocaleTimeString('en-IN', { hour12: false })}`
          : ''
      }`
    : 'Open System Health & Subsystems';

  // Phase 23 Upstox Authentication & Live Data Verification Status
  const isUpstoxLive = summary?.upstox_auth_state === 'UPSTOX AUTHENTICATED' && summary?.data_source === 'UPSTOX' && summary?.data_freshness_status === 'LIVE';
  const upstoxAuthState = summary?.upstox_auth_state || (summary?.provider_status === 'AUTHENTICATED' ? 'UPSTOX AUTHENTICATED' : 'NOT AUTHENTICATED');
  const wsConnectionState = summary?.connection_state || 'DISCONNECTED';
  const dataSource = isUpstoxLive ? 'UPSTOX' : (summary?.data_source || 'WAITING');

  return (
    <header className="h-14 bg-slate-950 border-b border-slate-800 flex items-center justify-between px-4 z-30 select-none">
      {/* 1. LEFT: Brand & Dedicated NIFTY 50 Scope Badge */}
      <div className="flex items-center space-x-4">
        {/* Brand Logo */}
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center font-mono font-bold text-white text-base tracking-wider shadow-lg shadow-indigo-500/20">
            NX
          </div>
          <div className="flex flex-col">
            <span className="font-mono font-bold text-base tracking-wider text-white leading-tight">
              NEXTRADE<span className="text-cyan-400">.AI</span>
            </span>
            <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase">
              OPTIONS WORKSTATION
            </span>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800 hidden sm:block" />

        {/* NIFTY 50 Symbol & Quote Badge */}
        <div className="flex items-center space-x-3 bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-1.5 font-mono">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-bold text-white text-xs sm:text-sm tracking-wide">
              NIFTY 50
            </span>
            <span className="text-[10px] text-slate-500 hidden md:inline">
              NSE_INDEX
            </span>
          </div>

          <div className="h-4 w-px bg-slate-700/60" />

          {/* Current Spot Price */}
          <div className="flex items-baseline space-x-2">
            <span className="text-xs sm:text-sm font-bold text-white tracking-wide">
              ₹{Number(spotPrice ?? 24150).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className={`text-[11px] font-semibold flex items-center ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isUp ? '+' : ''}{Number(pointChange ?? 0).toFixed(2)} ({isUp ? '+' : ''}{Number(pctChange ?? 0).toFixed(2)}%)
            </span>
          </div>
        </div>
      </div>

      {/* 2. CENTER: Live Simulation, Connection & Provenance Badges */}
      <div className="hidden lg:flex items-center space-x-1.5 text-[10px] font-mono">
        {/* 1. LIVE SIMULATION Badge */}
        <div className="flex items-center space-x-1 bg-cyan-950/50 border border-cyan-500/40 px-2 py-0.5 rounded-md shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-bold text-cyan-300">LIVE SIMULATION</span>
        </div>

        {/* 2. Sync Connection & Reconnect Status */}
        <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-md border font-bold tracking-wide uppercase shrink-0 ${
          syncState === 'CONNECTED'
            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
            : syncState === 'RECONNECTING'
            ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
            : 'bg-slate-900 text-slate-300 border-slate-700'
        }`}>
          <span className="text-slate-400 hidden xl:inline">SYNC:</span>
          <span>
            {syncState === 'RECONNECTING' ? `RECONNECTING (#${reconnectAttempt})` : syncState}
          </span>
        </div>

        {/* 3. Data Provenance Badge */}
        <div className="flex items-center space-x-1 px-2 py-0.5 rounded-md border font-bold tracking-wide uppercase bg-amber-950/60 text-amber-300 border-amber-500/40 shrink-0">
          <span className="text-slate-400 hidden 2xl:inline">DATA:</span>
          <span>{dataProvenance}</span>
        </div>

        {/* 4. Last Updated Timestamp */}
        <div className="text-[10px] text-slate-400 flex items-center space-x-1 shrink-0">
          <span className="hidden 2xl:inline">UPDATED:</span>
          <span className="text-slate-200 font-semibold">{lastUpdated}</span>
        </div>
      </div>

      {/* 3. RIGHT: Actions, System Health, Notifications & Emergency Controls */}
      <div className="flex items-center space-x-2.5">
        {/* Manual Refresh Button */}
        {onRefreshData && (
          <button
            onClick={onRefreshData}
            disabled={isRefreshing}
            title="Refresh NIFTY Telemetry"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        )}

        {/* System Health Badge Button */}
        <button
          onClick={onNavigateToHealth}
          title={healthTooltip}
          className="flex items-center space-x-1.5 px-2.5 py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-lg text-xs font-mono transition shrink-0"
        >
          <Activity className={`w-3.5 h-3.5 ${
            healthStatus === 'ONLINE' || healthStatus === 'HEALTHY' || healthStatus.startsWith('OPTIMAL') ? 'text-emerald-400' :
            healthStatus === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
          }`} />
          <span className="text-[11px] font-semibold text-slate-300 hidden 2xl:inline">SYSTEM:</span>
          <span className={`text-[10px] font-bold uppercase max-w-[110px] truncate ${
            healthStatus === 'ONLINE' || healthStatus === 'HEALTHY' || healthStatus.startsWith('OPTIMAL') ? 'text-emerald-400' :
            healthStatus === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
          }`}>
            {healthStatus}{healthLatencyLabel ? ` (${healthLatencyLabel})` : ''}
          </span>
        </button>

        {/* Notifications Tray Button */}
        <button
          onClick={onOpenNotifications}
          title="Notifications & Operational Alerts"
          className="relative p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
        >
          <Bell className="w-4 h-4" />
          {unreadAlertCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center animate-bounce">
              {unreadAlertCount > 9 ? '9+' : unreadAlertCount}
            </span>
          )}
        </button>

        {/* Safety Lock Label */}
        <div className="hidden 2xl:flex items-center space-x-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-400">
          <Lock className="w-3 h-3 text-emerald-400" />
          <span>PAPER TRADING ONLY</span>
        </div>

        {/* Session & Logout Control */}
        {authSession && onLogout && (
          <button
            onClick={onLogout}
            title={`Signed in as ${authSession.userLabel} (${authSession.mode}). Click to sign out.`}
            className="flex items-center space-x-1 px-2 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-lg text-xs font-mono transition shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden 2xl:inline text-cyan-300 max-w-[90px] truncate">{authSession.userLabel}</span>
            <span className="hidden sm:inline">LOGOUT</span>
          </button>
        )}

        {/* EMERGENCY KILL SWITCH */}
        <button
          onClick={onOpenKillSwitch}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold font-mono tracking-wide shadow-md shadow-rose-900/40 transition active:scale-95"
        >
          <Power className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">KILL SWITCH</span>
        </button>
      </div>
    </header>
  );
};
