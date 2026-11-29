import React from 'react';
import { MarketBreadth, IndexData } from '../../types';
import { TrendingUp, TrendingDown, Activity, BarChart2 } from 'lucide-react';

interface MarketOverviewPageProps {
  breadth: MarketBreadth | null;
  indices: IndexData[];
  onSelectSymbol: (sym: string) => void;
}

export const MarketOverviewPage: React.FC<MarketOverviewPageProps> = ({
  breadth,
  indices,
  onSelectSymbol
}) => {
  const sectors = [
    { name: 'Nifty Bank', change: 0.95, adv: 8, dec: 4, leader: 'HDFCBANK' },
    { name: 'Nifty IT', change: -0.84, adv: 3, dec: 7, leader: 'TCS' },
    { name: 'Nifty Auto', change: 1.82, adv: 11, dec: 2, leader: 'TATAMOTORS' },
    { name: 'Nifty Energy / Oil', change: 1.25, adv: 7, dec: 3, leader: 'RELIANCE' },
    { name: 'Nifty Pharma', change: 0.42, adv: 6, dec: 4, leader: 'SUNPHARMA' },
    { name: 'Nifty FMCG', change: 0.15, adv: 5, dec: 5, leader: 'ITC' },
    { name: 'Nifty Metal', change: -0.45, adv: 4, dec: 6, leader: 'TATASTEEL' },
    { name: 'Nifty Telecom', change: 1.60, adv: 3, dec: 1, leader: 'BHARTIARTL' },
  ];

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text">INDIAN MARKET BREADTH & STRUCTURE</h1>
          <p className="text-xs text-terminal-dim font-mono">National Stock Exchange (NSE) & Bombay Stock Exchange (BSE)</p>
        </div>
        <span className="bg-amber-500/10 text-amber-400 font-mono text-xs px-2 py-1 rounded border border-amber-500/20">
          DEMO DATA FEEDS
        </span>
      </div>

      {/* Breadth Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">MARKET TREND</div>
          <div className="text-xl font-mono font-bold text-bullish mt-1">
            {breadth?.market_trend || 'BULLISH'}
          </div>
          <div className="text-xs text-terminal-muted mt-1">Institutional accumulation prevailing</div>
        </div>

        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">ADVANCE / DECLINE RATIO</div>
          <div className="text-xl font-mono font-bold text-terminal-text mt-1">
            {breadth?.advance_decline_ratio.toFixed(2) || '1.45'}
          </div>
          <div className="text-xs text-terminal-muted mt-1">
            Advances: <span className="text-bullish font-bold">{breadth?.advances || 12}</span> / Declines: <span className="text-bearish font-bold">{breadth?.declines || 8}</span>
          </div>
        </div>

        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">INDIA VIX (VOLATILITY)</div>
          <div className="text-xl font-mono font-bold text-amber-400 mt-1">
            {breadth?.market_volatility_vix.toFixed(2) || '13.80'}
          </div>
          <div className="text-xs text-terminal-muted mt-1">Moderate risk premium environment</div>
        </div>

        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">EXCHANGE SESSION</div>
          <div className="text-xl font-mono font-bold text-brand mt-1">
            {breadth?.exchange_status || 'OPEN'}
          </div>
          <div className="text-xs text-terminal-muted mt-1">Regular Market (09:15 - 15:30 IST)</div>
        </div>
      </div>

      {/* Sector Performance Grid */}
      <div className="bg-background-card border border-background-border rounded p-4 space-y-3">
        <h2 className="text-sm font-mono font-bold text-terminal-text">SECTOR PERFORMANCE HEATMAP</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sectors.map((sec) => (
            <div
              key={sec.name}
              className={`p-3 rounded border transition-colors cursor-pointer ${
                sec.change >= 0
                  ? 'bg-bullish-dim/20 border-bullish/30 hover:border-bullish'
                  : 'bg-bearish-dim/20 border-bearish/30 hover:border-bearish'
              }`}
              onClick={() => onSelectSymbol(sec.leader)}
            >
              <div className="flex items-center justify-between font-mono">
                <span className="font-bold text-sm text-terminal-text">{sec.name}</span>
                <span className={`text-xs font-bold ${sec.change >= 0 ? 'text-bullish' : 'text-bearish'}`}>
                  {sec.change >= 0 ? '+' : ''}{sec.change.toFixed(2)}%
                </span>
              </div>
              <div className="text-xs font-mono text-terminal-muted mt-2 flex justify-between">
                <span>Adv: {sec.adv} | Dec: {sec.dec}</span>
                <span className="text-brand">Lead: {sec.leader}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
