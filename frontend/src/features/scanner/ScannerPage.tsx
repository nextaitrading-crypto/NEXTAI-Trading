import React, { useState } from 'react';
import { Zap, Play, Filter, TrendingUp, Volume2 } from 'lucide-react';
import { api } from '../../services/api';

interface ScannerPageProps {
  onSelectSymbol: (sym: string) => void;
}

export const ScannerPage: React.FC<ScannerPageProps> = ({ onSelectSymbol }) => {
  const [scanning, setScanning] = useState(false);
  const [candidates, setCandidates] = useState<any[]>([
    { symbol: 'RELIANCE', name: 'Reliance Industries', price: 2980.0, change_pct: 1.45, volume: 3200000, setup: 'VOLUME_BREAKOUT', urgency: 'HIGH' },
    { symbol: 'TATAMOTORS', name: 'Tata Motors', price: 995.0, change_pct: 2.10, volume: 2800000, setup: 'MOMENTUM_RUNNER', urgency: 'HIGH' },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel', price: 1640.0, change_pct: 1.60, volume: 1950000, setup: 'CONSOLIDATION_BREAK', urgency: 'MEDIUM' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank', price: 1690.0, change_pct: 0.84, volume: 4100000, setup: 'VWAP_ACCUMULATION', urgency: 'MEDIUM' },
  ]);

  const handleRunScan = async () => {
    setScanning(true);
    try {
      const res = await api.triggerMarketScan();
      if (res && res.opportunities) {
        setCandidates(res.opportunities);
      }
    } catch (_) {}
    finally {
      setScanning(false);
    }
  };

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <Zap className="w-5 h-5 text-brand" />
            <span>AI MARKET SCANNER</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">Agent 1: Real-time anomaly, volume surge, and volatility breakout detector</p>
        </div>

        <button
          onClick={handleRunScan}
          disabled={scanning}
          className="flex items-center space-x-2 px-4 py-2 rounded bg-brand text-black font-mono font-bold text-xs hover:bg-brand-hover shadow-lg transition-all disabled:opacity-50"
        >
          <Play className="w-4 h-4 fill-black" />
          <span>{scanning ? 'SCANNING UNIVERSE...' : 'RUN LIVE UNIVERSE SCAN'}</span>
        </button>
      </div>

      {/* Candidates Table */}
      <div className="bg-background-card border border-background-border rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-background-border flex items-center justify-between">
          <span className="text-xs font-mono font-bold text-terminal-text">DETECTED BREAKOUT SETUPS ({candidates.length})</span>
          <span className="text-[10px] font-mono text-terminal-dim">Filters: Volume &gt; 1.5M | ATR Expansion &gt; 1.2%</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-background-secondary text-terminal-dim border-b border-background-border">
              <tr>
                <th className="p-3">INSTRUMENT</th>
                <th className="p-3">SETUP TYPE</th>
                <th className="p-3">CURRENT PRICE</th>
                <th className="p-3">CHANGE %</th>
                <th className="p-3">VOLUME</th>
                <th className="p-3">URGENCY</th>
                <th className="p-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-border">
              {candidates.map((c) => (
                <tr key={c.symbol} className="hover:bg-background-hover transition-colors">
                  <td className="p-3 font-bold text-terminal-text">
                    {c.symbol} <span className="text-terminal-dim text-[10px] font-normal block">{c.name}</span>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-brand/10 text-brand text-[10px] font-bold border border-brand/20">
                      {c.setup_type || c.setup}
                    </span>
                  </td>
                  <td className="p-3 font-bold">₹{c.current_price?.toFixed(2) || c.price?.toFixed(2)}</td>
                  <td className={`p-3 font-bold ${c.change_pct >= 0 ? 'text-bullish' : 'text-bearish'}`}>
                    {c.change_pct >= 0 ? '+' : ''}{c.change_pct?.toFixed(2)}%
                  </td>
                  <td className="p-3 text-terminal-muted">{c.volume?.toLocaleString('en-IN')}</td>
                  <td className="p-3">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      c.urgency === 'HIGH' ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-400'
                    }`}>
                      {c.urgency}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => onSelectSymbol(c.symbol)}
                      className="px-3 py-1 rounded bg-background border border-background-border hover:border-brand text-terminal-text text-[11px] font-bold transition-colors"
                    >
                      VIEW SETUP
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
