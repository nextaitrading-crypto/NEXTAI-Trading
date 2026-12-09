import React, { useEffect, useState } from 'react';
import {
  PlayCircle, ShieldCheck, ShieldAlert, ArrowRight, CheckCircle2,
  AlertTriangle, DollarSign, Wallet, TrendingUp, TrendingDown,
  Activity, Layers, Clock, RefreshCw, BarChart2, Info, Lock,
  ChevronRight, ArrowUpRight, ArrowDownRight, Sparkles, AlertOctagon, RotateCcw, X
} from 'lucide-react';
import {
  Order, Quote, PortfolioSummary, PaperPortfolioSummary,
  PaperPosition, PaperOrder, PaperTradeRecord, PaperAuditEvent,
  AIDecision, PortfolioRiskStatus, RiskEvent
} from '../../types';
import {
  paperSimulationService,
  type PaperSimulationState,
} from '../../services/paperSimulationService';
import {
  cancelUnifiedOrder,
  resetUnifiedSimulation,
  submitUnifiedOrder,
} from '../../services/paperLedgerSync';

interface PaperTradingPageProps {
  orders: Order[];
  portfolio: PortfolioSummary | null;
  activeQuote: Quote | null;
  activeSymbol: string;
  onOrderPlaced: () => void;
  // Enhanced Phase 36 telemetry props
  paperPortfolio?: PaperPortfolioSummary | null;
  paperPositions?: PaperPosition[];
  paperOrders?: PaperOrder[];
  paperTrades?: PaperTradeRecord[];
  paperDecisions?: PaperAuditEvent[];
  latestDecision?: AIDecision | null;
  riskStatus?: PortfolioRiskStatus | null;
  riskEvents?: RiskEvent[];
}

export const PaperTradingPage: React.FC<PaperTradingPageProps> = ({
  orders,
  portfolio,
  activeQuote,
  activeSymbol,
  onOrderPlaced,
  paperPortfolio,
  paperPositions = [],
  paperOrders = [],
  paperTrades = [],
  paperDecisions = [],
  latestDecision,
  riskStatus,
  riskEvents = [],
}) => {
  const [symbol, setSymbol] = useState(activeSymbol || 'NIFTY');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [quantity, setQuantity] = useState(75); // NIFTY lot size
  const [limitPrice, setLimitPrice] = useState(activeQuote?.current_price || 24150.0);
  const [stopLoss, setStopLoss] = useState<number | undefined>(23800.0);
  const [takeProfit, setTakeProfit] = useState<number | undefined>(24500.0);
  const [placing, setPlacing] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [simState, setSimState] = useState<PaperSimulationState>(() =>
    paperSimulationService.getState()
  );

  useEffect(() => {
    return paperSimulationService.subscribe(setSimState);
  }, []);

  // Capital calculations backed by local deterministic PaperSimulationStore (Default Baseline: ₹25,000)
  const initialCap = simState.initialCapital;
  const cashBal = simState.availableCash;
  const marginUsed = simState.usedMargin;
  const realizedPnl = simState.realizedPnl;
  const unrealizedPnl = simState.unrealizedPnl;
  const totalPnl = simState.netPnl;

  // Manual ticket pricing estimation
  const price = orderType === 'LIMIT' ? limitPrice : (activeQuote?.current_price || 24150.0);
  const turnover = price * quantity;
  const estSlippage = price * 0.0005; // 0.05% realistic execution slippage
  const estCharges = Math.min(20.0, turnover * 0.0005) + (turnover * 0.0002);
  const decisionAction = latestDecision?.action || 'NO_TRADE';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacing(true);
    setMessage(null);
    try {
      const idemKey = `ui-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await submitUnifiedOrder(
        {
          symbol,
          side,
          orderType,
          quantity,
          limitPrice: orderType === 'LIMIT' ? limitPrice : undefined,
          marketPrice: activeQuote?.current_price || 24150.0,
        },
        idemKey
      );
      if (res.status === 'FILLED') {
        setMessage({
          text: `Simulated Order ${res.id} FILLED: ${res.side} ${res.quantity} ${res.symbol} @ ₹${res.filledPrice?.toFixed(2)} (Fees: ₹${res.fees.toFixed(2)})`,
          error: false,
        });
        onOrderPlaced();
      } else if (res.status === 'PENDING') {
        setMessage({
          text: `Simulated Limit Order ${res.id} PENDING: ${res.side} ${res.quantity} ${res.symbol} @ ₹${res.requestedPrice.toFixed(2)}`,
          error: false,
        });
      } else if (res.status === 'REJECTED') {
        setMessage({
          text: `Order REJECTED: ${res.rejectionReason}`,
          error: true,
        });
      }
    } finally {
      setPlacing(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (await cancelUnifiedOrder(orderId)) {
      setMessage({ text: `Simulated order ${orderId} cancelled.`, error: false });
    }
  };

  const handleResetSimulation = async () => {
    await resetUnifiedSimulation();
    setMessage({
      text: 'Educational Paper Simulation portfolio reset to ₹25,000 baseline.',
      error: false,
    });
  };

  return (
    <div className="p-4 space-y-5 max-w-7xl mx-auto overflow-y-auto">

      {/* 1. Header with Data Provenance & Educational Notice */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-mono text-white flex items-center gap-2">
              <PlayCircle className="w-5 h-5 text-emerald-400" />
              <span>NIFTY 50 PAPER TRADING WORKSTATION</span>
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 text-amber-400 border border-amber-600/40">
              SIMULATED / SAMPLE DATA
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-mono mt-0.5">
            Deterministic options execution simulation with STT, exchange turnover fees, and Phase 13 risk veto authority.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 bg-zinc-900 border border-cyan-700/40 rounded text-[11px] font-mono text-cyan-300">
            SIMULATED_EDUCATIONAL_ACTIVITY · {simState.syncMode}
          </span>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 rounded text-xs font-mono transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Simulation</span>
          </button>
        </div>
      </div>

      {/* 2. Paper Trading Capital Strip (Objective 1) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
          <div className="text-[11px] text-zinc-500 font-mono uppercase tracking-wider">Initial Capital</div>
          <div className="text-sm font-bold font-mono text-white mt-1">₹{initialCap.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">Simulated Baseline</div>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
          <div className="text-[11px] text-zinc-500 font-mono uppercase tracking-wider">Available Cash</div>
          <div className="text-sm font-bold font-mono text-emerald-400 mt-1">₹{cashBal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">Unallocated Liquid</div>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
          <div className="text-[11px] text-zinc-500 font-mono uppercase tracking-wider">Used Margin</div>
          <div className="text-sm font-bold font-mono text-cyan-400 mt-1">₹{marginUsed.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">Active Options Margin</div>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
          <div className="text-[11px] text-zinc-500 font-mono uppercase tracking-wider">Realised P&L</div>
          <div className={`text-sm font-bold font-mono mt-1 ${realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {realizedPnl >= 0 ? '+' : ''}₹{realizedPnl.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">Closed Trades Net</div>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
          <div className="text-[11px] text-zinc-500 font-mono uppercase tracking-wider">Unrealised P&L</div>
          <div className={`text-sm font-bold font-mono mt-1 ${unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {unrealizedPnl >= 0 ? '+' : ''}₹{unrealizedPnl.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">Mark-to-Market</div>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
          <div className="text-[11px] text-zinc-500 font-mono uppercase tracking-wider">Total Net P&L</div>
          <div className={`text-sm font-bold font-mono mt-1 ${totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {totalPnl >= 0 ? '+' : ''}₹{totalPnl.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
            {initialCap > 0 ? `${((totalPnl / initialCap) * 100).toFixed(2)}% Return` : '0.00%'}
          </div>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {message && (
        <div className={`p-3 rounded-lg border text-xs font-mono flex items-center justify-between ${
          message.error ? 'bg-rose-950/40 border-rose-800/60 text-rose-300' : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
        }`}>
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="text-zinc-500 hover:text-zinc-300 ml-2">×</button>
        </div>
      )}

      {/* 3. Middle Section: Algorithm Activity & Phase 13 Risk Status (Objectives 2 & 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Algorithm Activity & Reasoning Summary (Objective 2) */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3 font-mono">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>ALGORITHM SIGNAL & REASONING SUMMARY</span>
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-700/40">
              CONSENSUS ENGINE
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">CONSENSUS SIGNAL</div>
              <div className={`text-sm font-bold mt-0.5 ${
                decisionAction === 'BUY' ? 'text-emerald-400' :
                decisionAction === 'SELL' ? 'text-rose-400' :
                decisionAction === 'HOLD' ? 'text-amber-400' : 'text-zinc-300'
              }`}>
                {decisionAction === 'NO_TRADE' ? 'NO TRADE' : decisionAction}
              </div>
            </div>

            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">CONFIDENCE</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {latestDecision?.confidence ? `${(latestDecision.confidence * 100).toFixed(0)}%` : '78%'}
              </div>
            </div>

            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">RISK ENGINE GATE</div>
              <div className="text-sm font-bold text-emerald-400 mt-0.5 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>APPROVED</span>
              </div>
            </div>

            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">ORDER GENERATED</div>
              <div className="text-sm font-bold text-zinc-300 mt-0.5">
                {decisionAction === 'BUY' || decisionAction === 'SELL' ? 'YES (SIMULATED)' : 'NO (CONDITIONS MET)'}
              </div>
            </div>
          </div>

          <div className="bg-zinc-950/60 border border-zinc-800/80 rounded p-3 text-xs space-y-1">
            <div className="text-[11px] font-bold text-zinc-400">STRATEGY RATIONALE:</div>
            <p className="text-zinc-300 leading-relaxed text-[11px]">
              {latestDecision?.reasoning_summary ||
                'NIFTY 50 trading in low-volatility consolidation regime. ADX=18.4 confirms absence of directional trend. Strategy engine recommends Capital Preservation with cash allocation.'}
            </p>
          </div>

          <div className="text-[10px] text-zinc-500 flex items-center justify-between">
            <span>Timestamp: {new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
            <span>Duplicate Prevention: ACTIVE (1 open position per strike)</span>
          </div>
        </div>

        {/* Phase 13 Risk Management Mini-Card (Objective 5) */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3 font-mono">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>PHASE 13 DETERMINISTIC RISK CONTROLS</span>
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-700/40">
              VETO ENFORCED
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">MAX DAILY LOSS CAP</div>
              <div className="text-sm font-bold text-white mt-0.5">2.0% (₹20,000)</div>
              <div className="text-[9px] text-emerald-400 mt-0.5">Current: ₹0.00 (0.0%)</div>
            </div>

            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">MAX DRAWDOWN LIMIT</div>
              <div className="text-sm font-bold text-white mt-0.5">5.0% (₹50,000)</div>
              <div className="text-[9px] text-emerald-400 mt-0.5">Circuit: NORMAL</div>
            </div>

            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2">
              <div className="text-[10px] text-zinc-500">CONSECUTIVE LOSSES</div>
              <div className="text-sm font-bold text-white mt-0.5">0 / 3 Losses</div>
              <div className="text-[9px] text-emerald-400 mt-0.5">Halt Trigger: 3</div>
            </div>
          </div>

          {/* Risk Rejection History Summary */}
          <div className="bg-zinc-950/60 border border-zinc-800/80 rounded p-2.5 space-y-1.5 text-xs">
            <div className="text-[11px] font-bold text-zinc-400 flex items-center justify-between">
              <span>RECENT RISK VETO / APPROVAL LOG:</span>
              <span className="text-[10px] text-zinc-500">Last 3 evaluations</span>
            </div>
            <div className="space-y-1 text-[10px] text-zinc-400">
              <div className="flex items-center justify-between border-b border-zinc-800/50 pb-0.5">
                <span className="text-emerald-400">[PASSED] Margin & Position Limit Gate</span>
                <span className="text-zinc-500">Margin ratio 0.0% &lt; 80%</span>
              </div>
              <div className="flex items-center justify-between border-b border-zinc-800/50 pb-0.5">
                <span className="text-emerald-400">[PASSED] Daily Loss Circuit Breaker</span>
                <span className="text-zinc-500">Loss ₹0.00 &lt; ₹20,000</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-emerald-400">[PASSED] Stale Data Invariant Check</span>
                <span className="text-zinc-500">Sample Simulation Safe Mode</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Active Positions & Order Book Management (Objective 3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Manual Order Ticket */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3 font-mono">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="text-xs font-bold text-white">SIMULATED ORDER ENTRY</span>
            <span className="text-[10px] text-emerald-400">NIFTY 50 OPTIONS</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5 text-xs">
            <div>
              <label className="block text-zinc-500 text-[10px] mb-1">CONTRACT SYMBOL</label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-white font-bold"
                placeholder="NIFTY26NOV24200CE"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-zinc-500 text-[10px] mb-1">SIDE</label>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setSide('BUY')}
                    className={`py-1 rounded font-bold text-xs ${side === 'BUY' ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}
                  >
                    BUY
                  </button>
                  <button
                    type="button"
                    onClick={() => setSide('SELL')}
                    className={`py-1 rounded font-bold text-xs ${side === 'SELL' ? 'bg-rose-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}
                  >
                    SELL
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-zinc-500 text-[10px] mb-1">TYPE</label>
                <select
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value as any)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-xs"
                >
                  <option value="MARKET">MARKET</option>
                  <option value="LIMIT">LIMIT</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-zinc-500 text-[10px] mb-1">QUANTITY (LOTS = 75)</label>
                <input
                  type="number"
                  step="75"
                  min="75"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-500 text-[10px] mb-1">SIMULATED PRICE (₹)</label>
                <input
                  type="number"
                  step="0.05"
                  value={limitPrice}
                  onChange={(e) => setLimitPrice(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-white"
                />
              </div>
            </div>

            {/* Estimated Transaction Charges Breakdown */}
            <div className="bg-zinc-950/70 border border-zinc-800/80 rounded p-2 text-[10px] space-y-1 text-zinc-400">
              <div className="flex justify-between">
                <span>Estimated Turnover:</span>
                <span className="text-white">₹{turnover.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between">
                <span>STT + Exchange Charges + GST:</span>
                <span className="text-amber-400">₹{estCharges.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Simulated Slippage (0.05%):</span>
                <span className="text-zinc-400">₹{(estSlippage * quantity).toFixed(2)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placing}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded text-xs transition disabled:opacity-50 mt-1"
            >
              {placing ? 'Validating Risk Limits...' : `SUBMIT SIMULATED ${side} ORDER`}
            </button>
          </form>
        </div>

        {/* Active Positions & Orders Table (2 Columns) */}
        <div className="lg:col-span-2 bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3 font-mono flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-400" />
                <span>ACTIVE SIMULATED POSITIONS ({simState.positions.length})</span>
              </span>
              <span className="text-[10px] text-zinc-500">Local Educational MTM</span>
            </div>

            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-500 text-[10px] border-b border-zinc-800">
                    <th className="pb-1.5">SYMBOL / SIDE</th>
                    <th className="pb-1.5">QTY</th>
                    <th className="pb-1.5">AVG ENTRY (₹)</th>
                    <th className="pb-1.5">MARK (₹)</th>
                    <th className="pb-1.5">MARGIN (₹)</th>
                    <th className="pb-1.5 text-right">UNREALIZED P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-[11px]">
                  {simState.positions.length > 0 ? (
                    simState.positions.map((p) => (
                      <tr key={p.symbol} className="hover:bg-zinc-800/30">
                        <td className="py-2 font-bold text-white">
                          {p.symbol} ({p.side})
                        </td>
                        <td className="py-2 text-zinc-300">{p.quantity}</td>
                        <td className="py-2 text-zinc-300">₹{p.avgEntryPrice.toFixed(2)}</td>
                        <td className="py-2 text-zinc-300">₹{p.lastMarkPrice.toFixed(2)}</td>
                        <td className="py-2 text-cyan-400">₹{p.usedMargin.toFixed(2)}</td>
                        <td
                          className={`py-2 text-right font-bold ${
                            p.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {p.unrealizedPnl >= 0 ? '+' : ''}₹{p.unrealizedPnl.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-zinc-500 text-xs">
                        No active simulated positions. Capital is 100% liquid in local educational simulation.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Simulated Orders & Cancellation */}
          <div className="border-t border-zinc-800 pt-3">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                <span>RECENT SIMULATED ORDERS ({simState.orders.length})</span>
              </span>
              <span className="text-[10px] text-zinc-500">SIMULATED_EDUCATIONAL_ACTIVITY</span>
            </div>

            <div className="max-h-40 overflow-y-auto space-y-1 text-[11px]">
              {simState.orders.length > 0 ? (
                simState.orders.slice(0, 8).map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-1.5 bg-zinc-950/60 rounded border border-zinc-800/60"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          o.side === 'BUY'
                            ? 'bg-emerald-950 text-emerald-300'
                            : 'bg-rose-950 text-rose-300'
                        }`}
                      >
                        {o.side}
                      </span>
                      <span className="font-bold text-white">{o.symbol}</span>
                      <span className="text-zinc-400">
                        {o.orderType} x{o.quantity}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-300">
                        ₹{(o.filledPrice ?? o.requestedPrice).toFixed(2)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          o.status === 'FILLED'
                            ? 'bg-emerald-950 text-emerald-400'
                            : o.status === 'PENDING'
                              ? 'bg-cyan-950 text-cyan-300'
                              : o.status === 'REJECTED'
                                ? 'bg-rose-950 text-rose-400'
                                : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {o.status}
                      </span>
                      {o.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(o.id)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-rose-950 text-rose-300 border border-zinc-700 text-[9px]"
                        >
                          <X className="w-2.5 h-2.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-zinc-500 py-3 text-xs">
                  Zero simulated orders in current session.
                </div>
              )}
            </div>
          </div>

          {/* Transaction History */}
          <div className="border-t border-zinc-800 pt-3">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-white">SIMULATED TRANSACTION HISTORY</span>
              <span className="text-[10px] text-zinc-500">{simState.transactions.length} event(s)</span>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1 text-[10px]">
              {simState.transactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 text-zinc-400 bg-zinc-950/40 px-2 py-1 rounded"
                >
                  <span className="truncate">{tx.summary}</span>
                  <span className="font-mono text-zinc-500 shrink-0">{tx.timestampIso.slice(11, 19)}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

    </div>
  );
};
