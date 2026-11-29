import React, { useState } from 'react';
import { Settings, Shield, User, Globe, AlertTriangle } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const [theme, setTheme] = useState('dark');
  const [currency, setCurrency] = useState('INR');
  const [autoRiskHalt, setAutoRiskHalt] = useState(true);
  const [maxDailyLoss, setMaxDailyLoss] = useState(2.0);
  const [saved, setSaved] = useState(false);

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto font-mono text-xs">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-terminal-text flex items-center space-x-2">
            <Settings className="w-5 h-5 text-brand" />
            <span>PLATFORM SETTINGS & PREFERENCES</span>
          </h1>
          <p className="text-xs text-terminal-dim">System configuration, risk thresholds, and compliance parameters</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Risk Thresholds */}
        <div className="bg-background-card border border-background-border rounded p-4 space-y-3">
          <div className="border-b border-background-border pb-2">
            <span className="font-bold text-sm text-terminal-text">DEFAULT RISK THRESHOLDS</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-terminal-dim mb-1">MAX DAILY DRAWDOWN CIRCUIT BREAKER (%)</label>
              <input
                type="number"
                step="0.1"
                value={maxDailyLoss}
                onChange={(e) => setMaxDailyLoss(parseFloat(e.target.value) || 2.0)}
                className="w-full bg-background border border-background-border rounded p-2 text-terminal-text"
              />
            </div>

            <div className="flex items-center justify-between p-2.5 bg-background rounded border border-background-border">
              <div>
                <span className="text-terminal-text font-bold block">AUTOMATIC RISK HALT</span>
                <span className="text-terminal-dim text-[10px]">Freeze trading if daily loss limit is breached</span>
              </div>
              <input
                type="checkbox"
                checked={autoRiskHalt}
                onChange={(e) => setAutoRiskHalt(e.target.checked)}
                className="w-4 h-4 accent-brand"
              />
            </div>
          </div>
        </div>

        {/* Legal & Regulatory Compliance */}
        <div className="bg-background-card border border-background-border rounded p-4 space-y-3">
          <div className="border-b border-background-border pb-2">
            <span className="font-bold text-sm text-terminal-text">REGULATORY & SEBI DISCLAIMERS</span>
          </div>

          <p className="text-terminal-dim font-sans text-xs leading-relaxed">
            NEXTRADE AI is an algorithmic research and autonomous execution platform. Trading in equities, futures, and options involves substantial capital risk. AI generated signals represent probabilistic quantitative research parameters and are not guaranteed investment advice.
          </p>

          <div className="p-2.5 bg-background rounded border border-background-border space-y-1 text-[11px] text-terminal-muted">
            <div className="flex justify-between">
              <span>Jurisdiction:</span>
              <span className="text-terminal-text">Republic of India</span>
            </div>
            <div className="flex justify-between">
              <span>Exchanges:</span>
              <span className="text-terminal-text">NSE / BSE</span>
            </div>
            <div className="flex justify-between">
              <span>Execution Engine:</span>
              <span className="text-brand font-bold">Paper Simulator (Active)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
