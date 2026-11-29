import React, { useState } from 'react';
import { FlaskConical, Play, CheckCircle2, Sliders, ShieldAlert, Layers } from 'lucide-react';

interface StrategyLabPageProps {
  onRunBacktestFromStrategy: (strategyName: string) => void;
}

export const StrategyLabPage: React.FC<StrategyLabPageProps> = ({ onRunBacktestFromStrategy }) => {
  const [strategies, setStrategies] = useState([
    {
      id: 'IRON_CONDOR',
      name: 'NIFTY Iron Condor (Delta-Neutral Theta Harvest)',
      universe: 'NIFTY 50 CE / PE',
      timeframe: 'Weekly',
      enabled: true,
      description: 'Sells OTM Call & Put spreads around high open-interest boundaries to capture theta decay in sideways/consolidating market regimes.',
      params: { otm_delta_short: 0.15, wing_width_points: 200, target_profit_pct: 50, stop_loss_pct: 150 }
    },
    {
      id: 'BULL_PUT_SPREAD',
      name: 'NIFTY Bull Put Credit Spread (Support Defence)',
      universe: 'NIFTY 50 PE',
      timeframe: 'Weekly',
      enabled: true,
      description: 'Sells OTM Put at key technical support and buys lower Put for protection. Yields positive theta with limited maximum loss.',
      params: { short_strike_offset: -150, long_strike_offset: -350, min_credit: 28.0 }
    },
    {
      id: 'BEAR_CALL_SPREAD',
      name: 'NIFTY Bear Call Credit Spread (Resistance Fade)',
      universe: 'NIFTY 50 CE',
      timeframe: 'Weekly',
      enabled: true,
      description: 'Sells OTM Call at key overhead resistance and buys higher Call wing. Captures rapid call decay upon momentum stalling.',
      params: { short_strike_offset: 150, long_strike_offset: 350, min_credit: 26.0 }
    },
    {
      id: 'LONG_STRADDLE',
      name: 'NIFTY Long Straddle (Volatility Expansion Breakout)',
      universe: 'NIFTY 50 CE / PE',
      timeframe: 'Intraday / Event',
      enabled: false,
      description: 'Simultaneously buys ATM Call and ATM Put prior to high-impact macro announcements or RBI policy events expecting sharp gamma explosion.',
      params: { target_iv_entry: 12.5, profit_target_pct: 60, time_stop_hours: 6 }
    },
    {
      id: 'CALENDAR_SPREAD',
      name: 'NIFTY Calendar Spread (Differential Theta Decay)',
      universe: 'NIFTY 50 CE / PE',
      timeframe: 'Near / Next Expiry',
      enabled: true,
      description: 'Sells front-week near-expiry options while holding next-month options to exploit accelerated front-month time decay.',
      params: { strike_moneyness: 'ATM', dte_front: 3, dte_back: 24 }
    },
    {
      id: 'RATIO_PUT_BACKSPREAD',
      name: 'NIFTY Ratio Put Backspread (Tail-Risk Crash Hedge)',
      universe: 'NIFTY 50 PE',
      timeframe: 'Monthly',
      enabled: false,
      description: 'Sells 1 higher-strike Put to finance 2 lower-strike Puts. Provides unlimited downside tail-risk coverage with zero debit on upside.',
      params: { ratio: '1:2', short_delta: 0.35, long_delta: 0.18 }
    },
  ]);

  const toggleStrategy = (id: string) => {
    setStrategies(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
  };

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto font-mono select-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center space-x-2">
            <FlaskConical className="w-5 h-5 text-cyan-400" />
            <span>NIFTY 50 OPTIONS STRATEGY LAB</span>
          </h1>
          <p className="text-xs text-slate-400">
            Research, configure, stress-test, and deploy institutional NIFTY 50 multi-leg option playbooks
          </p>
        </div>

        <div className="text-xs text-slate-300 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
          Active Options Playbooks: <span className="text-cyan-400 font-bold">{strategies.filter(s => s.enabled).length}/{strategies.length}</span>
        </div>
      </div>

      {/* Strategies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {strategies.map((strat) => (
          <div
            key={strat.id}
            className={`bg-slate-900 border rounded-xl p-4 space-y-3 transition-colors ${
              strat.enabled ? 'border-slate-800 shadow-md' : 'border-slate-800/40 opacity-75'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center space-x-2">
                <span className="font-bold text-sm text-white">{strat.name}</span>
              </div>
              <button
                onClick={() => toggleStrategy(strat.id)}
                className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  strat.enabled
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-950 text-slate-500 border border-slate-800'
                }`}
              >
                {strat.enabled ? 'ENABLED' : 'PAUSED'}
              </button>
            </div>

            <p className="text-xs text-slate-300 font-sans leading-relaxed">
              {strat.description}
            </p>

            {/* Scope Badge */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/40 font-semibold">
                {strat.universe}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                Cycle: {strat.timeframe}
              </span>
            </div>

            {/* Parameters */}
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div className="text-white font-bold mb-1 flex items-center justify-between">
                <span>TUNABLE PARAMETERS:</span>
                <span className="text-[10px] text-cyan-400 font-semibold">Pre-Trade Validated</span>
              </div>
              {Object.entries(strat.params).map(([key, val]) => (
                <div key={key} className="flex justify-between">
                  <span className="capitalize">{key.replace(/_/g, ' ')}:</span>
                  <span className="text-white font-bold">{val.toString()}</span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex justify-end pt-1">
              <button
                onClick={() => onRunBacktestFromStrategy(strat.id)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-cyan-500/60 text-xs text-white transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-cyan-400" />
                <span>Simulate in Historical Backtest</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
