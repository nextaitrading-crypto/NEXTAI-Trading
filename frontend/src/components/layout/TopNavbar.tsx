import React from 'react';
import {
  ShieldAlert, Activity, Bell, Cpu, RefreshCw, Power, Lock, CheckCircle2, AlertTriangle, Layers, LogOut
} from 'lucide-react';
import { RiskStatus, WorkstationDashboardSummary, WorkstationSystemHealth } from '../../types';
import { AuthSessionState } from '../../services/authSession';

interface TopNavbarProps {
  summary?: WorkstationDashboardSummary | null;
  systemHealth?: WorkstationSystemHealth | null;
  riskStatus?: RiskStatus | null;
  feedStatusBadge?: string;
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
  riskStatus,
  feedStatusBadge = 'NOT_CONFIGURED',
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

  const marketStatus = summary?.market_session_status || 'CLOSED';
  const lastUpdated = summary?.last_updated_timestamp
    ? new Date(summary.last_updated_timestamp).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
    : 'LIVE';

  // Overall system health indicator
  const healthStatus = systemHealth?.overall_health || 'HEALTHY';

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

      {/* 2. CENTER: Market Status & Transparent Data Source Badge */}
      <div className="hidden lg:flex items-center space-x-3 text-xs font-mono">
        {/* 1. Market Session Status */}
        <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-md">
          <span className={`w-2 h-2 rounded-full ${
            marketStatus === 'OPEN' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
          }`} />
          <span className="text-slate-400 text-[11px]">MARKET:</span>
          <span className="font-bold text-white text-[11px]">{marketStatus}</span>
        </div>

        {/* 2. Upstox Authentication Badge */}
        <div className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md border text-[11px] font-bold tracking-wide uppercase ${
          upstoxAuthState === 'UPSTOX AUTHENTICATED'
            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
            : upstoxAuthState === 'AUTHENTICATION_FAILED'
            ? 'bg-rose-950/60 text-rose-400 border-rose-500/40'
            : 'bg-amber-950/60 text-amber-400 border-amber-500/40'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${
            upstoxAuthState === 'UPSTOX AUTHENTICATED' ? 'bg-emerald-400' : 'bg-amber-400'
          }`} />
          <span>{upstoxAuthState}</span>
        </div>

        {/* 3. WebSocket Connection Status */}
        <div className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md border text-[11px] font-bold tracking-wide uppercase ${
          wsConnectionState === 'CONNECTED'
            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
            : 'bg-slate-900 text-slate-400 border-slate-800'
        }`}>
          <span className="text-slate-500">CONNECTION:</span>
          <span className={wsConnectionState === 'CONNECTED' ? 'text-emerald-400' : 'text-slate-300'}>
            {wsConnectionState}
          </span>
        </div>

        {/* 4. Data Source Badge */}
        <div className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md border text-[11px] font-bold tracking-wide uppercase ${
          dataSource === 'UPSTOX'
            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
            : 'bg-amber-950/60 text-amber-400 border-amber-500/40'
        }`}>
          <span className="text-slate-500">DATA SOURCE:</span>
          <span>{dataSource === 'UPSTOX' ? 'UPSTOX' : 'WAITING FOR VERIFIED LIVE DATA'}</span>
        </div>

        {/* 5. Last Updated Timestamp */}
        <div className="text-[10px] text-slate-500 flex items-center space-x-1">
          <span>UPDATED:</span>
          <span className="text-slate-400 font-semibold">{lastUpdated}</span>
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
          title="Open System Health & Subsystems"
          className="flex items-center space-x-1.5 px-2.5 py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-lg text-xs font-mono transition"
        >
          <Activity className={`w-3.5 h-3.5 ${
            healthStatus === 'HEALTHY' ? 'text-emerald-400' :
            healthStatus === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
          }`} />
          <span className="text-[11px] font-semibold text-slate-300 hidden md:inline">SYSTEM:</span>
          <span className={`text-[10px] font-bold uppercase ${
            healthStatus === 'HEALTHY' ? 'text-emerald-400' :
            healthStatus === 'DEGRADED' ? 'text-amber-400' : 'text-rose-400'
          }`}>
            {healthStatus}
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
        <div className="hidden xl:flex items-center space-x-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-400">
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
