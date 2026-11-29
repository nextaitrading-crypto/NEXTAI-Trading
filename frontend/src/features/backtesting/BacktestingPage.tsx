import React, { useState } from 'react';
import { History, Play, AlertCircle, BarChart3, TrendingUp, TrendingDown } from 'lucide-react';
import { BacktestResult } from '../../types';
import { api } from '../../services/api';
import { EquityCurve } from '../../components/charts/EquityCurve';

interface BacktestingPageProps {
  initialResult: BacktestResult | null;
}

export const BacktestingPage: React.FC<BacktestingPageProps> = ({ initialResult }) => {
  const [strategy, setStrategy] = useState('EMA_CROSSOVER');
  const [symbol, setSymbol] = useState('RELIANCE');
  const [timeframe, setTimeframe] = useState('15m');
  const [daysBack, setDaysBack] = useState(30);
  const [capital, setCapital] = useState(1000000);
  const [stopLossPct, setStopLossPct] = useState(1.5);
  const [targetPct, setTargetPct] = useState(3.0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<BacktestResult | null>(initialResult);
  const [error, setError] = useState<string | null>(null);

  const sampleSymbols = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'TATAMOTORS', 'ICICIBANK'];

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    setError(null);
    try {
      const res = await api.runBacktest({
        strategy_name: strategy,
        symbol,
        timeframe,
        days_back: daysBack,
        initial_capital: capital,
        stop_loss_pct: stopLossPct,
        target_pct: targetPct
      });
      setResult(res);
    } catch (err: any) {
      setError(err.message || 'Backtest failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <History className="w-5 h-5 text-brand" />
            <span>QUANTITATIVE BACKTESTING ENGINE</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">
            Realistic slippage, STT/brokerage fees, and risk-adjusted metrics (Sharpe, Sortino, Drawdown)
          </p>
        </div>
      </div>

      {/* Configuration Form */}
      <form onSubmit={handleRun} className="bg-background-card border border-background-border rounded p-4 space-y-4 font-mono text-xs">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {/* Strategy */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">STRATEGY</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text"
            >
              <option value="EMA_CROSSOVER">Dual EMA Crossover</option>
              <option value="RSI_MEAN_REVERSION">RSI Mean Reversion</option>
              <option value="MACD_MOMENTUM">MACD Expansion</option>
              <option value="VWAP_BREAKOUT">VWAP Intraday</option>
              <option value="BOLLINGER_BANDS">Bollinger Squeeze</option>
            </select>
          </div>

          {/* Symbol */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">SYMBOL</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text font-bold"
            >
              {sampleSymbols.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Timeframe */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">TIMEFRAME</label>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text"
            >
              <option value="5m">5 Minutes</option>
              <option value="15m">15 Minutes</option>
              <option value="1h">1 Hour</option>
              <option value="1d">1 Day</option>
            </select>
          </div>

          {/* Days Back */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">DAYS BACK ({daysBack}d)</label>
            <input
              type="number"
              min="5"
              max="90"
              value={daysBack}
              onChange={(e) => setDaysBack(parseInt(e.target.value) || 30)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text"
            />
          </div>

          {/* Capital */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">CAPITAL (₹)</label>
            <input
              type="number"
              value={capital}
              onChange={(e) => setCapital(parseFloat(e.target.value) || 1000000)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text"
            />
          </div>

          {/* Stop Loss % */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">STOP LOSS %</label>
            <input
              type="number"
              step="0.1"
              value={stopLossPct}
              onChange={(e) => setStopLossPct(parseFloat(e.target.value) || 1.5)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text"
            />
          </div>

          {/* Target % */}
          <div>
            <label className="block text-terminal-dim text-[10px] mb-1">TARGET %</label>
            <input
              type="number"
              step="0.1"
              value={targetPct}
              onChange={(e) => setTargetPct(parseFloat(e.target.value) || 3.0)}
              className="w-full bg-background border border-background-border rounded p-1.5 text-terminal-text"
            />
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded bg-red-950/50 border border-red-500/50 text-red-400 text-xs">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={running}
            className="flex items-center space-x-2 px-5 py-2 rounded bg-brand text-black font-bold text-xs hover:bg-brand-hover shadow transition-all disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-black" />
            <span>{running ? 'CALCULATING TRADES & SLIPPAGE...' : 'EXECUTE QUANTITATIVE BACKTEST'}</span>
          </button>
        </div>
      </form>

      {/* Results Section */}
      {result && (
        <div className="space-y-4">
          {/* Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 font-mono">
            <div className="bg-background-card border border-background-border rounded p-3">
              <span className="text-[10px] text-terminal-dim uppercase block">Total Return</span>
              <span className={`text-lg font-bold ${result.total_return_pct >= 0 ? 'text-bullish' : 'text-bearish'}`}>
                {result.total_return_pct >= 0 ? '+' : ''}{result.total_return_pct.toFixed(2)}%
              </span>
              <span className="text-[10px] text-terminal-muted block mt-0.5">₹{(result.final_equity - result.initial_capital).toFixed(2)}</span>
            </div>

            <div className="bg-background-card border border-background-border rounded p-3">
              <span className="text-[10px] text-terminal-dim uppercase block">Max Drawdown</span>
              <span className="text-lg font-bold text-amber-400">
                {result.max_drawdown_pct.toFixed(2)}%
              </span>
              <span className="text-[10px] text-terminal-muted block mt-0.5">Peak-to-trough</span>
            </div>

            <div className="bg-background-card border border-background-border rounded p-3">
              <span className="text-[10px] text-terminal-dim uppercase block">Win Rate</span>
              <span className="text-lg font-bold text-terminal-text">
                {result.win_rate_pct.toFixed(1)}%
              </span>
              <span className="text-[10px] text-terminal-muted block mt-0.5">{result.winning_trades}W / {result.losing_trades}L</span>
            </div>

            <div className="bg-background-card border border-background-border rounded p-3">
              <span className="text-[10px] text-terminal-dim uppercase block">Profit Factor</span>
              <span className="text-lg font-bold text-terminal-text">
                {result.profit_factor.toFixed(2)}
              </span>
              <span className="text-[10px] text-terminal-muted block mt-0.5">Gross Gain / Loss</span>
            </div>

            <div className="bg-background-card border border-background-border rounded p-3">
              <span className="text-[10px] text-terminal-dim uppercase block">Sharpe Ratio</span>
              <span className="text-lg font-bold text-brand">
                {result.sharpe_ratio.toFixed(2)}
              </span>
              <span className="text-[10px] text-terminal-muted block mt-0.5">Annualized</span>
            </div>

            <div className="bg-background-card border border-background-border rounded p-3">
              <span className="text-[10px] text-terminal-dim uppercase block">Sortino Ratio</span>
              <span className="text-lg font-bold text-brand">
                {result.sortino_ratio.toFixed(2)}
              </span>
              <span className="text-[10px] text-terminal-muted block mt-0.5">Downside Adjusted</span>
            </div>
          </div>

          {/* Equity Curve Component */}
          <EquityCurve data={result.equity_curve} height={260} />

          {/* Trade Execution List */}
          <div className="bg-background-card border border-background-border rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-background-border flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-terminal-text">
                SIMULATED EXECUTED TRADES ({result.trade_list.length})
              </span>
              <span className="text-[10px] font-mono text-terminal-dim">
                {result.disclaimer}
              </span>
            </div>

            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-background-secondary text-terminal-dim border-b border-background-border sticky top-0">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">ENTRY TIME</th>
                    <th className="p-2.5">EXIT TIME</th>
                    <th className="p-2.5">ENTRY (₹)</th>
                    <th className="p-2.5">EXIT (₹)</th>
                    <th className="p-2.5">QTY</th>
                    <th className="p-2.5">NET P&L</th>
                    <th className="p-2.5 text-right">EXIT REASON</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-border">
                  {result.trade_list.map((t) => {
                    const isWin = t.pnl >= 0;
                    return (
                      <tr key={t.trade_num} className="hover:bg-background-hover transition-colors">
                        <td className="p-2.5 text-terminal-dim">{t.trade_num}</td>
                        <td className="p-2.5">{t.entry_time}</td>
                        <td className="p-2.5">{t.exit_time}</td>
                        <td className="p-2.5">₹{t.entry_price?.toFixed(2)}</td>
                        <td className="p-2.5">₹{t.exit_price?.toFixed(2)}</td>
                        <td className="p-2.5">{t.quantity}</td>
                        <td className={`p-2.5 font-bold ${isWin ? 'text-bullish' : 'text-bearish'}`}>
                          {isWin ? '+' : ''}₹{t.pnl?.toFixed(2)} ({isWin ? '+' : ''}{t.pnl_pct?.toFixed(2)}%)
                        </td>
                        <td className="p-2.5 text-right">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            t.exit_reason === 'TAKE_PROFIT' ? 'bg-brand/20 text-brand' : (t.exit_reason === 'STOP_LOSS' ? 'bg-red-500/20 text-red-400' : 'bg-background text-terminal-dim')
                          }`}>
                            {t.exit_reason}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
