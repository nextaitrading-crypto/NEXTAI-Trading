import React, { useEffect, useState } from 'react';
import { Candle, Quote } from '../../types';
import { IndicatorConfig, defaultIndicatorConfig } from '../../lib/indicators';
import { TradingViewStudioChart } from './TradingViewStudioChart';
import { Sliders } from 'lucide-react';

interface FinancialChartProps {
  candles: Candle[];
  symbol?: string;
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  quote?: Quote | null;
  height?: number;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const FinancialChart: React.FC<FinancialChartProps> = ({
  candles,
  symbol = 'NIFTY 50',
  timeframe,
  onTimeframeChange,
  quote,
  height,
  isLoading = false,
  error = null,
  onRetry,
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

  const [responsiveHeight, setResponsiveHeight] = useState<number>(() => {
    if (height) return height;
    if (typeof window !== 'undefined' && window.innerWidth < 640) return 320;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return 380;
    return 440;
  });

  useEffect(() => {
    if (height) {
      setResponsiveHeight(height);
      return;
    }
    const updateHeight = () => {
      if (window.innerWidth < 640) setResponsiveHeight(320);
      else if (window.innerWidth < 1024) setResponsiveHeight(380);
      else setResponsiveHeight(440);
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [height]);

  const timeframes = ['1m', '5m', '15m', '30m', '1h', '1d'];

  const toggle = (key: keyof IndicatorConfig) => {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const indicatorButtons: {
    key: keyof IndicatorConfig;
    label: string;
    activeClass: string;
    dotClass: string;
  }[] = [
    { key: 'ema9', label: 'EMA 9', activeClass: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300', dotClass: 'bg-cyan-400' },
    { key: 'ema20', label: 'EMA 20', activeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300', dotClass: 'bg-amber-400' },
    { key: 'ema50', label: 'EMA 50', activeClass: 'bg-blue-500/15 border-blue-500/40 text-blue-300', dotClass: 'bg-blue-400' },
    { key: 'ema200', label: 'EMA 200', activeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-300', dotClass: 'bg-rose-400' },
    { key: 'sma20', label: 'SMA 20', activeClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300', dotClass: 'bg-emerald-400' },
    { key: 'sma50', label: 'SMA 50', activeClass: 'bg-teal-500/15 border-teal-500/40 text-teal-300', dotClass: 'bg-teal-400' },
    { key: 'vwap', label: 'VWAP', activeClass: 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300', dotClass: 'bg-indigo-400' },
    { key: 'showRsiPane', label: 'RSI (14)', activeClass: 'bg-purple-500/20 border-purple-400/50 text-purple-300', dotClass: 'bg-purple-400' },
    { key: 'showMacdPane', label: 'MACD', activeClass: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300', dotClass: 'bg-cyan-400' },
    { key: 'bollingerBands', label: 'BB (20,2)', activeClass: 'bg-yellow-500/15 border-yellow-500/40 text-yellow-300', dotClass: 'bg-yellow-400' },
  ];

  const activeCount = indicatorButtons.filter((b) => Boolean(config[b.key])).length;

  return (
    <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl overflow-hidden flex flex-col text-xs shadow-lg">
      {/* Chart Controls Bar */}
      <div className="px-3 py-2 bg-slate-950/90 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Timeframe Segmented Switcher */}
        <div className="flex items-center space-x-2">
          <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider hidden sm:inline">
            Interval
          </span>
          <div className="flex items-center space-x-0.5 bg-slate-900 rounded-lg p-0.5 border border-slate-800 font-mono">
            {timeframes.map((tf) => (
              <button
                key={tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  timeframe === tf
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Technical Indicator Toggles */}
        <div className="flex items-center space-x-1.5 overflow-x-auto scrollbar-none max-w-full py-0.5 font-mono text-[10px]">
          <span className="hidden md:inline-flex items-center gap-1 text-slate-400 font-sans text-[11px] mr-1 shrink-0">
            <Sliders className="w-3 h-3 text-cyan-400" />
            <span>Overlays ({activeCount})</span>
          </span>

          {indicatorButtons.map((btn) => {
            const isOn = Boolean(config[btn.key]);
            return (
              <button
                key={String(btn.key)}
                onClick={() => toggle(btn.key)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border whitespace-nowrap transition-colors shrink-0 ${
                  isOn
                    ? `${btn.activeClass} font-bold`
                    : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isOn ? btn.dotClass : 'bg-slate-600'}`} />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Studio Chart Canvas */}
      <TradingViewStudioChart
        candles={candles}
        symbol={symbol}
        timeframe={timeframe}
        config={config}
        quote={quote}
        height={responsiveHeight}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
      />

      {/* Chart Legend & Data Provenance Strip */}
      <div className="px-3 py-1.5 bg-slate-950/90 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>Candles + Volume Histogram</span>
          <span className="text-slate-500">· Hover crosshair for OHLCV tooltip</span>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-bold">
          HISTORICAL / ILLUSTRATIVE_SAMPLE_DATA
        </span>
      </div>
    </div>
  );
};
