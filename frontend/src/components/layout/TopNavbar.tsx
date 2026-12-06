import React from 'react';
import {
  Activity, Bell, RefreshCw, Power, Lock, LogOut, Menu, User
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
  onToggleMobileMenu?: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  summary,
  systemHealth,
  healthMonitor,
  syncState = 'CONNECTED',
  reconnectAttempt = 0,
  lastUpdatedIso,
  dataProvenance = 'ILLUSTRATIVE_SAMPLE_DATA',
  unreadAlertCount = 0,
  authSession,
  onLogout,
  onOpenKillSwitch,
  onOpenNotifications,
  onNavigateToHealth,
  onRefreshData,
  isRefreshing = false,
  onToggleMobileMenu,
}) => {
  const spotPrice = summary?.spot_price ?? 24150.0;
  const pointChange = summary?.spot_change ?? 0.0;
  const pctChange = summary?.spot_pct_change ?? 0.0;
  const isUp = pctChange >= 0;

  const effectiveTs = lastUpdatedIso || summary?.last_updated_timestamp;
  const lastUpdated = effectiveTs
    ? new Date(effectiveTs).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
    : 'SYNCING';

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

  const isHealthy =
    healthStatus === 'ONLINE' || healthStatus === 'HEALTHY' || healthStatus.startsWith('OPTIMAL');

  return (
    <header className="h-14 bg-slate-950/95 backdrop-blur border-b border-slate-800/90 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-4 z-30 select-none shrink-0">
      {/* 1. LEFT: Mobile Menu Trigger, Brand & NIFTY 50 Spot */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-1.5 sm:p-2 -ml-0.5 text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* Brand Logo */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center font-mono font-bold text-white text-xs sm:text-sm tracking-wider shadow-lg shadow-indigo-500/20">
            NX
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-xs sm:text-base tracking-tight text-white leading-tight">
              NEXTRADE<span className="text-cyan-400">.AI</span>
            </span>
            <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase hidden sm:block">
              EDUCATIONAL TERMINAL
            </span>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800 hidden lg:block" />

        {/* NIFTY 50 Quote Pill (lg+ to prevent mid-width header crowding) */}
        <div className="hidden lg:flex items-center space-x-2 bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-1 font-mono tabular-nums shrink-0">
          <div className="flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-bold text-white text-xs tracking-wide">NIFTY 50</span>
          </div>
          <div className="h-3.5 w-px bg-slate-700/70" />
          <div className="flex items-baseline space-x-1.5">
            <span className="text-xs font-bold text-white">
              ₹{Number(spotPrice ?? 24150).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className={`text-[11px] font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isUp ? '+' : ''}{Number(pointChange ?? 0).toFixed(2)} ({isUp ? '+' : ''}{Number(pctChange ?? 0).toFixed(2)}%)
            </span>
          </div>
        </div>
      </div>

      {/* 2. CENTER: Simulation, Backend Sync, Provenance & Timestamp (xl+ to avoid overlap) */}
      <div className="hidden xl:flex items-center gap-1.5 text-[10px] font-mono min-w-0">
        <div className="flex items-center space-x-1 bg-cyan-950/50 border border-cyan-500/40 px-2 py-1 rounded-md shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-bold text-cyan-300">LIVE SIMULATION</span>
        </div>

        <div
          className={`flex items-center space-x-1 px-2 py-1 rounded-md border font-bold tracking-wide uppercase shrink-0 ${
            syncState === 'CONNECTED'
              ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
              : syncState === 'RECONNECTING'
              ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
              : 'bg-slate-900 text-slate-300 border-slate-700'
          }`}
        >
          <span className="text-slate-400 hidden 2xl:inline">BACKEND:</span>
          <span>
            {syncState === 'RECONNECTING' ? `RECONNECTING (#${reconnectAttempt})` : syncState}
          </span>
        </div>

        <div className="flex items-center space-x-1 px-2 py-1 rounded-md border font-bold tracking-wide uppercase bg-amber-950/60 text-amber-300 border-amber-500/40 shrink-0">
          <span>{dataProvenance}</span>
        </div>

        <div className="flex text-[10px] text-slate-400 items-center space-x-1 px-1 shrink-0 tabular-nums">
          <span className="hidden 2xl:inline">UPDATED:</span>
          <span className="text-slate-200 font-semibold">{lastUpdated}</span>
        </div>
      </div>

      {/* 3. RIGHT: Refresh, System Health, Alerts, User Profile/Logout & Kill Switch */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {onRefreshData && (
          <button
            onClick={onRefreshData}
            disabled={isRefreshing}
            title="Refresh NIFTY Telemetry"
            aria-label="Refresh telemetry"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        )}

        {/* System Health Indicator */}
        <button
          onClick={onNavigateToHealth}
          title={healthTooltip}
          className="flex items-center space-x-1 sm:space-x-1.5 px-1.5 sm:px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-xs font-mono transition shrink-0"
        >
          <Activity
            className={`w-3.5 h-3.5 ${
              isHealthy ? 'text-emerald-400' : healthStatus === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
            }`}
          />
          <span
            className={`text-[10px] font-bold uppercase max-w-[115px] truncate tabular-nums ${
              isHealthy ? 'text-emerald-400' : healthStatus === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
            }`}
          >
            {healthStatus}
            {healthLatencyLabel ? <span className="hidden sm:inline"> ({healthLatencyLabel})</span> : ''}
          </span>
        </button>

        {/* Notifications */}
        <button
          onClick={onOpenNotifications}
          title="Notifications & Operational Alerts"
          aria-label="Notifications"
          className="relative p-1.5 sm:p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
        >
          <Bell className="w-4 h-4" />
          {unreadAlertCount > 0 && (
            <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
              {unreadAlertCount > 9 ? '9+' : unreadAlertCount}
            </span>
          )}
        </button>

        {/* Safety Lock Label */}
        <div className="hidden 2xl:flex items-center space-x-1 px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
          <Lock className="w-3 h-3 text-emerald-400" />
          <span>READ_ONLY</span>
        </div>

        {/* User Profile & Logout */}
        {authSession && onLogout && (
          <button
            onClick={onLogout}
            title={`Signed in as ${authSession.userLabel} (${authSession.mode}). Click to sign out.`}
            className="flex items-center space-x-1.5 px-1.5 sm:px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-lg text-xs transition shrink-0"
          >
            <User className="w-3.5 h-3.5 text-cyan-400 hidden sm:inline" />
            <span className="hidden 2xl:inline text-cyan-300 font-mono text-[11px] max-w-[96px] truncate">
              {authSession.userLabel}
            </span>
            <LogOut className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden md:inline font-mono text-[11px] font-semibold">LOGOUT</span>
          </button>
        )}

        {/* Emergency Kill Switch */}
        <button
          onClick={onOpenKillSwitch}
          title="Emergency Kill Switch"
          className="flex items-center space-x-1.5 px-2 sm:px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold font-mono tracking-wide shadow-md shadow-rose-950/50 transition active:scale-95 shrink-0"
        >
          <Power className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">KILL SWITCH</span>
        </button>
      </div>
    </header>
  );
};
