import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, AlertTriangle, Lock, RefreshCw, Layers } from 'lucide-react';
import { RiskStatus } from '../../types';
import { api } from '../../services/api';

interface RiskCenterPageProps {
  riskStatus: RiskStatus | null;
  onOpenKillSwitch: () => void;
  onRefresh: () => void;
}

export const RiskCenterPage: React.FC<RiskCenterPageProps> = ({
  riskStatus,
  onOpenKillSwitch,
  onRefresh
}) => {
  const [violations, setViolations] = useState<any[]>([
    {
      id: 1,
      rule_name: 'SCOPE_ENFORCEMENT',
      symbol: 'BANKNIFTY26NOV52000CE',
      rejection_reason: 'Non-NIFTY instrument rejected. Only NIFTY 50 CE and PE options contracts are permitted.',
      timestamp: '10:14:02'
    },
    {
      id: 2,
      rule_name: 'LIQUIDITY_BID_ASK_SPREAD',
      symbol: 'NIFTY26NOV24500CE',
      rejection_reason: 'Deep OTM bid-ask spread exceeded 5.0% risk tolerance threshold.',
      timestamp: '09:48:33'
    },
    {
      id: 3,
      rule_name: 'GREEKS_DELTA_LIMIT',
      symbol: 'NIFTY26NOV24150CE',
      rejection_reason: 'Proposed multi-lot long order breached absolute portfolio Delta limit (150.0).',
      timestamp: '09:22:15'
    }
  ]);

  // All 15 Pre-Trade Risk Gates
  const riskGates = [
    { id: '01', name: 'SCOPE', desc: 'Strict NIFTY CE/PE options only. Other indices rejected.' },
    { id: '02', name: 'EXPIRY', desc: 'Expiry in future; entry blocked within minimum DTE cutoff.' },
    { id: '03', name: 'FRESHNESS', desc: 'Option chain snapshot age <= 30 seconds; quality not STALE.' },
    { id: '04', name: 'SPREAD', desc: 'Bid-Ask spread within configured tolerance (<5%).' },
    { id: '05', name: 'DEPTH', desc: 'Executable quote depth present on required side.' },
    { id: '06', name: 'SLIPPAGE', desc: 'Estimated execution slippage acceptable.' },
    { id: '07', name: 'MAX LOSS', desc: 'Strategy defined maximum loss <= ₹25,000.' },
    { id: '08', name: 'CASH', desc: 'Free virtual cash covers margin and debit + 5% buffer.' },
    { id: '09', name: 'MARGIN', desc: 'Post-trade portfolio capital utilization <= 80%.' },
    { id: '10', name: 'MAX POS', desc: 'Active strategy positions count <= 5 concurrent.' },
    { id: '11', name: 'STRIKE', desc: 'Post-trade exposure on single strike <= 25% of capital.' },
    { id: '12', name: 'EXP CONC', desc: 'Post-trade exposure on single expiry <= 50% of capital.' },
    { id: '13', name: 'DELTA', desc: 'Net portfolio absolute Delta <= 150.0.' },
    { id: '14', name: 'GAMMA', desc: 'Net portfolio absolute Gamma <= 25.0.' },
    { id: '15', name: 'SYS STATE', desc: 'State != HALTED; circuit breaker not tripped.' },
  ];

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto font-mono select-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>PHASE 13 RISK MANAGEMENT & SAFETY ENGINE</span>
          </h1>
          <p className="text-xs text-slate-400">
            Institutional deterministic safety controls & 15 pre-trade veto gates. AI models CANNOT override these rules.
          </p>
        </div>

        {/* Emergency Stop Action */}
        <button
          onClick={onOpenKillSwitch}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-bold text-xs transition-all shadow-lg ${
            riskStatus?.kill_switch_active
              ? 'bg-rose-600 text-white animate-bounce'
              : 'bg-rose-950/40 border border-rose-500/60 text-rose-400 hover:bg-rose-600 hover:text-white'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>{riskStatus?.kill_switch_active ? 'EMERGENCY HALT ACTIVE' : 'STOP ALL TRADING (KILL SWITCH)'}</span>
        </button>
      </div>

      {/* Primary Risk Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500">OPERATIONAL RISK STATE</div>
          <div className={`text-xl font-bold mt-1 ${
            riskStatus?.system_status === 'HEALTHY' || !riskStatus?.kill_switch_active ? 'text-emerald-400' : 'text-rose-400'
          }`}>
            {riskStatus?.kill_switch_active ? 'HALTED' : (riskStatus?.system_status || 'NORMAL')}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Trading Allowed: <strong className={!riskStatus?.kill_switch_active ? 'text-emerald-400' : 'text-rose-400'}>{!riskStatus?.kill_switch_active ? 'YES (PAPER ONLY)' : 'FROZEN'}</strong>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500">DAILY LOSS LIMIT</div>
          <div className="text-xl font-bold text-white mt-1">
            ₹0.00 / ₹25,000.00
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Trips circuit breaker upon ₹25,000 breach
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500">PORTFOLIO DRAWDOWN</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            0.00%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Max Daily Drawdown Limit: 2.5%
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500">OPEN POSITIONS CEILING</div>
          <div className="text-xl font-bold text-cyan-400 mt-1">
            {riskStatus?.current_open_positions || 0} / {riskStatus?.max_open_positions || 5}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Max 5 simultaneous active strategies
          </div>
        </div>
      </div>

      {/* 15 Pre-Trade Risk Gates Overview Grid */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>ALL 15 PRE-TRADE RISK GATES (NON-BYPASSABLE VETO)</span>
          </h2>
          <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800/40 px-2 py-0.5 rounded font-bold">
            15 / 15 GATES ACTIVE
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {riskGates.map((g) => (
            <div key={g.id} className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-cyan-400">GATE {g.id}</span>
                <span className="text-emerald-400 font-bold">ARMED</span>
              </div>
              <div className="text-xs font-bold text-white">{g.name}</div>
              <p className="text-[10px] text-slate-400 font-sans leading-tight">{g.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Violations & Rejection Log */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <span className="text-xs font-bold text-white">
            RISK ENGINE VETO & REJECTION AUDIT LOG ({violations.length})
          </span>
          <span className="text-[10px] text-rose-400 bg-rose-950/60 border border-rose-800/40 px-2 py-0.5 rounded font-bold">
            DETERMINISTIC VETOES
          </span>
        </div>

        <div className="divide-y divide-slate-850 text-xs">
          {violations.map((v) => (
            <div key={v.id} className="p-3.5 space-y-1 hover:bg-slate-850/50 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span className="font-bold text-rose-400">{v.rule_name}</span>
                  <span className="text-white font-bold">[{v.symbol}]</span>
                </div>
                <span className="text-slate-500 text-[10px]">{v.timestamp}</span>
              </div>
              <p className="text-slate-400 text-[11px] font-sans pl-6">{v.rejection_reason}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
