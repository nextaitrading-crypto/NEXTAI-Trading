import React from 'react';
import { Cpu, ShieldCheck, AlertTriangle, TrendingUp, TrendingDown, CheckCircle2, Info } from 'lucide-react';
import { TechnicalSummary, AIDecision } from '../../types';
import { formatCurrencyInr, formatFiniteNumber, isFiniteNumber } from '../../lib/numberFormat';

interface AIChartAnalysisPanelProps {
  technical: TechnicalSummary | null;
  decision: AIDecision | null;
  symbol: string;
  timeframe: string;
}

export const AIChartAnalysisPanel: React.FC<AIChartAnalysisPanelProps> = ({
  technical,
  decision,
  symbol,
  timeframe
}) => {
  if (!technical) {
    return (
      <div className="bg-background-card border border-background-border rounded p-4 font-mono text-xs text-terminal-dim">
        Generating multi-agent technical synthesis for {symbol}...
      </div>
    );
  }

  const ind = technical.indicators || {};
  const overallSignal = String(technical.overall_signal || 'NEUTRAL');
  const trendClass = String(technical.trend_classification || 'NEUTRAL');
  const momentumClass = String(technical.momentum_classification || 'NEUTRAL');
  const volClass = String(technical.volatility_classification || 'NORMAL');

  const isBull = overallSignal.includes('BUY');
  const isBear = overallSignal.includes('SELL');

  // Supporting & Conflicting Evidence
  const bullishEvidence: string[] = [];
  const bearishEvidence: string[] = [];

  if (trendClass.includes('BULLISH')) bullishEvidence.push(`Trend aligned bullish (${trendClass})`);
  if (trendClass.includes('BEARISH')) bearishEvidence.push(`Trend aligned bearish (${trendClass})`);

  if (isFiniteNumber(ind.rsi)) {
    if (ind.rsi > 55) bullishEvidence.push(`RSI (${ind.rsi.toFixed(1)}) indicates sustained buying momentum`);
    if (ind.rsi < 45) bearishEvidence.push(`RSI (${ind.rsi.toFixed(1)}) indicates weakness / distribution`);
    if (ind.rsi >= 75) bearishEvidence.push(`RSI (${ind.rsi.toFixed(1)}) is severely overbought (reversal risk)`);
    if (ind.rsi <= 25) bullishEvidence.push(`RSI (${ind.rsi.toFixed(1)}) is oversold (mean-reversion potential)`);
  }

  if (isFiniteNumber(ind.vwap) && isFiniteNumber(technical.current_price)) {
    if (technical.current_price > ind.vwap) bullishEvidence.push(`Price is trading above institutional VWAP (₹${ind.vwap.toFixed(2)})`);
    if (technical.current_price < ind.vwap) bearishEvidence.push(`Price is trading below institutional VWAP (₹${ind.vwap.toFixed(2)})`);
  }

  if (ind.supertrend_direction === 1) bullishEvidence.push(`Supertrend (10, 3.0) confirmed bullish trail (${formatCurrencyInr(ind.supertrend, 2)})`);
  if (ind.supertrend_direction === -1) bearishEvidence.push(`Supertrend (10, 3.0) confirmed bearish resistance (${formatCurrencyInr(ind.supertrend, 2)})`);

  if (isFiniteNumber(ind.macd_hist)) {
    if (ind.macd_hist > 0) bullishEvidence.push(`MACD histogram positive expansion (+${ind.macd_hist.toFixed(2)})`);
    if (ind.macd_hist < 0) bearishEvidence.push(`MACD histogram negative divergence (${ind.macd_hist.toFixed(2)})`);
  }

  return (
    <div className="bg-background-card border border-background-border rounded p-4 space-y-4 font-mono text-xs">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-background-border pb-2.5">
        <div className="flex items-center space-x-2">
          <Cpu className="w-4 h-4 text-brand" />
          <h3 className="font-bold text-sm text-terminal-text">
            AI MULTI-AGENT CHART SYNTHESIS
          </h3>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-[10px] text-terminal-dim">Confidence:</span>
          <span className="text-brand font-bold">{formatFiniteNumber(technical.signal_strength, 0, 'N/A')}%</span>
        </div>
      </div>

      {/* Regimes & Classifications */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div className="bg-background p-2 rounded border border-background-border">
          <span className="text-terminal-dim block text-[10px]">TREND REGIME</span>
          <span className={`font-bold ${trendClass.includes('BULLISH') ? 'text-bullish' : (trendClass.includes('BEARISH') ? 'text-bearish' : 'text-terminal-muted')}`}>
            {trendClass}
          </span>
        </div>

        <div className="bg-background p-2 rounded border border-background-border">
          <span className="text-terminal-dim block text-[10px]">MOMENTUM</span>
          <span className={`font-bold ${momentumClass.includes('BULLISH') ? 'text-bullish' : (momentumClass.includes('BEARISH') ? 'text-bearish' : 'text-terminal-muted')}`}>
            {momentumClass}
          </span>
        </div>

        <div className="bg-background p-2 rounded border border-background-border">
          <span className="text-terminal-dim block text-[10px]">VOLATILITY</span>
          <span className="font-bold text-amber-400">
            {volClass}
          </span>
        </div>

        <div className="bg-background p-2 rounded border border-background-border">
          <span className="text-terminal-dim block text-[10px]">VOLUME FLOW</span>
          <span className="font-bold text-terminal-text">
            {technical.volume_classification || 'NORMAL'}
          </span>
        </div>
      </div>

      {/* Synthesis Verdict */}
      <div className="p-3 bg-background rounded border border-background-border flex items-center justify-between">
        <div>
          <span className="text-[10px] text-terminal-dim block uppercase">Consensus Recommendation</span>
          <span className={`text-base font-bold ${isBull ? 'text-bullish' : (isBear ? 'text-bearish' : 'text-terminal-muted')}`}>
            {overallSignal}
          </span>
        </div>

        {decision && (
          <div className="text-right text-[11px]">
            <span className="text-terminal-dim block">SUGGESTED SL / TARGET</span>
            <span className="text-bearish font-bold">SL: {formatCurrencyInr(decision.stop_loss, 2)}</span>
            <span className="text-terminal-dim mx-1">|</span>
            <span className="text-bullish font-bold">TP: {formatCurrencyInr(decision.target_price, 2)}</span>
          </div>
        )}
      </div>

      {/* Supporting vs Conflicting Evidence */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
        {/* Bullish Drivers */}
        <div className="bg-background/80 p-3 rounded border border-bullish/20 space-y-1.5">
          <div className="flex items-center space-x-1.5 text-bullish font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>SUPPORTING EVIDENCE ({bullishEvidence.length})</span>
          </div>
          <ul className="space-y-1 text-terminal-muted font-sans">
            {bullishEvidence.map((e, idx) => (
              <li key={idx} className="flex items-start space-x-1.5">
                <span className="text-bullish font-mono">•</span>
                <span>{e}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bearish / Conflicting Risks */}
        <div className="bg-background/80 p-3 rounded border border-bearish/20 space-y-1.5">
          <div className="flex items-center space-x-1.5 text-bearish font-bold">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>CONFLICTING / RISK FACTORS ({bearishEvidence.length})</span>
          </div>
          <ul className="space-y-1 text-terminal-muted font-sans">
            {bearishEvidence.map((e, idx) => (
              <li key={idx} className="flex items-start space-x-1.5">
                <span className="text-bearish font-mono">•</span>
                <span>{e}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Audit & Legal Disclaimer */}
      <div className="flex items-start space-x-2 text-[10px] text-terminal-dim font-sans border-t border-background-border/50 pt-2">
        <Info className="w-3.5 h-3.5 text-terminal-dim shrink-0 mt-0.5" />
        <span>
          <strong>Data Sovereignty & Security Notice:</strong> AI analysis is computed by NEXTRADE AI using authorized broker and simulation data. No personal TradingView account credentials, private scripts, or scraped feeds are used in this decision engine.
        </span>
      </div>
    </div>
  );
};
