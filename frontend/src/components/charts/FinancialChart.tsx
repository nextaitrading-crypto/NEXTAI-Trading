import React, { useState } from 'react';
import { Candle, Quote } from '../../types';
import { IndicatorConfig, defaultIndicatorConfig } from '../../lib/indicators';
import { TradingViewStudioChart } from './TradingViewStudioChart';
import { Sliders, Maximize2, BarChart2 } from 'lucide-react';

interface FinancialChartProps {
  candles: Candle[];
  symbol?: string;
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  quote?: Quote | null;
  height?: number;
}

export const FinancialChart: React.FC<FinancialChartProps> = ({
  candles,
  symbol = 'NIFTY 50',
  timeframe,
  onTimeframeChange,
  quote,
  height = 460
}) => {
  const [config, setConfig] = useState<IndicatorConfig>({
    ...defaultIndicatorConfig,
    ema9: true,
    ema20: true,
    ema50: false,
    ema200: false,
    sma20: false,
    sma50: false,
    vwap: true,
    showRsiPane: true,
    showMacdPane: false,
  });

  const timeframes = ['1m', '5m', '15m', '30m', '1h', '1d'];

  const toggle = (key: keyof IndicatorConfig) => {
    setConfig(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col font-mono text-xs shadow-md">
      {/* Quick Chart Controls Bar */}
      <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Timeframe Switcher */}
        <div className="flex items-center space-x-1">
          <span className="text-[10px] text-slate-500 font-bold uppercase mr-1 hidden sm:inline">TF:</span>
          <div className="flex items-center space-x-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800">
            {timeframes.map((tf) => (
              <button
                key={tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  timeframe === tf
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Technical Indicator Toggles */}
        <div className="flex items-center space-x-1 overflow-x-auto scrollbar-none text-[10px]">
          <span className="text-[10px] text-slate-500 font-bold uppercase mr-1 hidden md:inline">INDICATORS:</span>

          {/* EMA 9 */}
          <button
            onClick={() => toggle('ema9')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.ema9
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-400 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            EMA 9
          </button>

          {/* EMA 20 */}
          <button
            onClick={() => toggle('ema20')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.ema20
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            EMA 20
          </button>

          {/* EMA 50 */}
          <button
            onClick={() => toggle('ema50')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.ema50
                ? 'bg-blue-500/15 border-blue-500/40 text-blue-400 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            EMA 50
          </button>

          {/* EMA 200 */}
          <button
            onClick={() => toggle('ema200')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.ema200
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            EMA 200
          </button>

          {/* SMA 20 */}
          <button
            onClick={() => toggle('sma20')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.sma20
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            SMA 20
          </button>

          {/* SMA 50 */}
          <button
            onClick={() => toggle('sma50')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.sma50
                ? 'bg-teal-500/15 border-teal-500/40 text-teal-400 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            SMA 50
          </button>

          {/* VWAP */}
          <button
            onClick={() => toggle('vwap')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.vwap
                ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            VWAP
          </button>

          {/* RSI Pane Toggle */}
          <button
            onClick={() => toggle('showRsiPane')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.showRsiPane
                ? 'bg-purple-500/20 border-purple-400 text-purple-300 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            RSI (14)
          </button>

          {/* MACD Pane Toggle */}
          <button
            onClick={() => toggle('showMacdPane')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.showMacdPane
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            MACD
          </button>

          {/* Bollinger Bands */}
          <button
            onClick={() => toggle('bollingerBands')}
            className={`px-2 py-0.5 rounded border transition-colors ${
              config.bollingerBands
                ? 'bg-yellow-500/15 border-yellow-500/40 text-yellow-300 font-bold'
                : 'border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            BB (20,2)
          </button>
        </div>
      </div>

      {/* Main Studio Chart Canvas */}
      <TradingViewStudioChart
        candles={candles}
        symbol={symbol}
        timeframe={timeframe}
        config={config}
        quote={quote}
        height={height}
      />
    </div>
  );
};
