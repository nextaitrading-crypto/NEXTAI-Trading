import React from 'react';
import { ArrowUpRight, ArrowDownRight, Layers, ShieldCheck, Activity, Compass, Target } from 'lucide-react';
import { WorkstationDashboardSummary } from '../../types';

interface MarketTickerProps {
  summary?: WorkstationDashboardSummary | null;
  niftySpot?: number;
  niftyChange?: number;
  niftyPctChange?: number;
}

export const MarketTicker: React.FC<MarketTickerProps> = ({
  summary,
  niftySpot = 24150.0,
  niftyChange = 0.0,
  niftyPctChange = 0.0,
}) => {
  const spot = summary?.spot_price ?? niftySpot ?? 24150.0;
  const change = summary?.spot_change ?? niftyChange ?? 0.0;
  const pct = summary?.spot_pct_change ?? niftyPctChange ?? 0.0;
  const isUp = pct >= 0;

  const atmStrike = summary?.atm_strike ?? (Math.round(spot / 50) * 50);
  const pcr = summary?.pcr ?? 1.0;
  const maxPain = summary?.max_pain ?? atmStrike;
  const vix = summary?.india_vix ?? 14.5;
  const regime = summary?.market_regime ?? 'SIDEWAYS';
  const riskState = summary?.risk_state ?? 'NORMAL';
  const expiry = summary?.current_expiry ?? 'CURRENT';

  return (
    <div className="h-8 bg-slate-950 border-b border-slate-800/80 flex items-center px-4 overflow-x-auto whitespace-nowrap scrollbar-none z-20 text-xs select-none">
      <div className="flex items-center space-x-5 text-[11px] font-mono">
        {/* NIFTY 50 SPOT */}
        <div className="flex items-center space-x-1.5 pr-2 border-r border-slate-800">
          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-400 font-bold border border-indigo-500/30 text-[10px]">
            NIFTY 50
          </span>
          <span className="font-bold text-white tracking-wide">
            ₹{Number(spot ?? 24150).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className={`flex items-center font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
            {isUp ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
            {isUp ? '+' : ''}{Number(change ?? 0).toFixed(2)} ({isUp ? '+' : ''}{Number(pct ?? 0).toFixed(2)}%)
          </span>
        </div>

        {/* ATM STRIKE */}
        <div className="flex items-center space-x-1.5 text-slate-300">
          <span className="text-slate-500">ATM STRIKE:</span>
          <span className="font-bold text-cyan-400 bg-cyan-950/40 px-1.5 py-0.2 rounded border border-cyan-800/40">
            {atmStrike.toLocaleString('en-IN')}
          </span>
        </div>

        {/* PCR */}
        <div className="flex items-center space-x-1.5">
          <span className="text-slate-500">PCR (OI):</span>
          <span className={`font-bold ${(pcr ?? 1.0) >= 1.0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {Number(pcr ?? 1.0).toFixed(2)}
          </span>
          <span className="text-[10px] text-slate-500">
            {(pcr ?? 1.0) >= 1.15 ? 'BULLISH' : (pcr ?? 1.0) <= 0.85 ? 'BEARISH' : 'NEUTRAL'}
          </span>
        </div>

        {/* MAX PAIN */}
        <div className="flex items-center space-x-1.5">
          <span className="text-slate-500">MAX PAIN:</span>
          <span className="font-bold text-amber-400">
            {Number(maxPain ?? 24150).toLocaleString('en-IN')}
          </span>
        </div>

        {/* INDIA VIX */}
        <div className="flex items-center space-x-1.5">
          <span className="text-slate-500">INDIA VIX:</span>
          <span className="font-bold text-purple-400">
            {Number(vix ?? 14.5).toFixed(2)}
          </span>
        </div>

        {/* ACTIVE EXPIRY */}
        <div className="flex items-center space-x-1.5">
          <span className="text-slate-500">EXPIRY:</span>
          <span className="font-semibold text-slate-300">
            {expiry}
          </span>
        </div>

        {/* MARKET REGIME */}
        <div className="flex items-center space-x-1.5">
          <span className="text-slate-500">REGIME:</span>
          <span className="font-semibold text-indigo-300 bg-indigo-950/40 px-1.5 py-0.2 rounded border border-indigo-800/30 text-[10px]">
            {regime}
          </span>
        </div>

        {/* PRE-TRADE RISK STATUS */}
        <div className="flex items-center space-x-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-slate-500">RISK GATES:</span>
          <span className={`font-bold text-[10px] px-1.5 py-0.2 rounded ${
            riskState === 'NORMAL' ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30' :
            riskState === 'CAUTION' ? 'bg-amber-950/60 text-amber-400 border border-amber-500/30' :
            'bg-rose-950/60 text-rose-400 border border-rose-500/30'
          }`}>
            {riskState} (15 GATES ACTIVE)
          </span>
        </div>

        {/* TRADING UNIVERSE BADGE */}
        <div className="flex items-center space-x-1.5 text-slate-500 pl-2 border-l border-slate-800">
          <Layers className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-[10px] text-slate-400 font-semibold tracking-wider">
            NIFTY 50 CE / PE ONLY
          </span>
        </div>
      </div>
    </div>
  );
};
