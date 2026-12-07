import React, { useState } from 'react';
import {
  CandlestickChart, Sliders, Maximize2, Minimize2, Bookmark,
  Layers, Check, Sparkles, TrendingUp, ShieldCheck, Zap, BarChart3
} from 'lucide-react';
import { Candle, TechnicalSummary, Quote, AIDecision } from '../../types';
import { IndicatorConfig, defaultIndicatorConfig } from '../../lib/indicators';
import { TradingViewStudioChart } from '../../components/charts/TradingViewStudioChart';
import { TradingViewEmbedWidget } from '../../components/charts/TradingViewEmbedWidget';
import { IndicatorSettingsModal } from '../../components/charts/IndicatorSettingsModal';
import { AIChartAnalysisPanel } from '../../components/charts/AIChartAnalysisPanel';

interface ChartsPageProps {
  candles: Candle[];
  symbol?: string;
  timeframe: string;
  technical: TechnicalSummary | null;
  quote: Quote | null;
  decision?: AIDecision | null;
  onTimeframeChange: (tf: string) => void;
  onSelectSymbol?: (sym: string) => void;
  onQuickTrade?: (symbol: string, side: 'BUY' | 'SELL') => void;
}

export const ChartsPage: React.FC<ChartsPageProps> = ({
  candles,
  timeframe,
  technical,
  quote,
  decision = null,
  onTimeframeChange,
}) => {
  // Charting Mode: Studio (Lightweight Charts) vs TradingView Cloud Widget
  const [chartMode, setChartMode] = useState<'studio' | 'tradingview_cloud'>('studio');

  // Indicators Configuration
  const [indicatorConfig, setIndicatorConfig] = useState<IndicatorConfig>(() => {
    const saved = localStorage.getItem('nextrade_chart_indicator_config');
    return saved ? JSON.parse(saved) : defaultIndicatorConfig;
  });

  const [isIndicatorModalOpen, setIsIndicatorModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [layoutSavedNotice, setLayoutSavedNotice] = useState(false);

  const timeframes = ['1m', '5m', '15m', '30m', '1h', '1d'];

  // Save current layout to localStorage
  const handleSaveLayout = () => {
    localStorage.setItem('nextrade_chart_indicator_config', JSON.stringify(indicatorConfig));
    setLayoutSavedNotice(true);
    setTimeout(() => setLayoutSavedNotice(false), 2000);
  };

  const handleResetDefaults = () => {
    setIndicatorConfig(defaultIndicatorConfig);
    localStorage.removeItem('nextrade_chart_indicator_config');
  };

  return (
    <div className={`p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto ${isFullscreen ? 'fixed inset-0 z-50 bg-slate-950 max-w-none p-6' : ''}`}>
      {/* 1. TOP TOOLBAR: NIFTY 50 FOCUS, MODE TOGGLE, TIMEFRAMES & ACTIONS */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        {/* Left: Mode Toggle & NIFTY 50 Badge */}
        <div className="flex flex-wrap items-center space-x-3">
          {/* NIFTY 50 Exclusive Badge */}
          <div className="flex items-center space-x-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-bold text-white tracking-wide">NIFTY 50</span>
            <span className="text-[10px] text-slate-500">NSE_INDEX</span>
          </div>

          <div className="h-5 w-px bg-slate-800 hidden sm:block" />

          {/* Dual-Engine Mode Switcher */}
          <div className="flex items-center bg-slate-950 rounded-lg p-0.5 border border-slate-800">
            <button
              onClick={() => setChartMode('studio')}
              className={`px-3 py-1 rounded font-bold transition-all ${
                chartMode === 'studio'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Official TradingView Lightweight Charts with custom indicators & sub-panes"
            >
              NEXTRADE STUDIO
            </button>
            <button
              onClick={() => setChartMode('tradingview_cloud')}
              className={`px-3 py-1 rounded font-bold transition-all ${
                chartMode === 'tradingview_cloud'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Official TradingView Cloud Chart with native drawing tools & study catalog"
            >
              TRADINGVIEW™ CLOUD
            </button>
          </div>
        </div>

        {/* Right: Timeframes & Indicator Modal Trigger */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {/* Timeframe Selector */}
          <div className="flex flex-wrap items-center bg-slate-950 rounded-lg p-0.5 border border-slate-800">
            {timeframes.map((tf) => (
              <button
                key={tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  timeframe === tf
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Indicators Modal Trigger */}
          {chartMode === 'studio' && (
            <button
              onClick={() => setIsIndicatorModalOpen(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-200 rounded-lg border border-slate-700 transition"
              title="Configure Technical Indicators"
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>Indicators</span>
            </button>
          )}

          {/* Save Layout */}
          <button
            onClick={handleSaveLayout}
            className="flex items-center space-x-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg border border-slate-700 transition"
            title="Save Indicator Setup"
          >
            {layoutSavedNotice ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400 text-[11px]">Saved!</span>
              </>
            ) : (
              <>
                <Bookmark className="w-3.5 h-3.5" />
                <span className="text-[11px]">Save</span>
              </>
            )}
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg border border-slate-800 transition"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Chart'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 2. MAIN CHART AREA */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Chart Canvas (3 cols) */}
        <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
          {chartMode === 'studio' ? (
            <TradingViewStudioChart
              candles={candles}
              symbol="NIFTY 50"
              timeframe={timeframe}
              config={indicatorConfig}
              quote={quote}
              height={isFullscreen ? 750 : 560}
            />
          ) : (
            <TradingViewEmbedWidget
              symbol="NSE:NIFTY"
              timeframe={timeframe}
              height={isFullscreen ? 750 : 560}
            />
          )}
        </div>

        {/* Right: Technical Summary & AI Analysis (1 col) */}
        <div className="space-y-4">
          <AIChartAnalysisPanel
            symbol="NIFTY 50"
            timeframe={timeframe}
            technical={technical}
            decision={decision}
          />
        </div>
      </div>

      {/* Indicator Configuration Modal */}
      <IndicatorSettingsModal
        isOpen={isIndicatorModalOpen}
        onClose={() => setIsIndicatorModalOpen(false)}
        config={indicatorConfig}
        onChange={setIndicatorConfig}
        onSaveLayout={handleSaveLayout}
        onResetDefaults={handleResetDefaults}
      />
    </div>
  );
};
