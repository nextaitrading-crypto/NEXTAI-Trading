import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, X, CheckCircle2 } from 'lucide-react';
import { RiskStatus } from '../../types';

interface KillSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  riskStatus: RiskStatus | null;
  onToggleKillSwitch: (active: boolean, reason: string) => Promise<void>;
}

export const KillSwitchModal: React.FC<KillSwitchModalProps> = ({
  isOpen,
  onClose,
  riskStatus,
  onToggleKillSwitch
}) => {
  const [reason, setReason] = useState('Manual emergency circuit breaker triggered by trader.');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const isActive = riskStatus?.kill_switch_active ?? false;

  const handleAction = async () => {
    setLoading(true);
    try {
      await onToggleKillSwitch(!isActive, reason);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-background-card border-2 border-red-500/80 rounded-lg max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-red-950/60 border-b border-red-500/40 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-red-600/20 border border-red-500 flex items-center justify-center text-red-400">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-wide font-mono">
                {isActive ? 'TRADING CIRCUIT BREAKER IS ACTIVE' : 'EMERGENCY KILL SWITCH'}
              </h2>
              <p className="text-xs text-red-300 font-mono">DETERMINISTIC CAPITAL PRESERVATION PROTOCOL</p>
            </div>
          </div>
          <button onClick={onClose} className="text-terminal-dim hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="bg-background border border-background-border rounded p-3 text-xs space-y-2 font-mono text-terminal-muted">
            <div className="flex items-center text-amber-400 space-x-1.5 font-bold">
              <AlertTriangle className="w-4 h-4" />
              <span>NON-NEGOTIABLE SAFETY ACTIONS:</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-terminal-dim">
              <li>Instantly freezes automated order routing across all AI agents.</li>
              <li>Rejects all incoming Buy and Sell paper orders immediately.</li>
              <li>Cancels pending unfulfilled bracket orders in queue.</li>
              <li>Logs permanent timestamped audit incident.</li>
            </ul>
          </div>

          <div>
            <label className="block text-xs font-mono text-terminal-muted mb-1">
              Incident Reason / Log Note:
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-background border border-background-border rounded px-3 py-2 text-xs text-terminal-text focus:outline-none focus:border-red-500 font-mono"
            />
          </div>

          {!isActive && (
            <div>
              <label className="block text-xs font-mono text-terminal-muted mb-1">
                Type <span className="text-red-400 font-bold">CONFIRM_STOP</span> to execute:
              </label>
              <input
                type="text"
                placeholder="CONFIRM_STOP"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                className="w-full bg-background border border-background-border rounded px-3 py-2 text-xs text-terminal-text focus:outline-none focus:border-red-500 font-mono uppercase"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-background-secondary border-t border-background-border flex items-center justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded text-xs font-mono text-terminal-muted hover:bg-background-hover hover:text-white"
          >
            Cancel
          </button>

          {isActive ? (
            <button
              onClick={handleAction}
              disabled={loading}
              className="px-5 py-2 rounded bg-brand text-black font-mono font-bold text-xs hover:bg-brand-hover shadow-lg transition-all"
            >
              {loading ? 'Resuming...' : 'DISENGAGE & RESUME TRADING'}
            </button>
          ) : (
            <button
              onClick={handleAction}
              disabled={loading || confirmText !== 'CONFIRM_STOP'}
              className="px-5 py-2 rounded bg-red-600 text-white font-mono font-bold text-xs hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-red-900/30 transition-all flex items-center space-x-2"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>{loading ? 'Halting...' : 'CONFIRM EMERGENCY HALT'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
