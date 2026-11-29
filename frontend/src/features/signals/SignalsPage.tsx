import React, { useState } from 'react';
import { Cpu, ShieldCheck, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { AIDecision } from '../../types';

interface SignalsPageProps {
  decisions: AIDecision[];
  onSelectSymbol: (sym: string) => void;
  onTradeSignal: (symbol: string, side: 'BUY' | 'SELL') => void;
}

export const SignalsPage: React.FC<SignalsPageProps> = ({
  decisions,
  onSelectSymbol,
  onTradeSignal
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'buy' | 'sell'>('all');

  const filtered = decisions.filter(d => {
    if (activeTab === 'buy') return d.action === 'BUY';
    if (activeTab === 'sell') return d.action === 'SELL';
    return true;
  });

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <Cpu className="w-5 h-5 text-brand" />
            <span>AI MULTI-SIGNAL DECISION HUB</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">
            Weighted Consensus: Technicals 35% | Regime 20% | News 15% | Social 10% | Volume 10% | Strategy 10%
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center space-x-1 bg-background-card p-1 rounded border border-background-border text-xs font-mono">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1 rounded ${activeTab === 'all' ? 'bg-brand text-black font-bold' : 'text-terminal-muted hover:text-white'}`}
          >
            ALL SIGNALS ({decisions.length})
          </button>
          <button
            onClick={() => setActiveTab('buy')}
            className={`px-3 py-1 rounded ${activeTab === 'buy' ? 'bg-brand text-black font-bold' : 'text-terminal-muted hover:text-white'}`}
          >
            BUY CANDIDATES
          </button>
          <button
            onClick={() => setActiveTab('sell')}
            className={`px-3 py-1 rounded ${activeTab === 'sell' ? 'bg-red-600 text-white font-bold' : 'text-terminal-muted hover:text-white'}`}
          >
            SELL CANDIDATES
          </button>
        </div>
      </div>

      {/* Signal Cards */}
      <div className="space-y-4">
        {filtered.map((dec) => (
          <div key={dec.symbol} className="bg-background-card border border-background-border rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-background-border pb-3">
              <div className="flex items-center space-x-3">
                <span className="text-lg font-mono font-bold text-terminal-text">{dec.symbol}</span>
                <span className={`px-2.5 py-0.5 rounded text-xs font-mono font-bold ${
                  dec.action === 'BUY' ? 'bg-brand/20 text-brand border border-brand/40' :
                  dec.action === 'SELL' ? 'bg-red-500/20 text-red-400 border border-red-500/40' :
                  'bg-background text-terminal-dim'
                }`}>
                  {dec.action}
                </span>
                <span className="text-xs font-mono text-terminal-dim">Confidence: {Math.round(dec.confidence * 100)}%</span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => onSelectSymbol(dec.symbol)}
                  className="px-3 py-1 rounded bg-background border border-background-border text-xs font-mono hover:border-brand text-terminal-text"
                >
                  Inspect Chart
                </button>
                {dec.action in ['BUY', 'SELL'] && (
                  <button
                    onClick={() => onTradeSignal(dec.symbol, dec.action as 'BUY' | 'SELL')}
                    className="px-3 py-1 rounded bg-brand text-black font-mono font-bold text-xs hover:bg-brand-hover shadow"
                  >
                    Execute Paper Order
                  </button>
                )}
              </div>
            </div>

            {/* Target & Parameters */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 bg-background p-3 rounded border border-background-border font-mono text-xs">
              <div>
                <span className="text-[10px] text-terminal-dim block">ENTRY PRICE</span>
                <span className="font-bold text-terminal-text">₹{dec.suggested_entry.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] text-terminal-dim block">STOP LOSS</span>
                <span className="font-bold text-bearish">₹{dec.stop_loss.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] text-terminal-dim block">TARGET PRICE</span>
                <span className="font-bold text-bullish">₹{dec.target_price.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] text-terminal-dim block">RISK / REWARD</span>
                <span className="font-bold text-terminal-text">1:{dec.risk_reward_ratio.toFixed(1)}</span>
              </div>
              <div>
                <span className="text-[10px] text-terminal-dim block">RECOMMENDED QTY</span>
                <span className="font-bold text-brand">{dec.position_size_recommendation} shares</span>
              </div>
            </div>

            {/* Multi-Agent Rationale */}
            <div className="text-xs text-terminal-muted leading-relaxed font-sans bg-background-secondary/60 p-3 rounded border border-background-border/50">
              <strong className="text-terminal-text font-mono block mb-1">AI EXPLAINABILITY AGENT RATIONALE:</strong>
              {dec.reasoning_summary}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
