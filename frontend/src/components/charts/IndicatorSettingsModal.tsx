import React from 'react';
import { Sliders, X, Check, RotateCcw } from 'lucide-react';
import { IndicatorConfig, defaultIndicatorConfig } from '../../lib/indicators';

interface IndicatorSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: IndicatorConfig;
  onChange: (newConfig: IndicatorConfig) => void;
  onSaveLayout: () => void;
  onResetDefaults: () => void;
}

export const IndicatorSettingsModal: React.FC<IndicatorSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onChange,
  onSaveLayout,
  onResetDefaults
}) => {
  if (!isOpen) return null;

  const toggle = (key: keyof IndicatorConfig) => {
    onChange({ ...config, [key]: !config[key] });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-mono text-xs">
      <div className="bg-background-card border border-background-border rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-background-secondary border-b border-background-border flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-brand" />
            <h2 className="font-bold text-sm text-terminal-text">ADVANCED INDICATOR MODULE & OVERLAYS</h2>
          </div>
          <button onClick={onClose} className="text-terminal-dim hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* 1. Trend Overlays */}
          <div>
            <h3 className="text-xs font-bold text-terminal-muted border-b border-background-border pb-1 mb-2">
              TREND INDICATORS (OVERLAY)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: 'ema9', label: 'EMA 9 (Fast Cyan)', color: '#06B6D4' },
                { key: 'ema20', label: 'EMA 20 (Amber)', color: '#F59E0B' },
                { key: 'ema50', label: 'EMA 50 (Purple)', color: '#A855F7' },
                { key: 'ema100', label: 'EMA 100', color: '#94A3B8' },
                { key: 'ema200', label: 'EMA 200 (Long White)', color: '#FFFFFF' },
                { key: 'supertrend', label: 'Supertrend (10, 3.0)', color: '#10B981' },
                { key: 'sma20', label: 'SMA 20', color: '#64748B' },
                { key: 'sma50', label: 'SMA 50', color: '#64748B' },
                { key: 'ichimoku', label: 'Ichimoku Cloud', color: '#38BDF8' },
                { key: 'parabolicSar', label: 'Parabolic SAR', color: '#F43F5E' },
              ].map(({ key, label, color }) => (
                <label key={key} className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                  <input
                    type="checkbox"
                    checked={!!config[key as keyof IndicatorConfig]}
                    onChange={() => toggle(key as keyof IndicatorConfig)}
                    className="accent-brand w-3.5 h-3.5"
                  />
                  <span className="text-[11px]" style={{ color }}>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 2. Volatility */}
          <div>
            <h3 className="text-xs font-bold text-terminal-muted border-b border-background-border pb-1 mb-2">
              VOLATILITY BANDS
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: 'bollingerBands', label: 'Bollinger Bands (20, 2σ)' },
                { key: 'keltnerChannels', label: 'Keltner Channels (20, 2)' },
                { key: 'donchianChannels', label: 'Donchian Channels (20)' },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                  <input
                    type="checkbox"
                    checked={!!config[key as keyof IndicatorConfig]}
                    onChange={() => toggle(key as keyof IndicatorConfig)}
                    className="accent-brand w-3.5 h-3.5"
                  />
                  <span className="text-[11px] text-terminal-text">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 3. Volume & Profile */}
          <div>
            <h3 className="text-xs font-bold text-terminal-muted border-b border-background-border pb-1 mb-2">
              VOLUME & MARKET PROFILE
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.vwap}
                  onChange={() => toggle('vwap')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-blue-400 font-bold">Institutional VWAP</span>
              </label>

              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.volumeProfile}
                  onChange={() => toggle('volumeProfile')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-amber-400 font-bold">Volume Profile (POC)</span>
              </label>
            </div>
          </div>

          {/* 4. Market Structure & Levels */}
          <div>
            <h3 className="text-xs font-bold text-terminal-muted border-b border-background-border pb-1 mb-2">
              MARKET STRUCTURE & HORIZONTAL LEVELS
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.pivotPoints}
                  onChange={() => toggle('pivotPoints')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-terminal-text">Pivot Points (Classic & Fib)</span>
              </label>

              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.fibonacciRetracement}
                  onChange={() => toggle('fibonacciRetracement')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-terminal-text">Fibonacci Retracements (0-100%)</span>
              </label>

              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.prevDayWeekLevels}
                  onChange={() => toggle('prevDayWeekLevels')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-terminal-text">Prev Day / Week High & Low</span>
              </label>
            </div>
          </div>

          {/* 5. Separate Oscillator Sub-panes */}
          <div>
            <h3 className="text-xs font-bold text-terminal-muted border-b border-background-border pb-1 mb-2">
              OSCILLATOR SUB-PANELS
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.showRsiPane}
                  onChange={() => toggle('showRsiPane')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-purple-400 font-bold">RSI (14) Panel</span>
              </label>

              <label className="flex items-center space-x-2 p-2 bg-background rounded border border-background-border cursor-pointer hover:border-brand/40">
                <input
                  type="checkbox"
                  checked={config.showMacdPane}
                  onChange={() => toggle('showMacdPane')}
                  className="accent-brand w-3.5 h-3.5"
                />
                <span className="text-[11px] text-cyan-400 font-bold">MACD (12, 26, 9) Histogram Panel</span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-background-secondary border-t border-background-border flex items-center justify-between">
          <button
            onClick={onResetDefaults}
            className="flex items-center space-x-1 px-3 py-1.5 rounded bg-background border border-background-border text-terminal-dim hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              onClick={onSaveLayout}
              className="px-3.5 py-1.5 rounded bg-background border border-brand/50 text-brand font-bold hover:bg-brand/10"
            >
              Save as Default Layout
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded bg-brand text-black font-bold hover:bg-brand-hover shadow"
            >
              Apply Indicators
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
