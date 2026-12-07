import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  createChart, IChartApi, ISeriesApi,
  CandlestickSeries, HistogramSeries, LineSeries,
  CrosshairMode, ColorType, LineStyle
} from 'lightweight-charts';
import { Candle, Quote } from '../../types';
import { formatCurrencyInr, formatFiniteNumber, isFiniteNumber } from '../../lib/numberFormat';
import {
  IndicatorConfig, calculateEMA, calculateSMA, calculateSupertrend,
  calculateBollingerBands, calculateVWAP, calculateRSI, calculateMACD,
  calculateVolumeProfile
} from '../../lib/indicators';

interface TradingViewStudioChartProps {
  candles: Candle[];
  symbol: string;
  timeframe?: string;
  config: IndicatorConfig;
  quote?: Quote | null;
  height?: number;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const TradingViewStudioChart: React.FC<TradingViewStudioChartProps> = ({
  candles,
  symbol,
  timeframe = '15m',
  config,
  quote,
  height = 540,
  isLoading = false,
  error = null,
  onRetry
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);

  const chartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);

  const candleSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);

  const [volProfile, setVolProfile] = useState<any>(null);

  // Hover state for interactive OHLCV legend
  const [hoverData, setHoverData] = useState<{
    time?: string;
    open?: number;
    high?: number;
    low?: number;
    close?: number;
    volume?: number;
    change?: number;
    changePct?: number;
  } | null>(null);

  // Formatted candles strictly sorted ascending with unique epoch second timestamps
  const formattedCandles = useMemo(() => {
    if (!candles || candles.length === 0) return [];

    const sorted = [...candles].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    const seen = new Set<number>();
    const result: any[] = [];

    sorted.forEach((c) => {
      const timeInSec = Math.floor(new Date(c.timestamp).getTime() / 1000);
      if (!seen.has(timeInSec)) {
        seen.add(timeInSec);
        result.push({
          time: timeInSec as any,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
          originalTimestamp: c.timestamp
        });
      }
    });

    return result;
  }, [candles]);

  // Main Chart & Overlay Initializer
  useEffect(() => {
    if (!chartContainerRef.current || formattedCandles.length === 0) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const container = chartContainerRef.current;
    const mainHeight = height - (config.showRsiPane ? 110 : 0) - (config.showMacdPane ? 110 : 0);

    const chart = createChart(container, {
      width: container.clientWidth,
      height: Math.max(280, mainHeight),
      layout: {
        background: { type: ColorType.Solid, color: '#0B0F17' },
        textColor: '#94A3B8',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace'
      },
      grid: {
        vertLines: { color: 'rgba(36, 50, 77, 0.4)' },
        horzLines: { color: 'rgba(36, 50, 77, 0.4)' }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#64748B',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1E293B'
        },
        horzLine: {
          color: '#64748B',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1E293B'
        }
      },
      rightPriceScale: {
        borderColor: '#24324D',
        scaleMargins: { top: 0.1, bottom: 0.2 }
      },
      timeScale: {
        borderColor: '#24324D',
        timeVisible: true,
        secondsVisible: false
      }
    });

    chartRef.current = chart;

    // 1. Candlestick Series (Lightweight Charts v5 API)
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10B981',
      downColor: '#EF4444',
      borderUpColor: '#10B981',
      borderDownColor: '#EF4444',
      wickUpColor: '#10B981',
      wickDownColor: '#EF4444'
    });
    candleSeries.setData(formattedCandles);
    candleSeriesRef.current = candleSeries;

    // 2. Volume Series
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '', // overlay in volume margins
    });
    chart.priceScale('').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });
    volumeSeries.setData(
      formattedCandles.map((c) => ({
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'
      }))
    );
    volumeSeriesRef.current = volumeSeries;

    // 3. Technical Indicator Overlays
    if (config.ema9) {
      const s = chart.addSeries(LineSeries, { color: '#06B6D4', lineWidth: 1, title: 'EMA 9' });
      s.setData(calculateEMA(candles, 9));
    }
    if (config.ema20) {
      const s = chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1, title: 'EMA 20' });
      s.setData(calculateEMA(candles, 20));
    }
    if (config.ema50) {
      const s = chart.addSeries(LineSeries, { color: '#A855F7', lineWidth: 1, title: 'EMA 50' });
      s.setData(calculateEMA(candles, 50));
    }
    if (config.ema100) {
      const s = chart.addSeries(LineSeries, { color: '#94A3B8', lineWidth: 1, title: 'EMA 100' });
      s.setData(calculateEMA(candles, 100));
    }
    if (config.ema200) {
      const s = chart.addSeries(LineSeries, { color: '#FFFFFF', lineWidth: 2, title: 'EMA 200' });
      s.setData(calculateEMA(candles, 200));
    }
    if (config.sma20) {
      const s = chart.addSeries(LineSeries, { color: '#64748B', lineWidth: 1, title: 'SMA 20' });
      s.setData(calculateSMA(candles, 20));
    }
    if (config.sma50) {
      const s = chart.addSeries(LineSeries, { color: '#64748B', lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'SMA 50' });
      s.setData(calculateSMA(candles, 50));
    }
    if (config.vwap) {
      const s = chart.addSeries(LineSeries, { color: '#3B82F6', lineWidth: 1, title: 'VWAP', lineStyle: LineStyle.Dotted });
      s.setData(calculateVWAP(candles));
    }
    if (config.bollingerBands) {
      const bb = calculateBollingerBands(candles, 20, 2.0);
      const upper = chart.addSeries(LineSeries, { color: '#8B5CF6', lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'BB Upper' });
      const lower = chart.addSeries(LineSeries, { color: '#8B5CF6', lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'BB Lower' });
      upper.setData(bb.upper);
      lower.setData(bb.lower);
    }
    if (config.supertrend) {
      const st = calculateSupertrend(candles, 10, 3.0);
      const s = chart.addSeries(LineSeries, { color: '#10B981', lineWidth: 2, title: 'Supertrend' });
      s.setData(st);
    }
    if (config.volumeProfile) {
      const vp = calculateVolumeProfile(candles, 15);
      setVolProfile(vp);
    }

    // 4. Crosshair Move Handler for Real-Time Legend
    chart.subscribeCrosshairMove((param) => {
      if (!param || !param.time || !param.seriesData) {
        setHoverData(null);
        return;
      }
      const candleData = param.seriesData.get(candleSeries) as any;
      if (candleData) {
        const change = candleData.close - candleData.open;
        const changePct = (change / candleData.open) * 100;
        setHoverData({
          time: new Date(Number(param.time) * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          open: candleData.open,
          high: candleData.high,
          low: candleData.low,
          close: candleData.close,
          volume: candleData.volume || 0,
          change: Math.round(change * 100) / 100,
          changePct: Math.round(changePct * 100) / 100
        });
      } else {
        setHoverData(null);
      }
    });

    chart.timeScale().fitContent();

    // Responsive Resize Observer
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [formattedCandles, config, height]);

  // Live Tick Synchronizer (Update last forming candle in-place without rebuilding chart)
  useEffect(() => {
    if (!quote || !candleSeriesRef.current || formattedCandles.length === 0) return;
    if (quote.symbol !== symbol) return;

    const lastCandle = formattedCandles[formattedCandles.length - 1];
    if (!lastCandle) return;

    const ltp = quote.current_price;
    const updatedHigh = Math.max(lastCandle.high, ltp);
    const updatedLow = Math.min(lastCandle.low, ltp);

    const updatedBar = {
      time: lastCandle.time,
      open: lastCandle.open,
      high: updatedHigh,
      low: updatedLow,
      close: ltp,
      volume: quote.volume || lastCandle.volume
    };

    try {
      candleSeriesRef.current.update(updatedBar);
      if (volumeSeriesRef.current) {
        volumeSeriesRef.current.update({
          time: lastCandle.time,
          value: updatedBar.volume,
          color: updatedBar.close >= updatedBar.open ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'
        });
      }
    } catch (_) {}
  }, [quote, symbol]);

  // Sub-pane 1: RSI Oscillator
  useEffect(() => {
    if (!rsiContainerRef.current || !config.showRsiPane || formattedCandles.length === 0) return;

    if (rsiChartRef.current) {
      rsiChartRef.current.remove();
      rsiChartRef.current = null;
    }

    const container = rsiContainerRef.current;
    const rsiChart = createChart(container, {
      width: container.clientWidth,
      height: 110,
      layout: {
        background: { type: ColorType.Solid, color: '#0B0F17' },
        textColor: '#94A3B8',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, monospace'
      },
      grid: {
        vertLines: { color: 'rgba(36, 50, 77, 0.2)' },
        horzLines: { color: 'rgba(36, 50, 77, 0.2)' }
      },
      rightPriceScale: {
        borderColor: '#24324D',
        scaleMargins: { top: 0.1, bottom: 0.1 }
      },
      timeScale: {
        borderColor: '#24324D',
        timeVisible: false,
        visible: false
      }
    });

    rsiChartRef.current = rsiChart;

    const rsiSeries = rsiChart.addSeries(LineSeries, {
      color: '#A855F7',
      lineWidth: 1,
      title: 'RSI (14)'
    });
    rsiSeries.setData(calculateRSI(candles, 14));

    const obLine = rsiChart.addSeries(LineSeries, { color: 'rgba(239, 68, 68, 0.5)', lineWidth: 1, lineStyle: LineStyle.Dashed });
    const osLine = rsiChart.addSeries(LineSeries, { color: 'rgba(16, 185, 129, 0.5)', lineWidth: 1, lineStyle: LineStyle.Dashed });
    obLine.setData(formattedCandles.map(c => ({ time: c.time, value: 70 })));
    osLine.setData(formattedCandles.map(c => ({ time: c.time, value: 30 })));

    rsiChart.timeScale().fitContent();

    return () => {
      if (rsiChartRef.current) {
        rsiChartRef.current.remove();
        rsiChartRef.current = null;
      }
    };
  }, [formattedCandles, config.showRsiPane]);

  // Sub-pane 2: MACD Oscillator
  useEffect(() => {
    if (!macdContainerRef.current || !config.showMacdPane || formattedCandles.length === 0) return;

    if (macdChartRef.current) {
      macdChartRef.current.remove();
      macdChartRef.current = null;
    }

    const container = macdContainerRef.current;
    const macdChart = createChart(container, {
      width: container.clientWidth,
      height: 110,
      layout: {
        background: { type: ColorType.Solid, color: '#0B0F17' },
        textColor: '#94A3B8',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, monospace'
      },
      grid: {
        vertLines: { color: 'rgba(36, 50, 77, 0.2)' },
        horzLines: { color: 'rgba(36, 50, 77, 0.2)' }
      },
      rightPriceScale: {
        borderColor: '#24324D',
        scaleMargins: { top: 0.15, bottom: 0.15 }
      },
      timeScale: {
        borderColor: '#24324D',
        timeVisible: true,
        secondsVisible: false
      }
    });

    macdChartRef.current = macdChart;
    const macdData = calculateMACD(candles, 12, 26, 9);

    const histSeries = macdChart.addSeries(HistogramSeries, { title: 'Histogram' });
    histSeries.setData(macdData.hist);

    const macdLineSeries = macdChart.addSeries(LineSeries, { color: '#38BDF8', lineWidth: 1, title: 'MACD' });
    macdLineSeries.setData(macdData.macd);

    const sigLineSeries = macdChart.addSeries(LineSeries, { color: '#F97316', lineWidth: 1, title: 'Signal' });
    sigLineSeries.setData(macdData.signal);

    macdChart.timeScale().fitContent();

    return () => {
      if (macdChartRef.current) {
        macdChartRef.current.remove();
        macdChartRef.current = null;
      }
    };
  }, [formattedCandles, config.showMacdPane]);

  // Current display metrics (from hover or latest candle)
  const lastBar = formattedCandles[formattedCandles.length - 1];
  const lastCloseVal = lastBar
    ? (isFiniteNumber(quote?.current_price) ? quote.current_price : lastBar.close)
    : NaN;
  const activeMetrics = hoverData || (lastBar ? {
    time: new Date(Number(lastBar.time) * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    open: lastBar.open,
    high: lastBar.high,
    low: lastBar.low,
    close: lastCloseVal,
    volume: lastBar.volume,
    change: isFiniteNumber(lastCloseVal) && isFiniteNumber(lastBar.open)
      ? Math.round((lastCloseVal - lastBar.open) * 100) / 100
      : null,
    changePct: isFiniteNumber(lastCloseVal) && isFiniteNumber(lastBar.open) && lastBar.open !== 0
      ? Math.round((((lastCloseVal - lastBar.open) / lastBar.open) * 100) * 100) / 100
      : null,
  } : null);

  return (
    <div className="relative w-full bg-background border border-background-border rounded overflow-hidden select-none font-mono">
      {/* 1. Real-Time OHLCV Status Bar & Legend Header */}
      <div className="px-3 py-1.5 bg-background-secondary/90 border-b border-background-border flex flex-wrap items-center justify-between text-xs gap-2">
        <div className="flex flex-wrap items-center space-x-3">
          <span className="font-bold text-terminal-text">{symbol}</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded bg-background border border-background-border text-brand font-bold">
            {timeframe}
          </span>

          {activeMetrics ? (
            <div className="flex flex-wrap items-center space-x-2 text-[11px]">
              <span className="text-terminal-dim">O:</span>
              <span className="text-terminal-text">{formatCurrencyInr(activeMetrics.open, 2)}</span>
              <span className="text-terminal-dim">H:</span>
              <span className="text-bullish font-medium">{formatCurrencyInr(activeMetrics.high, 2)}</span>
              <span className="text-terminal-dim">L:</span>
              <span className="text-bearish font-medium">{formatCurrencyInr(activeMetrics.low, 2)}</span>
              <span className="text-terminal-dim">C:</span>
              <span className="font-bold text-white">{formatCurrencyInr(activeMetrics.close, 2)}</span>
              <span className={`font-bold ${
                (activeMetrics.change ?? 0) >= 0 ? 'text-bullish' : 'text-bearish'
              }`}>
                {(activeMetrics.change ?? 0) >= 0 ? '+' : ''}{formatFiniteNumber(activeMetrics.change, 2)} ({(activeMetrics.changePct ?? 0) >= 0 ? '+' : ''}{formatFiniteNumber(activeMetrics.changePct, 2)}%)
              </span>
              <span className="text-terminal-dim pl-1">Vol:</span>
              <span className="text-terminal-muted">{isFiniteNumber(activeMetrics.volume) ? activeMetrics.volume.toLocaleString() : 'N/A'}</span>
            </div>
          ) : (
            <span className="text-terminal-dim text-[11px]">Awaiting historical bars...</span>
          )}
        </div>

        {/* Legend Indicator Tags */}
        <div className="hidden md:flex items-center space-x-2 text-[10px]">
          {config.ema9 && <span className="text-[#06B6D4] font-medium">● EMA9</span>}
          {config.ema20 && <span className="text-[#F59E0B] font-medium">● EMA20</span>}
          {config.supertrend && <span className="text-[#10B981] font-medium">● Supertrend</span>}
          {config.vwap && <span className="text-[#3B82F6] font-medium">● VWAP</span>}
          {config.bollingerBands && <span className="text-[#8B5CF6] font-medium">● BB</span>}
          {config.showRsiPane && <span className="text-purple-400 font-medium">● RSI(14)</span>}
          {config.showMacdPane && <span className="text-cyan-400 font-medium">● MACD</span>}
        </div>
      </div>

      {/* 2. Loading / Empty / Error State Overlays */}
      {isLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/80 backdrop-blur-xs text-terminal-dim">
          <div className="w-8 h-8 rounded-full border-2 border-brand border-t-transparent animate-spin mb-2" />
          <span className="text-xs">Loading institutional chart for {symbol} ({timeframe})...</span>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/90 text-bearish space-y-2 p-4 text-center">
          <span className="text-sm font-bold">Chart Feed Unavailable</span>
          <span className="text-xs text-terminal-muted max-w-md">{error}</span>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 px-3 py-1 rounded bg-brand/20 border border-brand/50 text-brand text-xs font-bold hover:bg-brand/30"
            >
              Retry Loading Candles
            </button>
          )}
        </div>
      )}

      {!isLoading && !error && formattedCandles.length === 0 && (
        <div className="h-96 flex flex-col items-center justify-center text-terminal-dim space-y-2">
          <span className="text-sm font-bold text-terminal-text">No Historical Data Available</span>
          <span className="text-xs text-terminal-muted">
            Zero candle bars returned for {symbol} on {timeframe} interval.
          </span>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 px-3 py-1 rounded bg-background-card border border-background-border text-terminal-text text-xs hover:border-brand"
            >
              Fetch Again
            </button>
          )}
        </div>
      )}

      {/* 3. Main Candlestick Chart Canvas */}
      <div ref={chartContainerRef} className="w-full relative" />

      {/* 4. Volume Profile Overlay */}
      {config.volumeProfile && volProfile && formattedCandles.length > 0 && (
        <div className="absolute right-16 top-10 bottom-32 w-28 pointer-events-none flex flex-col justify-between opacity-80 z-10">
          {volProfile.bins.map((bin: any, idx: number) => (
            <div key={idx} className="flex items-center justify-end h-full">
              <div
                className={`h-2 rounded-l transition-all ${
                  bin.isPoc ? 'bg-amber-400 font-bold' : 'bg-cyan-500/30'
                }`}
                style={{ width: `${Math.min(100, (bin.volume / (volProfile.bins[0]?.volume || 1)) * 90)}%` }}
              />
            </div>
          ))}
          <div className="absolute top-1 right-0 text-[9px] font-mono text-amber-400 font-bold bg-background/80 px-1 rounded">
            POC: ₹{volProfile.poc}
          </div>
        </div>
      )}

      {/* 5. Sub-pane: RSI */}
      {config.showRsiPane && formattedCandles.length > 0 && (
        <div className="border-t border-background-border relative">
          <div className="absolute left-2 top-1 text-[10px] font-mono text-purple-400 font-bold z-10">
            RSI (14) [Overbought: 70 / Oversold: 30]
          </div>
          <div ref={rsiContainerRef} className="w-full" />
        </div>
      )}

      {/* 6. Sub-pane: MACD */}
      {config.showMacdPane && formattedCandles.length > 0 && (
        <div className="border-t border-background-border relative">
          <div className="absolute left-2 top-1 text-[10px] font-mono text-cyan-400 font-bold z-10">
            MACD (12, 26, 9) [MACD: Cyan | Signal: Orange]
          </div>
          <div ref={macdContainerRef} className="w-full" />
        </div>
      )}
    </div>
  );
};
