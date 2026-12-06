import React, { useEffect } from 'react';
import {
  LayoutDashboard, CandlestickChart, Layers, Brain, FlaskConical,
  PlayCircle, ShieldCheck, History, Newspaper, BookOpen,
  Activity, Lock, ChevronLeft, ChevronRight, X, Briefcase, Sparkles, Compass, Bot
} from 'lucide-react';

export type PageId =
  | 'overview'
  | 'dashboard'
  | 'portfolio'
  | 'nifty_chart'
  | 'charts'
  | 'nifty_options'
  | 'ai_intelligence'
  | 'agent_monitor'
  | 'research_insights'
  | 'research_intelligence'
  | 'research_assistant'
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
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface NavGroup {
  title: string;
  items: {
    id: PageId;
    canonicalMatch: PageId[];
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Workstation',
    items: [
      {
        id: 'overview',
        canonicalMatch: ['overview', 'dashboard'],
        label: 'Overview',
        subtitle: 'NIFTY Workstation',
        icon: LayoutDashboard,
        badge: 'MAIN',
      },
      {
        id: 'portfolio',
        canonicalMatch: ['portfolio'],
        label: 'Portfolio Intelligence',
        subtitle: 'Allocation & Attribution',
        icon: Briefcase,
      },
      {
        id: 'paper_trading',
        canonicalMatch: ['paper_trading'],
        label: 'Paper Trading',
        subtitle: 'Simulated Execution',
        icon: PlayCircle,
        badge: 'SIM',
      },
    ],
  },
  {
    title: 'Markets & Charts',
    items: [
      {
        id: 'nifty_chart',
        canonicalMatch: ['nifty_chart', 'charts'],
        label: 'NIFTY Chart',
        subtitle: 'Candlestick & Technicals',
        icon: CandlestickChart,
      },
      {
        id: 'nifty_options',
        canonicalMatch: ['nifty_options'],
        label: 'NIFTY Option Chain',
        subtitle: 'CE / PE Contracts',
        icon: Layers,
        badge: 'NIFTY',
      },
    ],
  },
  {
    title: 'AI & Research',
    items: [
      {
        id: 'ai_intelligence',
        canonicalMatch: ['ai_intelligence', 'agent_monitor'],
        label: 'AI Intelligence',
        subtitle: '10 Agents & Supervisor',
        icon: Brain,
      },
      {
        id: 'research_insights',
        canonicalMatch: ['research_insights'],
        label: 'Research & Insights',
        subtitle: 'Market, Vol & AI Reports',
        icon: Sparkles,
        badge: 'EDU',
      },
      {
        id: 'research_intelligence',
        canonicalMatch: ['research_intelligence'],
        label: 'Research Intelligence',
        subtitle: 'Compare, Patterns & KB',
        icon: Compass,
        badge: 'NEW',
      },
      {
        id: 'research_assistant',
        canonicalMatch: ['research_assistant'],
        label: 'AI Research Assistant',
        subtitle: 'Evidence-Based Chat',
        icon: Bot,
        badge: 'EDU',
      },
      {
        id: 'strategy_research',
        canonicalMatch: ['strategy_research', 'strategy_lab'],
        label: 'Strategy Research',
        subtitle: 'Payoff & Greek Modeling',
        icon: FlaskConical,
      },
      {
        id: 'historical_backtest',
        canonicalMatch: ['historical_backtest', 'backtesting'],
        label: 'Historical Backtesting',
        subtitle: 'Walk-Forward Engine',
        icon: History,
      },
      {
        id: 'news_intelligence',
        canonicalMatch: ['news_intelligence', 'news'],
        label: 'News Intelligence',
        subtitle: 'Global Events & Sources',
        icon: Newspaper,
        badge: 'EDU',
      },
    ],
  },
  {
    title: 'Risk & System',
    items: [
      {
        id: 'risk_management',
        canonicalMatch: ['risk_management', 'risk_center'],
        label: 'Risk Management',
        subtitle: '15 Pre-Trade Gates',
        icon: ShieldCheck,
        badge: 'VETO',
      },
      {
        id: 'trade_journal',
        canonicalMatch: ['trade_journal', 'journal'],
        label: 'Trade Journal',
        subtitle: 'Audit Log & Analytics',
        icon: BookOpen,
      },
      {
        id: 'system_health',
        canonicalMatch: ['system_health', 'providers', 'notifications', 'settings'],
        label: 'System Health',
        subtitle: 'API, DB & Providers',
        icon: Activity,
      },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  unreadCount = 0,
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    if (onCloseMobile) onCloseMobile();
  };

  const renderSidebarBody = (collapsed: boolean, mobile: boolean) => (
    <div className="flex flex-col justify-between h-full overflow-y-auto bg-slate-950 select-none">
      <div className="py-3">
        {/* Header / Collapse Toggle */}
        <div className={`px-3 pb-2 mb-1 flex items-center ${collapsed ? 'justify-center' : 'justify-between'} border-b border-slate-800/70`}>
          {!collapsed && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
                Navigation
              </span>
              <span className="text-[10px] font-mono font-semibold text-cyan-400 bg-cyan-950/50 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                11
              </span>
            </div>
          )}

          {mobile && onCloseMobile ? (
            <button
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            onToggleCollapse && (
              <button
                onClick={onToggleCollapse}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              >
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            )
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-4 px-2 pt-2">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-0.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  {group.title}
                </div>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.canonicalMatch.includes(activePage);
                const showAlertBadge = item.id === 'system_health' && unreadCount > 0;

                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    title={collapsed ? `${item.label} — ${item.subtitle}` : undefined}
                    className={`relative w-full flex items-center ${
                      collapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-2.5 py-2'
                    } rounded-lg text-xs transition-all duration-150 group text-left ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600/20 via-indigo-500/10 to-transparent text-white border border-indigo-500/40 shadow-sm shadow-indigo-950/60'
                        : 'text-slate-400 hover:bg-slate-900/90 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-cyan-400" />
                    )}

                    <div className={`flex items-center ${collapsed ? '' : 'space-x-2.5 min-w-0'}`}>
                      <div
                        className={`p-1.5 rounded-md shrink-0 transition-colors ${
                          isActive
                            ? 'bg-indigo-500/20 text-cyan-400'
                            : 'bg-slate-900 text-slate-400 group-hover:text-slate-200 group-hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {!collapsed && (
                        <div className="min-w-0">
                          <div className={`font-medium truncate ${isActive ? 'text-white' : 'text-slate-200'}`}>
                            {item.label}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      )}
                    </div>

                    {!collapsed && showAlertBadge ? (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    ) : (
                      !collapsed &&
                      item.badge && (
                        <span
                          className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded tracking-wider shrink-0 ${
                            isActive
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                              : 'bg-slate-900 text-slate-400 border border-slate-800'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Safety & Operational Mode Footer */}
      <div className="p-2.5 border-t border-slate-800/80 bg-slate-950">
        {collapsed ? (
          <div
            title="READ_ONLY_EDUCATIONAL | PAPER TRADING | LIVE ROUTING LOCKED FALSE"
            className="flex flex-col items-center justify-center py-2 rounded-lg bg-slate-900/90 border border-slate-800 text-rose-400"
          >
            <Lock className="w-4 h-4" />
            <span className="text-[9px] font-mono font-bold mt-1">SIM</span>
          </div>
        ) : (
          <div className="bg-slate-900/90 border border-slate-800/90 rounded-lg p-2.5 space-y-1.5 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-semibold uppercase">MODE</span>
              <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-800/40">
                READ_ONLY_EDUCATIONAL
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
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (lg and up) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-800/90 bg-slate-950 transition-all duration-200 ${
          isCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer (below lg) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-slate-800 bg-slate-950 shadow-2xl">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
