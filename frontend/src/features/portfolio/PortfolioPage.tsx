import React, { useState } from 'react';
import { Briefcase, ArrowUpRight, ArrowDownRight, XCircle, RefreshCw, AlertCircle } from 'lucide-react';
import { PortfolioSummary, Position } from '../../types';

interface PortfolioPageProps {
  portfolio: PortfolioSummary | null;
  positions: Position[];
  onClosePosition: (symbol: string) => Promise<void>;
  onRefresh: () => void;
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  portfolio,
  positions,
  onClosePosition,
  onRefresh
}) => {
  const [closingSymbol, setClosingSymbol] = useState<string | null>(null);

  const handleClose = async (symbol: string) => {
    setClosingSymbol(symbol);
    try {
      await onClosePosition(symbol);
    } finally {
      setClosingSymbol(null);
    }
  };

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <Briefcase className="w-5 h-5 text-brand" />
            <span>PORTFOLIO TRACKER & RISK EXPOSURE</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">Agent 8: Real-time mark-to-market P&L, exposure and capital tracking</p>
        </div>

        <button
          onClick={onRefresh}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-background-card border border-background-border hover:border-brand text-xs font-mono text-terminal-text"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Valuation</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">TOTAL PORTFOLIO VALUE</div>
          <div className="text-2xl font-mono font-bold text-terminal-text mt-1">
            ₹{portfolio?.portfolio_value.toLocaleString('en-IN', { maximumFractionDigits: 2 }) || '10,00,000.00'}
          </div>
          <div className="text-xs text-terminal-muted mt-1 font-mono">
            Cash: ₹{portfolio?.cash_balance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
        </div>

        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">TOTAL NET P&L</div>
          <div className={`text-2xl font-mono font-bold mt-1 ${
            (portfolio?.total_pnl || 0) >= 0 ? 'text-bullish' : 'text-bearish'
          }`}>
            {(portfolio?.total_pnl || 0) >= 0 ? '+' : ''}₹{portfolio?.total_pnl.toFixed(2) || '0.00'}
          </div>
          <div className={`text-xs font-mono mt-1 ${
            (portfolio?.total_pnl_pct || 0) >= 0 ? 'text-bullish' : 'text-bearish'
          }`}>
            {(portfolio?.total_pnl_pct || 0) >= 0 ? '+' : ''}{portfolio?.total_pnl_pct.toFixed(2) || '0.00'}%
          </div>
        </div>

        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">UNREALIZED P&L</div>
          <div className={`text-2xl font-mono font-bold mt-1 ${
            (portfolio?.unrealized_pnl || 0) >= 0 ? 'text-bullish' : 'text-bearish'
          }`}>
            {(portfolio?.unrealized_pnl || 0) >= 0 ? '+' : ''}₹{portfolio?.unrealized_pnl.toFixed(2) || '0.00'}
          </div>
          <div className="text-xs text-terminal-muted mt-1 font-mono">
            Realized: ₹{portfolio?.realized_pnl.toFixed(2) || '0.00'}
          </div>
        </div>

        <div className="bg-background-card border border-background-border rounded p-4">
          <div className="text-xs font-mono text-terminal-dim">CAPITAL UTILIZATION</div>
          <div className="text-2xl font-mono font-bold text-terminal-text mt-1">
            {portfolio?.exposure_pct.toFixed(1) || '0.0'}%
          </div>
          <div className="text-xs text-amber-400 mt-1 font-mono">
            Max Risk Utilized: {portfolio?.risk_utilization_pct.toFixed(1) || '0.0'}%
          </div>
        </div>
      </div>

      {/* Positions Table */}
      <div className="bg-background-card border border-background-border rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-background-border flex items-center justify-between">
          <span className="text-xs font-mono font-bold text-terminal-text">
            ACTIVE OPEN POSITIONS ({positions.length})
          </span>
          <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
            SIMULATED CAPITAL (INR)
          </span>
        </div>

        {positions.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-terminal-dim">
            No open positions in portfolio. Use Paper Trading or AI Signals to open positions.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-background-secondary text-terminal-dim border-b border-background-border">
                <tr>
                  <th className="p-3">INSTRUMENT</th>
                  <th className="p-3">SIDE</th>
                  <th className="p-3">QTY</th>
                  <th className="p-3">AVG PRICE</th>
                  <th className="p-3">CURRENT PRICE</th>
                  <th className="p-3">UNREALIZED P&L</th>
                  <th className="p-3">STOP LOSS</th>
                  <th className="p-3">TARGET</th>
                  <th className="p-3 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-border">
                {positions.map((pos) => {
                  const isUp = pos.unrealized_pnl >= 0;
                  return (
                    <tr key={pos.symbol} className="hover:bg-background-hover transition-colors">
                      <td className="p-3 font-bold text-terminal-text">{pos.symbol}</td>
                      <td className="p-3">
                        <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                          pos.side === 'LONG' ? 'bg-brand/10 text-brand' : 'bg-red-500/10 text-red-400'
                        }`}>
                          {pos.side}
                        </span>
                      </td>
                      <td className="p-3">{pos.quantity}</td>
                      <td className="p-3">₹{pos.average_price.toFixed(2)}</td>
                      <td className="p-3 font-bold">₹{pos.current_price.toFixed(2)}</td>
                      <td className={`p-3 font-bold ${isUp ? 'text-bullish' : 'text-bearish'}`}>
                        {isUp ? '+' : ''}₹{pos.unrealized_pnl.toFixed(2)} ({isUp ? '+' : ''}{pos.unrealized_pnl_pct.toFixed(2)}%)
                      </td>
                      <td className="p-3 text-bearish">₹{pos.stop_loss ? pos.stop_loss.toFixed(2) : '—'}</td>
                      <td className="p-3 text-bullish">₹{pos.take_profit ? pos.take_profit.toFixed(2) : '—'}</td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleClose(pos.symbol)}
                          disabled={closingSymbol === pos.symbol}
                          className="px-2.5 py-1 rounded bg-red-950/40 border border-red-500/50 hover:bg-red-600 hover:text-white text-red-400 text-[10px] font-bold transition-all disabled:opacity-50"
                        >
                          {closingSymbol === pos.symbol ? 'Closing...' : 'Close Position'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
