import React, { useState } from 'react';
import { Bell, ShieldAlert, Cpu, CheckCircle2, AlertTriangle, Send } from 'lucide-react';

export const NotificationsPage: React.FC = () => {
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [saved, setSaved] = useState(false);

  const notifications = [
    { id: 1, type: 'SIGNAL', title: 'AI Signal Generated: RELIANCE (BUY)', time: '10:45 AM', read: false },
    { id: 2, type: 'RISK', title: 'Risk Verification Passed: Position Size within 1.0% limit', time: '10:44 AM', read: true },
    { id: 3, type: 'NEWS', title: 'RBI Monetary Policy: Status Quo Maintained on Repo Rate', time: '10:00 AM', read: true },
    { id: 4, type: 'TRADE', title: 'Paper Order Executed: BUY 10 RELIANCE @ ₹2,980.00', time: '09:45 AM', read: true },
  ];

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-mono text-terminal-text flex items-center space-x-2">
            <Bell className="w-5 h-5 text-brand" />
            <span>ALERTS & NOTIFICATION CENTER</span>
          </h1>
          <p className="text-xs text-terminal-dim font-mono">
            Configurable alert channels: In-app, Telegram Bot, and Webhooks
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Recent Notifications List */}
        <div className="bg-background-card border border-background-border rounded p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-background-border pb-2">
            <span className="text-xs font-mono font-bold text-terminal-text">IN-APP NOTIFICATION STREAM</span>
            <span className="text-[10px] font-mono text-brand">Real-time</span>
          </div>

          <div className="space-y-2">
            {notifications.map((n) => (
              <div key={n.id} className="p-3 bg-background rounded border border-background-border space-y-1 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                    n.type === 'SIGNAL' ? 'bg-brand/10 text-brand' :
                    n.type === 'RISK' ? 'bg-amber-500/10 text-amber-400' :
                    'bg-background-card text-terminal-dim'
                  }`}>
                    {n.type}
                  </span>
                  <span className="text-[10px] text-terminal-dim">{n.time}</span>
                </div>
                <div className="text-terminal-text font-semibold">{n.title}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Integration Settings */}
        <div className="bg-background-card border border-background-border rounded p-4 space-y-4 font-mono text-xs">
          <div className="border-b border-background-border pb-2">
            <span className="font-bold text-terminal-text text-sm">EXTERNAL CHANNELS & TELEGRAM BOT</span>
            <p className="text-[11px] text-terminal-dim font-sans mt-0.5">
              Receive high-priority signals, risk trips, and trade fills on your mobile device.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-terminal-dim text-[11px] mb-1">TELEGRAM BOT TOKEN</label>
              <input
                type="password"
                placeholder="123456789:ABCdefGhIJKlmNoPQRstuvWxyz"
                value={telegramToken}
                onChange={(e) => setTelegramToken(e.target.value)}
                className="w-full bg-background border border-background-border rounded p-2 text-terminal-text"
              />
            </div>

            <div>
              <label className="block text-terminal-dim text-[11px] mb-1">TELEGRAM CHAT ID</label>
              <input
                type="text"
                placeholder="e.g. 987654321"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                className="w-full bg-background border border-background-border rounded p-2 text-terminal-text"
              />
            </div>

            <div>
              <label className="block text-terminal-dim text-[11px] mb-1">CUSTOM WEBHOOK URL</label>
              <input
                type="url"
                placeholder="https://your-domain.com/trading-alerts"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="w-full bg-background border border-background-border rounded p-2 text-terminal-text"
              />
            </div>

            {saved && (
              <div className="p-2 bg-brand/10 border border-brand/30 text-brand rounded text-xs">
                Notification preferences saved securely.
              </div>
            )}

            <button
              onClick={() => setSaved(true)}
              className="w-full py-2 bg-brand text-black font-bold text-xs rounded hover:bg-brand-hover shadow"
            >
              SAVE NOTIFICATION PREFERENCES
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
