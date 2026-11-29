import React, { useState } from 'react';
import {
  Bell, CheckCircle2, AlertTriangle, AlertCircle, Info, X, Check
} from 'lucide-react';
import { WorkstationNotification } from '../../types';

interface NotificationsDrawerProps {
  notifications: WorkstationNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onClose,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  const filtered = notifications.filter((n) => {
    if (filterCategory === 'ALL') return true;
    return n.category.toUpperCase() === filterCategory;
  });

  const getSeverityIcon = (sev: string) => {
    switch (sev.toUpperCase()) {
      case 'CRITICAL':
      case 'ERROR':
        return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'WARNING':
        return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-indigo-400 shrink-0" />;
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900 border-l border-slate-800 shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-indigo-400" />
          <h3 className="text-sm font-bold text-white">Workstation Notifications</h3>
          <span className="text-[10px] font-mono bg-indigo-950 text-indigo-300 px-1.5 py-0.5 rounded border border-indigo-800">
            {notifications.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onMarkAllRead}
            title="Mark all as read"
            className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded text-xs transition"
          >
            <Check className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-3 py-2 border-b border-slate-800 flex gap-1 overflow-x-auto text-xs bg-slate-950/40">
        {['ALL', 'SYSTEM', 'RISK', 'EXECUTION', 'DATA'].map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCategory(cat)}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
              filterCategory === cat
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Notification List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80 p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No notifications in this category.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.notification_id}
              className={`p-3 rounded-lg transition ${
                n.is_read ? 'bg-slate-900/60 opacity-70' : 'bg-slate-850 border border-slate-750'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {getSeverityIcon(n.severity)}
                  <span className="text-xs font-bold text-white">{n.title}</span>
                </div>
                {!n.is_read && (
                  <button
                    onClick={() => onMarkRead(n.notification_id)}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300"
                  >
                    Mark Read
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{n.message}</p>
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2 font-mono">
                <span>{n.source_subsystem}</span>
                <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
