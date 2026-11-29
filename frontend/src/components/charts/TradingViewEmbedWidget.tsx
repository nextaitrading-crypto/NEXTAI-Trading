import React, { useEffect, useRef } from 'react';

interface TradingViewEmbedWidgetProps {
  symbol: string;
  timeframe?: string;
  height?: number;
}

export const TradingViewEmbedWidget: React.FC<TradingViewEmbedWidgetProps> = ({
  symbol,
  timeframe = '15',
  height = 540
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Map local symbol to TradingView exchange symbol: Strictly NIFTY 50
  const tvSymbol = 'NSE:NIFTY';

  // Map timeframe to TV interval
  const tvInterval = React.useMemo(() => {
    if (timeframe === '1m') return '1';
    if (timeframe === '5m') return '5';
    if (timeframe === '15m') return '15';
    if (timeframe === '30m') return '30';
    if (timeframe === '1h') return '60';
    if (timeframe === '1d') return 'D';
    return '15';
  }, [timeframe]);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = '';

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/tv.js';
    script.type = 'text/javascript';
    script.async = true;
    script.onload = () => {
      if (typeof (window as any).TradingView !== 'undefined' && containerRef.current) {
        new (window as any).TradingView.widget({
          autosize: true,
          symbol: tvSymbol,
          interval: tvInterval,
          timezone: 'Asia/Kolkata',
          theme: 'dark',
          style: '1',
          locale: 'en',
          toolbar_bg: '#0B0F17',
          enable_publishing: false,
          allow_symbol_change: true,
          hide_side_toolbar: false,
          container_id: containerRef.current.id,
          studies: [
            'MASimple@tv-basicstudies',
            'RSI@tv-basicstudies',
            'MACD@tv-basicstudies'
          ]
        });
      }
    };

    containerRef.current.appendChild(script);

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [tvSymbol, tvInterval]);

  const widgetId = `tradingview_widget_${symbol.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

  return (
    <div className="relative w-full bg-background border border-background-border rounded overflow-hidden" style={{ height: `${height}px` }}>
      <div id={widgetId} ref={containerRef} className="w-full h-full" />
      <div className="absolute bottom-1 right-2 text-[10px] font-mono text-terminal-dim pointer-events-none bg-background/80 px-1 rounded z-20">
        TradingView™ Cloud Real-Time Feed
      </div>
    </div>
  );
};
