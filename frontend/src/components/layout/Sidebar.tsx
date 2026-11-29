import React from 'react';
import {
  LayoutDashboard, CandlestickChart, Layers, Brain, FlaskConical,
  PlayCircle, ShieldCheck, History, Newspaper, BookOpen,
  Activity, Lock
} from 'lucide-react';

export type PageId =
  | 'overview'
  | 'dashboard'
  | 'nifty_chart'
  | 'charts'
  | 'nifty_options'
  | 'ai_intelligence'
  | 'agent_monitor'
  | 'strategy_research'
  | 'strategy_lab'
  | 'paper_trading'
  | 'risk_management'
  | 'risk_center'
  | 'historical_backtest'
  | 'backtesting'
  | 'news_intelligence'
  | 'news'
  | 'trade_journal'
  | 'journal'
  | 'system_health'
  | 'providers'
  | 'notifications'
  | 'settings';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  unreadCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, unreadCount = 0 }) => {
  // Canonical 11 Navigation Items
  const navItems = [
    {
      id: 'overview' as PageId,
      canonicalMatch: ['overview', 'dashboard'],
      label: '1. Overview',
      subtitle: 'NIFTY Workstation',
      icon: LayoutDashboard,
      badge: 'MAIN',
    },
    {
      id: 'nifty_chart' as PageId,
      canonicalMatch: ['nifty_chart', 'charts'],
      label: '2. NIFTY Chart',
      subtitle: 'Candlestick & Technicals',
      icon: CandlestickChart,
    },
    {
      id: 'nifty_options' as PageId,
      canonicalMatch: ['nifty_options'],
      label: '3. NIFTY Option Chain',
      subtitle: 'CE / PE Contracts',
      icon: Layers,
      badge: 'NIFTY',
    },
    {
      id: 'ai_intelligence' as PageId,
      canonicalMatch: ['ai_intelligence', 'agent_monitor'],
      label: '4. AI Intelligence',
      subtitle: '10 Agents & Supervisor',
      icon: Brain,
    },
    {
      id: 'strategy_research' as PageId,
      canonicalMatch: ['strategy_research', 'strategy_lab'],
      label: '5. Strategy Research',
      subtitle: 'Payoff & Greek Modeling',
      icon: FlaskConical,
    },
    {
      id: 'paper_trading' as PageId,
      canonicalMatch: ['paper_trading'],
      label: '6. Paper Trading',
      subtitle: 'Simulated Execution',
      icon: PlayCircle,
      badge: 'SIM',
    },
    {
      id: 'risk_management' as PageId,
      canonicalMatch: ['risk_management', 'risk_center'],
      label: '7. Risk Management',
      subtitle: '15 Pre-Trade Gates',
      icon: ShieldCheck,
      badge: 'VETO',
    },
    {
      id: 'historical_backtest' as PageId,
      canonicalMatch: ['historical_backtest', 'backtesting'],
      label: '8. Historical Backtesting',
      subtitle: 'Walk-Forward Engine',
      icon: History,
    },
    {
      id: 'news_intelligence' as PageId,
      canonicalMatch: ['news_intelligence', 'news'],
      label: '9. News Intelligence',
      subtitle: 'Sentiment & Macro Impact',
      icon: Newspaper,
    },
    {
      id: 'trade_journal' as PageId,
      canonicalMatch: ['trade_journal', 'journal'],
      label: '10. Trade Journal',
      subtitle: 'Audit Log & Analytics',
      icon: BookOpen,
    },
    {
      id: 'system_health' as PageId,
      canonicalMatch: ['system_health', 'providers', 'notifications', 'settings'],
      label: '11. System Health',
      subtitle: 'Telemetry & Subsystems',
      icon: Activity,
    },
  ];

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col justify-between select-none h-full overflow-y-auto">
      <div className="py-3">
        {/* Navigation Section Header */}
        <div className="px-4 py-1.5 flex items-center justify-between text-[10px] font-mono font-bold tracking-wider text-slate-500 uppercase">
          <span>NAVIGATION</span>
          <span className="text-cyan-400">11 PANELS</span>
        </div>

        <nav className="mt-1 space-y-1 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.canonicalMatch.includes(activePage);

            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition-all font-mono group text-left ${
                  isActive
                    ? 'bg-indigo-600/20 text-white border border-indigo-500/40 shadow-sm shadow-indigo-950'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`p-1.5 rounded-md ${
                    isActive ? 'bg-indigo-500/20 text-cyan-400' : 'bg-slate-900 text-slate-500 group-hover:text-slate-300'
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className={`font-semibold tracking-wide ${isActive ? 'text-white' : 'text-slate-300'}`}>
                      {item.label}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                {item.badge && (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded tracking-wider ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'bg-slate-800 text-slate-400'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Safety & Operational Mode Footer */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950 font-mono text-xs">
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-semibold uppercase">MODE</span>
            <span className="text-[10px] font-bold text-cyan-400 bg-cyan-950/60 px-1.5 py-0.2 rounded border border-cyan-800/40">
              PAPER TRADING
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-semibold uppercase">UNIVERSE</span>
            <span className="text-[10px] font-bold text-emerald-400">
              NIFTY 50 CE/PE
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-semibold uppercase">LIVE ROUTING</span>
            <span className="text-[10px] font-bold text-rose-400 flex items-center gap-1">
              <Lock className="w-2.5 h-2.5" /> LOCKED FALSE
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
