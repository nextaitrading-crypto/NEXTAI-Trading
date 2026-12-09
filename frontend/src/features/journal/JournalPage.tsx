import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import {
  paperSimulationService,
  type PaperSimulationState,
} from '../../services/paperSimulationService';

interface JournalPageProps {
  journal: any[];
}

export const JournalPage: React.FC<JournalPageProps> = ({ journal }) => {
  const [simState, setSimState] = useState<PaperSimulationState>(() =>
    paperSimulationService.getState()
  );

  useEffect(() => {
    return paperSimulationService.subscribe(setSimState);
  }, []);

  const totalEntries = simState.transactions.length + journal.length;

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <BookOpen className="w-5 h-5 text-brand" />
            <span>INSTITUTIONAL TRADE JOURNAL & AUDIT ARCHIVE</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">
            Immutable simulated ledger audit log, order lifecycle rationales, and reset history
          </p>
        </div>
        <span className="px-2.5 py-1 rounded text-[10px] font-mono bg-amber-950/60 text-amber-300 border border-amber-500/40">
          SIMULATED_EDUCATIONAL_ACTIVITY · {simState.syncMode}
        </span>
      </div>

      {/* Unified Simulation Balance Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="bg-background-card border border-background-border rounded p-3">
          <div className="text-[10px] text-terminal-dim">INITIAL CAPITAL</div>
          <div className="text-sm font-bold text-white mt-0.5">₹{simState.initialCapital.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-background-card border border-background-border rounded p-3">
          <div className="text-[10px] text-terminal-dim">AVAILABLE CASH</div>
          <div className="text-sm font-bold text-emerald-400 mt-0.5">₹{simState.availableCash.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
        </div>
        <div className="bg-background-card border border-background-border rounded p-3">
          <div className="text-[10px] text-terminal-dim">REALISED P&amp;L</div>
          <div className={`text-sm font-bold mt-0.5 ${simState.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {simState.realizedPnl >= 0 ? '+' : ''}₹{simState.realizedPnl.toFixed(2)}
          </div>
        </div>
        <div className="bg-background-card border border-background-border rounded p-3">
          <div className="text-[10px] text-terminal-dim">SIMULATED ORDERS</div>
          <div className="text-sm font-bold text-cyan-400 mt-0.5">{simState.orders.length}</div>
        </div>
      </div>

      <div className="bg-background-card border border-background-border rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-background-border flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold text-terminal-text">
            EXECUTED TRADES & LEDGER LOG ({totalEntries})
          </span>
          <span className="text-[10px] font-mono text-terminal-dim">Unified Paper Simulation Source of Truth</span>
        </div>

        {totalEntries === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-terminal-dim">
            Trade journal is currently empty. Executed simulated orders, cancellations, risk vetoes, and resets will automatically log here.
          </div>
        ) : (
          <div className="divide-y divide-background-border/60 text-xs font-mono">
            {simState.transactions.map((tx) => (
              <div key={tx.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      tx.type === 'ORDER_FILLED'
                        ? 'bg-emerald-950/60 text-emerald-300'
                        : tx.type === 'ORDER_REJECTED'
                          ? 'bg-rose-950/60 text-rose-300'
                          : 'bg-slate-800 text-cyan-300'
                    }`}>
                      {tx.type}
                    </span>
                    <span className="font-bold text-white">{tx.symbol}</span>
                  </div>
                  <p className="text-terminal-muted">{tx.summary}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-bold ${tx.cashDelta >= 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {tx.cashDelta >= 0 ? '+' : ''}₹{tx.cashDelta.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-terminal-dim">{tx.timestampIso}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
