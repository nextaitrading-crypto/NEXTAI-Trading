import React from 'react';
import { BookOpen, Calendar, Tag, ShieldCheck } from 'lucide-react';

interface JournalPageProps {
  journal: any[];
}

export const JournalPage: React.FC<JournalPageProps> = ({ journal }) => {
  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <BookOpen className="w-5 h-5 text-brand" />
            <span>INSTITUTIONAL TRADE JOURNAL & AUDIT ARCHIVE</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">
            Immutable post-trade analysis, AI rationale notes, slippage audits, and tax deductions
          </p>
        </div>
      </div>

      <div className="bg-background-card border border-background-border rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-background-border flex items-center justify-between">
          <span className="text-xs font-mono font-bold text-terminal-text">
            EXECUTED TRADES LOG ({journal.length})
          </span>
          <span className="text-[10px] font-mono text-terminal-dim">SEBI & Exchange Audit Compliant</span>
        </div>

        {journal.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-terminal-dim">
            Trade journal is currently empty. Executed paper orders and closed trades will automatically log detailed post-trade rationales here.
          </div>
        ) : (
          <div className="divide-y divide-background-border">
            {journal.map((t) => (
              <div key={t.trade_id} className="p-4 space-y-2 hover:bg-background-hover transition-colors font-mono text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-terminal-text text-sm">{t.symbol}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      t.side === 'BUY' ? 'bg-brand/10 text-brand' : 'bg-red-500/10 text-red-400'
                    }`}>
                      {t.side}
                    </span>
                    <span className="text-terminal-dim">Qty: {t.quantity}</span>
                    <span className="text-terminal-dim">@ ₹{t.price?.toFixed(2)}</span>
                  </div>

                  <div className="flex items-center space-x-3">
                    <span className="text-terminal-dim">Fees & STT: ₹{t.fees?.toFixed(2) || '0.00'}</span>
                    <span className={`font-bold text-sm ${t.realized_pnl >= 0 ? 'text-bullish' : 'text-bearish'}`}>
                      {t.realized_pnl >= 0 ? '+' : ''}₹{t.realized_pnl?.toFixed(2)}
                    </span>
                  </div>
                </div>

                {t.ai_rationale && (
                  <div className="bg-background p-2.5 rounded border border-background-border text-[11px] text-terminal-muted font-sans">
                    <strong className="font-mono text-terminal-text text-[10px] block mb-0.5">POST-TRADE RATIONALE:</strong>
                    {t.ai_rationale}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
