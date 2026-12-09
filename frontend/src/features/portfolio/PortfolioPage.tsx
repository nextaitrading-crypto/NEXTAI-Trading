import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, RefreshCw, Download, PieChart, Layers } from 'lucide-react';
import { PortfolioSummary, Position } from '../../types';
import { PortfolioAnalyticsCard } from '../../components/charts/AnalyticsCharts';
import {
  buildPortfolioRiskReportMarkdown,
  computePortfolioIntelligence,
  computeRiskIntelligence,
  PRESET_SCENARIOS,
  runScenarioAnalysis,
} from '../../lib/portfolioRiskIntelligence';
import {
  paperSimulationService,
  type PaperSimulationState,
} from '../../services/paperSimulationService';
import { submitUnifiedOrder } from '../../services/paperLedgerSync';

interface PortfolioPageProps {
  portfolio: PortfolioSummary | null;
  positions: Position[];
  onClosePosition: (symbol: string) => Promise<void>;
  onRefresh: () => void;
  lastUpdatedIso?: string;
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  onRefresh,
  lastUpdatedIso,
}) => {
  const [closingSymbol, setClosingSymbol] = useState<string | null>(null);
  const [simState, setSimState] = useState<PaperSimulationState>(() =>
    paperSimulationService.getState()
  );

  useEffect(() => {
    return paperSimulationService.subscribe(setSimState);
  }, []);

  const initialCap = simState.initialCapital;
  const availableCash = simState.availableCash;
  const usedMargin = simState.usedMargin;
  const realizedPnl = simState.realizedPnl;
  const unrealizedPnl = simState.unrealizedPnl;
  const totalValue = initialCap + simState.netPnl;
  const winRate = 0;

  const intel = useMemo(
    () =>
      computePortfolioIntelligence({
        initialCapital: initialCap,
        currentValue: totalValue,
        availableCash,
        usedMargin,
        realizedPnl,
        unrealizedPnl,
        positions: simState.positions.map((p) => ({
          symbol: p.symbol,
          quantity: p.quantity,
          currentPrice: p.lastMarkPrice,
          unrealizedPnl: p.unrealizedPnl,
        })),
      }),
    [initialCap, totalValue, availableCash, usedMargin, realizedPnl, unrealizedPnl, simState.positions]
  );

  const handleClose = async (symbol: string) => {
    const pos = simState.positions.find((p) => p.symbol === symbol);
    if (!pos) return;
    setClosingSymbol(symbol);
    try {
      await submitUnifiedOrder({
        symbol: pos.symbol,
        side: pos.side === 'LONG' ? 'SELL' : 'BUY',
        orderType: 'MARKET',
        quantity: pos.quantity,
        marketPrice: pos.lastMarkPrice,
      });
    } finally {
      setClosingSymbol(null);
    }
  };

  const handleExport = () => {
    const risk = computeRiskIntelligence({
      marginPct: intel.marginPct,
      dailyDrawdownInr: 0,
      dailyLossLimitInr: 25000,
      maxDrawdownPct: 0,
    });
    const scenario = runScenarioAnalysis(intel.totalValue, intel.marginPct, PRESET_SCENARIOS[0]);
    const md = buildPortfolioRiskReportMarkdown(intel, risk, scenario);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_portfolio_intelligence_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-5 max-w-7xl mx-auto font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex flex-wrap items-center gap-2">
            <Briefcase className="w-5 h-5 text-emerald-400" />
            <span>Portfolio Intelligence &amp; Exposure Analytics</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
              READ_ONLY_EDUCATIONAL
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-500/40">
              ILLUSTRATIVE_SAMPLE_DATA
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Simulated capital allocation, cash vs. margin utilization, exposure breakdown, and performance attribution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Report (.md)</span>
          </button>
          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition"
          >
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Refresh Valuation</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-mono tabular-nums">
        <div className="terminal-card p-4">
          <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-400">
            Total Portfolio Value
          </div>
          <div className="text-2xl font-bold text-white mt-1">
            ₹{intel.totalValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Cash: ₹{intel.availableCash.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ({intel.cashPct}%)
          </div>
        </div>

        <div className="terminal-card p-4">
          <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-400">
            Total Net P&amp;L
          </div>
          <div className={`text-2xl font-bold mt-1 ${intel.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {intel.netPnl >= 0 ? '+' : ''}₹{intel.netPnl.toFixed(2)}
          </div>
          <div className={`text-xs mt-1 ${intel.netReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {intel.netReturnPct >= 0 ? '+' : ''}{intel.netReturnPct.toFixed(2)}%
          </div>
        </div>

        <div className="terminal-card p-4">
          <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-400">
            Unrealized / Realized
          </div>
          <div className={`text-2xl font-bold mt-1 ${unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {unrealizedPnl >= 0 ? '+' : ''}₹{unrealizedPnl.toFixed(2)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Realized: ₹{realizedPnl.toFixed(2)}
          </div>
        </div>

        <div className="terminal-card p-4">
          <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-400">
            Margin Utilization
          </div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">
            {intel.marginPct.toFixed(1)}%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Used: ₹{intel.usedMargin.toLocaleString('en-IN', { maximumFractionDigits: 0 })} / 80% max
          </div>
        </div>
      </div>

      {/* Historical Portfolio Value, Allocation & Return Distribution */}
      <PortfolioAnalyticsCard
        initialCapital={initialCap}
        currentValue={intel.totalValue}
        availableCash={intel.availableCash}
        usedMargin={intel.usedMargin}
        realizedPnl={realizedPnl}
        unrealizedPnl={unrealizedPnl}
        winRate={winRate}
        totalTrades={simState.orders.length}
        lastUpdatedIso={lastUpdatedIso}
      />

      {/* Exposure Breakdown & Performance Attribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="terminal-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-sm font-bold text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-cyan-400" />
              Hypothetical Exposure Breakdown
            </span>
            <span className="text-[10px] font-mono text-amber-300">ILLUSTRATIVE_SAMPLE_DATA</span>
          </div>
          <div className="space-y-2.5 text-xs">
            {intel.exposures.map((exp) => (
              <div key={exp.label} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 font-medium">{exp.label}</span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    ₹{exp.notionalInr.toLocaleString('en-IN')} ({exp.sharePct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      exp.category === 'CASH' ? 'bg-emerald-500' : exp.category === 'MARGIN' ? 'bg-cyan-400' : 'bg-indigo-400'
                    }`}
                    style={{ width: `${Math.max(2, Math.min(100, exp.sharePct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="terminal-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              Performance Attribution
            </span>
            <span className="text-[10px] font-mono text-cyan-300">CALCULATED FROM PORTFOLIO</span>
          </div>
          <div className="space-y-2.5 text-xs font-mono tabular-nums">
            {intel.attribution.map((attr) => (
              <div key={attr.source} className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
                <div>
                  <div className="font-sans font-semibold text-white">{attr.source}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{attr.provenance}</div>
                </div>
                <div className="text-right">
                  <div className={`font-bold ${attr.amountInr >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {attr.amountInr >= 0 ? '+' : ''}₹{attr.amountInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-slate-400">{attr.sharePct}% share</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Positions Table */}
      <div className="terminal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/90">
          <span className="text-sm font-bold text-white">
            Active Simulated Positions ({simState.positions.length})
          </span>
          <span className="text-[10px] font-mono text-amber-300 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded">
            SIMULATED CAPITAL (INR) · {simState.syncMode}
          </span>
        </div>

        {simState.positions.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-slate-400">
            No open simulated positions in unified ledger. Cash reserve is 100% intact.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums min-w-[680px]">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">INSTRUMENT</th>
                  <th className="p-3">SIDE</th>
                  <th className="p-3">QTY</th>
                  <th className="p-3">AVG PRICE</th>
                  <th className="p-3">CURRENT</th>
                  <th className="p-3">UNREALIZED P&amp;L</th>
                  <th className="p-3 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {simState.positions.map((pos) => {
                  const isUp = pos.unrealizedPnl >= 0;
                  const pnlPct =
                    pos.avgEntryPrice > 0
                      ? ((pos.lastMarkPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100 * (pos.side === 'LONG' ? 1 : -1)
                      : 0;
                  return (
                    <tr key={pos.symbol} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 font-bold text-white">{pos.symbol}</td>
                      <td className="p-3">
                        <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                          pos.side === 'LONG' ? 'bg-emerald-950/60 text-emerald-400' : 'bg-rose-950/60 text-rose-400'
                        }`}>
                          {pos.side}
                        </span>
                      </td>
                      <td className="p-3">{pos.quantity}</td>
                      <td className="p-3">₹{pos.avgEntryPrice.toFixed(2)}</td>
                      <td className="p-3 font-bold">₹{pos.lastMarkPrice.toFixed(2)}</td>
                      <td className={`p-3 font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isUp ? '+' : ''}₹{pos.unrealizedPnl.toFixed(2)} ({isUp ? '+' : ''}{pnlPct.toFixed(2)}%)
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleClose(pos.symbol)}
                          disabled={closingSymbol === pos.symbol}
                          className="px-2.5 py-1 rounded bg-rose-950/40 border border-rose-500/50 hover:bg-rose-600 hover:text-white text-rose-300 text-[10px] font-bold transition-all disabled:opacity-50"
                        >
                          {closingSymbol === pos.symbol ? 'Closing...' : 'Close'}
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
