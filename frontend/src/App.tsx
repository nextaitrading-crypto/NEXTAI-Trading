import React, { useState, useEffect, useRef } from 'react';
import { TopNavbar } from './components/layout/TopNavbar';
import { MarketTicker } from './components/layout/MarketTicker';
import { Sidebar, PageId } from './components/layout/Sidebar';
import { KillSwitchModal } from './components/layout/KillSwitchModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';

import {
  Quote, Candle, TechnicalSummary,
  PortfolioSummary, AIDecision, NewsArticle, SocialPost,
  AgentStatus, AgentLog, Position, Order, RiskStatus, BacktestResult,
  WorkstationDashboardSummary, WorkstationSystemHealth, WorkstationNotification
} from './types';
import { api } from './services/api';
import {
  AuthSessionState,
  getActiveSession,
  isSessionExpired,
  logoutSession,
  resolveLogoutNotice,
  restoreOrInitializeSession,
  shouldTriggerRemoteLogout,
} from './services/authSession';
import { dashboardDataService, SynchronizedDashboardSnapshot } from './services/dashboardDataService';
import { healthMonitorService, HealthMonitorSnapshot } from './services/healthMonitorService';
import { notificationCenterService } from './services/notificationCenterService';
import { paperSimulationService } from './services/paperSimulationService';
import { syncPaperLedgerFromBackend } from './services/paperLedgerSync';
import { syncLocalStorageResearchToBackend } from './services/researchStoreSync';
import { LoginScreen } from './features/auth/LoginScreen';

// 11 Core Navigation Features
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ChartsPage } from './features/charts/ChartsPage';
import { NiftyOptionChainPage } from './features/options/NiftyOptionChainPage';
import { AgentMonitorPage } from './features/agent_monitor/AgentMonitorPage';
import { StrategyLabPage } from './features/strategy_lab/StrategyLabPage';
import { PaperTradingPage } from './features/paper_trading/PaperTradingPage';
import { PortfolioPage } from './features/portfolio/PortfolioPage';
import { RiskCenterPage } from './features/risk_center/RiskCenterPage';
import { BacktestingPage } from './features/backtesting/BacktestingPage';
import { NewsIntelligencePage } from './features/newsIntelligence/NewsIntelligencePage';
import { JournalPage } from './features/journal/JournalPage';
import { ProvidersPage } from './features/providers/ProvidersPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { ResearchInsightsPage } from './features/research/ResearchInsightsPage';
import { ResearchIntelligencePage } from './features/researchIntelligence/ResearchIntelligencePage';
import { ResearchAssistantPage } from './features/researchAssistant/ResearchAssistantPage';
import { researchWorkspaceService } from './services/research/researchWorkspaceService';
import { intelligenceWorkspaceService } from './services/researchIntelligence/intelligenceWorkspaceService';
import {
  SAMPLE_PAPER_PORTFOLIO, SAMPLE_PAPER_POSITIONS, SAMPLE_PAPER_ORDERS,
  SAMPLE_10_AGENTS, SAMPLE_AI_DECISION, SAMPLE_RISK_STATUS,
  SAMPLE_SYSTEM_HEALTH, SAMPLE_QUOTE
} from './services/mockData';
import { PaperPortfolioSummary, PaperPosition, PaperOrder } from './types';

export const App: React.FC = () => {
  // Navigation State: default to 'dashboard' (1. Overview)
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [timeframe, setTimeframe] = useState<string>('15m');
  const activeSymbol = 'NIFTY'; // NIFTY 50 ONLY

  // Workstation Telemetry States
  const [workstationSummary, setWorkstationSummary] = useState<WorkstationDashboardSummary | null>(null);
  const [systemHealth, setSystemHealth] = useState<WorkstationSystemHealth | null>(null);
  const [notifications, setNotifications] = useState<WorkstationNotification[]>([]);
  const [feedStatusBadge, setFeedStatusBadge] = useState<string>('NOT_CONFIGURED');

  // Core Data States
  const [portfolio, setPortfolio] = useState<PortfolioSummary | null>(null);
  const [activeQuote, setActiveQuote] = useState<Quote | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [technical, setTechnical] = useState<TechnicalSummary | null>(null);
  const [decisions, setDecisions] = useState<AIDecision[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [agents, setAgents] = useState<AgentStatus[]>([]);
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [journal, setJournal] = useState<any[]>([]);
  const [riskStatus, setRiskStatus] = useState<RiskStatus | null>(null);
  const [backtestHistory, setBacktestHistory] = useState<BacktestResult[]>([]);
  const [paperPortfolio, setPaperPortfolio] = useState<PaperPortfolioSummary | null>(null);
  const [paperPositions, setPaperPositions] = useState<PaperPosition[]>([]);
  const [paperOrders, setPaperOrders] = useState<PaperOrder[]>([]);

  // Authentication & Session Gate State
  const [authSession, setAuthSession] = useState<AuthSessionState | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [syncSnapshot, setSyncSnapshot] = useState<SynchronizedDashboardSnapshot>(() =>
    dashboardDataService.getSnapshot()
  );
  const [healthMonitor, setHealthMonitor] = useState<HealthMonitorSnapshot>(() =>
    healthMonitorService.getSnapshot()
  );

  // UI state
  const [isKillSwitchOpen, setIsKillSwitchOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(() =>
    notificationCenterService.getSnapshot().unreadCount
  );
  const prevMonitorStateRef = useRef<{
    health?: string;
    db?: string;
    sync?: string;
    risk?: string;
  }>({});

  const resetSensitiveState = () => {
    setWorkstationSummary(null);
    setSystemHealth(null);
    setNotifications([]);
    setPortfolio(null);
    setActiveQuote(null);
    setCandles([]);
    setTechnical(null);
    setDecisions([]);
    setNews([]);
    setAgents([]);
    setAgentLogs([]);
    setPositions([]);
    setOrders([]);
    setJournal([]);
    setRiskStatus(null);
    setBacktestHistory([]);
    setPaperPortfolio(null);
    setPaperPositions([]);
    setPaperOrders([]);
    setIsKillSwitchOpen(false);
    setActivePage('dashboard');
  };

  const localLogoutRef = useRef(false);

  const handleLogout = (notice?: unknown) => {
    localLogoutRef.current = true;
    healthMonitorService.stop();
    dashboardDataService.stop();
    dashboardDataService.broadcastLogout();
    logoutSession();
    resetSensitiveState();
    setAuthSession(null);
    setSessionNotice(resolveLogoutNotice('local', notice));
  };

  useEffect(() => {
    let mounted = true;
    const initAuth = async () => {
      try {
        const session = await restoreOrInitializeSession();
        if (mounted) {
          setAuthSession(session);
        }
      } finally {
        if (mounted) {
          setAuthChecking(false);
        }
      }
    };
    initAuth();
    return () => {
      mounted = false;
    };
  }, []);

  // Periodic session expiration check
  useEffect(() => {
    if (!authSession) return;

    const checkExpiry = () => {
      if (!getActiveSession()) {
        const expired = isSessionExpired();
        handleLogout(expired ? 'Session expired after 30 minutes. Please sign in again.' : 'Session ended. Please sign in.');
      }
    };

    const timer = setInterval(checkExpiry, 15000);
    window.addEventListener('focus', checkExpiry);
    const onStorageSync = (e: StorageEvent) => {
      if (
        e.key === 'nextrade_auth_token' &&
        e.newValue === null &&
        authSession.mode !== 'read_only_demo' &&
        shouldTriggerRemoteLogout(localLogoutRef.current)
      ) {
        handleLogout(resolveLogoutNotice('remote_tab'));
      }
    };
    window.addEventListener('storage', onStorageSync);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkExpiry);
      window.removeEventListener('storage', onStorageSync);
    };
  }, [authSession]);

  // Subscribe to centralized DashboardDataService (single-request sync, multi-tab sync, visibility pause, backoff reconnect)
  useEffect(() => {
    const unsubSnapshot = dashboardDataService.subscribe((snap) => {
      setSyncSnapshot(snap);
      setWorkstationSummary(snap.workstationSummary);
      setSystemHealth(snap.systemHealth);
      setActiveQuote(snap.quote);
      setCandles(snap.candles);
      setTechnical(snap.technical);
      setPaperPortfolio(snap.paperPortfolio);
      setPaperPositions(snap.paperPositions);
      setPaperOrders(snap.paperOrders);
      setAgents(snap.agents);
      setDecisions(snap.decisions);
      setRiskStatus(snap.riskStatus);
      setNotifications(snap.notifications);
      setFeedStatusBadge(snap.connectionState);
      setIsRefreshing(snap.isLoading);
    });

    const unsubAuthExpired = dashboardDataService.onAuthExpired((reason) => {
      handleLogout(reason);
    });

    return () => {
      unsubSnapshot();
      unsubAuthExpired();
    };
  }, []);

  useEffect(() => {
    const unsubNotif = notificationCenterService.subscribe((snap) => {
      setNotifUnreadCount(snap.unreadCount);
    });
    const unsubHealth = healthMonitorService.subscribe((next) => {
      setHealthMonitor(next);
      const prev = prevMonitorStateRef.current;
      if (prev.health && prev.health !== next.status) {
        notificationCenterService.addNotification({
          category: 'BACKEND_HEALTH',
          severity: next.status === 'ONLINE' ? 'SUCCESS' : next.status === 'DEGRADED' ? 'WARNING' : 'CRITICAL',
          title: `Backend Health Changed: ${next.status}`,
          message: `API availability transitioned from ${prev.health} to ${next.status}.`,
          dedupeKey: `health-${next.status}`,
        });
      }
      if (prev.db && prev.db !== next.databaseStatus) {
        notificationCenterService.addNotification({
          category: 'POSTGRESQL',
          severity: next.databaseStatus === 'CONNECTED' ? 'SUCCESS' : 'CRITICAL',
          title: `PostgreSQL Status Changed: ${next.databaseStatus}`,
          message: `Database connectivity transitioned from ${prev.db} to ${next.databaseStatus}.`,
          dedupeKey: `db-${next.databaseStatus}`,
        });
      }
      prevMonitorStateRef.current.health = next.status;
      prevMonitorStateRef.current.db = next.databaseStatus;
    });
    if (authSession?.authenticated) {
      healthMonitorService.start();
    } else {
      healthMonitorService.stop();
    }
    return () => {
      unsubNotif();
      unsubHealth();
      healthMonitorService.stop();
    };
  }, [authSession]);

  useEffect(() => {
    const prev = prevMonitorStateRef.current;
    if (prev.sync && prev.sync !== syncSnapshot.connectionState) {
      notificationCenterService.addNotification({
        category: 'DASHBOARD_SYNC',
        severity: syncSnapshot.connectionState === 'CONNECTED' ? 'SUCCESS' : 'WARNING',
        title: `Dashboard Sync: ${syncSnapshot.connectionState}`,
        message: syncSnapshot.lastError || `Synchronization state changed to ${syncSnapshot.connectionState}.`,
        dedupeKey: `sync-${syncSnapshot.connectionState}`,
      });
    }
    prev.sync = syncSnapshot.connectionState;
  }, [syncSnapshot.connectionState, syncSnapshot.lastError]);

  useEffect(() => {
    const currRisk = riskStatus?.kill_switch_active ? 'HALTED' : riskStatus?.system_status;
    if (!currRisk) return;
    const prev = prevMonitorStateRef.current;
    if (prev.risk && prev.risk !== currRisk) {
      notificationCenterService.addNotification({
        category: 'RISK_GATE',
        severity: currRisk === 'HALTED' ? 'CRITICAL' : 'INFO',
        title: `Risk Engine State: ${currRisk}`,
        message: `Pre-trade risk state updated from ${prev.risk} to ${currRisk}.`,
        dedupeKey: `risk-${currRisk}`,
      });
    }
    prev.risk = currRisk;
  }, [riskStatus?.kill_switch_active, riskStatus?.system_status]);

  useEffect(() => {
    if (!authSession?.authenticated) {
      dashboardDataService.stop();
      return;
    }
    dashboardDataService.start(authSession, timeframe);
    if (authSession.mode !== 'read_only_demo') {
      syncPaperLedgerFromBackend();
      void syncLocalStorageResearchToBackend();
    }
    const unsubLedgerNotif = paperSimulationService.onLedgerEvent((tx) => {
      notificationCenterService.addNotification({
        category: tx.type === 'ORDER_REJECTED' ? 'RISK_GATE' : 'DASHBOARD_SYNC',
        severity: tx.type === 'ORDER_REJECTED' ? 'WARNING' : 'INFO',
        title: `Paper Simulation: ${tx.type}`,
        message: tx.summary,
        dedupeKey: `paper-tx-${tx.id}`,
      });
    });
    return () => {
      unsubLedgerNotif();
      dashboardDataService.stop();
    };
  }, [authSession]);

  useEffect(() => {
    if (authSession?.authenticated) {
      dashboardDataService.setTimeframe(timeframe);
    }
  }, [timeframe, authSession]);

  const loadInitialData = async () => {
    if (!getActiveSession()) return;
    await dashboardDataService.refreshNow();
  };

  const handleManualRefresh = () => {
    if (!authSession?.authenticated) return;
    setIsRefreshing(true);
    dashboardDataService.refreshNow();
  };

  const handleToggleKillSwitch = async (active: boolean, reason: string) => {
    await api.toggleKillSwitch(active, reason);
    const updatedRisk = await api.getRiskStatus();
    setRiskStatus(updatedRisk);
    loadInitialData();
  };

  const unreadAlerts = notifUnreadCount;

  if (authChecking) {
    return (
      <div className="min-h-screen w-screen bg-slate-950 text-slate-300 flex items-center justify-center font-mono text-xs">
        Verifying session security...
      </div>
    );
  }

  if (!authSession?.authenticated) {
    return (
      <LoginScreen
        sessionNotice={sessionNotice}
        onAuthenticated={(session) => {
          localLogoutRef.current = false;
          setSessionNotice(null);
          setAuthSession(session);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden overflow-x-hidden bg-slate-950 text-slate-100 font-sans">
      {/* 1. TOP HEADER */}
      <TopNavbar
        summary={workstationSummary}
        systemHealth={systemHealth}
        healthMonitor={healthMonitor}
        riskStatus={riskStatus}
        feedStatusBadge={feedStatusBadge}
        syncState={syncSnapshot.connectionState}
        reconnectAttempt={syncSnapshot.reconnectAttempt}
        lastUpdatedIso={syncSnapshot.snapshotTimestamp}
        dataProvenance={syncSnapshot.dataProvenance}
        syncError={syncSnapshot.lastError}
        unreadAlertCount={unreadAlerts}
        authSession={authSession}
        onLogout={() => handleLogout('You have been signed out securely.')}
        onOpenKillSwitch={() => setIsKillSwitchOpen(true)}
        onOpenNotifications={() => setActivePage('notifications')}
        onNavigateToHealth={() => setActivePage('system_health')}
        onRefreshData={handleManualRefresh}
        isRefreshing={isRefreshing}
        onToggleMobileMenu={() => setIsMobileSidebarOpen(prev => !prev)}
      />

      {/* Mobile/Tablet Simulation & Reconnect Status Strip */}
      <div className="xl:hidden bg-slate-900/95 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center space-x-2">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-cyan-300 font-bold">LIVE SIMULATION</span>
          <span className="text-amber-300">({syncSnapshot.dataProvenance})</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className={syncSnapshot.connectionState === 'CONNECTED' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
            {syncSnapshot.connectionState === 'RECONNECTING'
              ? `RECONNECTING (#${syncSnapshot.reconnectAttempt})`
              : syncSnapshot.connectionState}
          </span>
          <span className="text-slate-400 tabular-nums">
            {new Date(syncSnapshot.snapshotTimestamp).toLocaleTimeString('en-IN', { hour12: false })}
          </span>
        </div>
      </div>

      {syncSnapshot.lastError && dismissedError !== syncSnapshot.lastError && (
        <div className="bg-amber-950/60 border-b border-amber-500/40 px-4 py-1.5 text-xs font-mono text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            {syncSnapshot.lastError} (Reconnect attempt #{syncSnapshot.reconnectAttempt} — showing illustrative fallback)
          </span>
          <div className="flex items-center space-x-3 shrink-0">
            <button
              onClick={() => {
                setDismissedError(null);
                handleManualRefresh();
              }}
              className="underline text-cyan-300 hover:text-cyan-200"
            >
              Retry Now
            </button>
            <button
              onClick={() => setDismissedError(syncSnapshot.lastError)}
              className="text-slate-400 hover:text-slate-200"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* 2. DEDICATED NIFTY 50 OPTIONS TICKER */}
      <MarketTicker
        summary={workstationSummary}
        niftySpot={activeQuote?.current_price || workstationSummary?.spot_price || 24150.0}
        niftyChange={activeQuote?.change_points || workstationSummary?.spot_change || 0.0}
        niftyPctChange={activeQuote?.change_pct || workstationSummary?.spot_pct_change || 0.0}
      />

      {/* 3. MAIN TERMINAL WORKSPACE */}
      <div className="flex flex-1 overflow-hidden min-w-0">
        {/* Left Sidebar (Collapsible Desktop + Mobile Drawer) */}
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          unreadCount={unreadAlerts}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Center Content View */}
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-slate-950/70">
          <ErrorBoundary
            key={activePage}
            fallbackTitle="NIFTY Workstation View Error"
            onReset={() => setActivePage('overview')}
          >
            {/* 1. OVERVIEW (Flagship NIFTY 50 Options Workstation) */}
            {(activePage === 'dashboard' || activePage === 'overview') && (
              <DashboardPage
                candles={candles}
                timeframe={timeframe}
                onTimeframeChange={setTimeframe}
                onNavigateTab={(tab) => setActivePage(tab as PageId)}
              />
            )}

            {/* 2. NIFTY CHART (Expanded Technical Analysis Studio) */}
            {(activePage === 'nifty_chart' || activePage === 'charts') && (
              <ChartsPage
                candles={candles}
                symbol="NIFTY 50"
                timeframe={timeframe}
                technical={technical}
                quote={activeQuote}
                decision={decisions.find(d => d.symbol === 'NIFTY') || decisions[0] || null}
                onTimeframeChange={setTimeframe}
              />
            )}

            {/* 3. NIFTY OPTION CHAIN (Dedicated Full-Page CE/PE Workspace) */}
            {activePage === 'nifty_options' && (
              <div className="p-4 sm:p-6">
                <NiftyOptionChainPage />
              </div>
            )}

            {/* 4. AI INTELLIGENCE (10 Agents & Supervisor Verdict) */}
            {(activePage === 'ai_intelligence' || activePage === 'agent_monitor') && (
              <AgentMonitorPage
                agents={agents}
                logs={agentLogs}
                onRefresh={loadInitialData}
                latestDecision={decisions.find(d => d.symbol === 'NIFTY') || decisions[0] || null}
                lastUpdatedIso={syncSnapshot.snapshotTimestamp}
              />
            )}

            {/* 5. STRATEGY RESEARCH (Options Strategy Lab) */}
            {(activePage === 'strategy_research' || activePage === 'strategy_lab') && (
              <StrategyLabPage
                onRunBacktestFromStrategy={(stratId) => {
                  setActivePage('historical_backtest');
                }}
              />
            )}

            {/* 5B. AI RESEARCH & INSIGHTS WORKSPACE */}
            {activePage === 'research_insights' && (
              <ResearchInsightsPage onNavigate={setActivePage} />
            )}

            {/* 5C. RESEARCH INTELLIGENCE ENGINE */}
            {activePage === 'research_intelligence' && (
              <ResearchIntelligencePage onNavigate={setActivePage} />
            )}

            {/* 5D. AI RESEARCH ASSISTANT */}
            {activePage === 'research_assistant' && (
              <ResearchAssistantPage
                onNavigateEvidence={(lnk) => {
                  if (lnk.targetPage === 'research_insights' && lnk.targetSubSection) {
                    researchWorkspaceService.setActiveSection(lnk.targetSubSection as any);
                  } else if (lnk.targetPage === 'research_intelligence' && lnk.targetSubSection) {
                    intelligenceWorkspaceService.setActiveSection(lnk.targetSubSection as any);
                  }
                  setActivePage(lnk.targetPage);
                }}
              />
            )}

            {/* 6. PAPER TRADING (Simulated Execution Terminal) */}
            {activePage === 'paper_trading' && (
              <PaperTradingPage
                orders={orders}
                portfolio={portfolio}
                activeQuote={activeQuote}
                activeSymbol="NIFTY"
                onOrderPlaced={loadInitialData}
                paperPortfolio={paperPortfolio}
                paperPositions={paperPositions}
                paperOrders={paperOrders}
                latestDecision={decisions.find(d => d.symbol === 'NIFTY') || decisions[0] || null}
              />
            )}

            {/* PORTFOLIO INTELLIGENCE */}
            {activePage === 'portfolio' && (
              <PortfolioPage
                portfolio={portfolio}
                positions={positions}
                onClosePosition={async (symbol) => {
                  try {
                    await api.closePosition(symbol);
                  } catch (_) {}
                  loadInitialData();
                }}
                onRefresh={loadInitialData}
                lastUpdatedIso={syncSnapshot.snapshotTimestamp}
              />
            )}

            {/* 7. RISK MANAGEMENT (Phase 13 Risk Center & 15 Gates) */}
            {(activePage === 'risk_management' || activePage === 'risk_center') && (
              <RiskCenterPage
                riskStatus={riskStatus}
                onOpenKillSwitch={() => setIsKillSwitchOpen(true)}
                onRefresh={loadInitialData}
              />
            )}

            {/* 8. HISTORICAL BACKTESTING (Historical & Walk-Forward Engine) */}
            {(activePage === 'historical_backtest' || activePage === 'backtesting') && (
              <BacktestingPage initialResult={backtestHistory[0] || null} />
            )}

            {/* 9. NEWS & GLOBAL EVENTS INTELLIGENCE */}
            {(activePage === 'news_intelligence' || activePage === 'news') && (
              <NewsIntelligencePage />
            )}

            {/* 10. TRADE JOURNAL (Paper Trading Journal & Audit Records) */}
            {(activePage === 'trade_journal' || activePage === 'journal') && (
              <JournalPage journal={journal} />
            )}

            {/* 11. SYSTEM HEALTH (Subsystems, Providers & Telemetry) */}
            {(activePage === 'system_health' || activePage === 'providers') && (
              <ProvidersPage
                healthMonitor={healthMonitor}
                onCheckHealthNow={() => healthMonitorService.checkNow()}
              />
            )}

            {/* Additional Utility Views */}
            {activePage === 'notifications' && (
              <NotificationsPage />
            )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Emergency Kill Switch Modal */}
      <KillSwitchModal
        isOpen={isKillSwitchOpen}
        onClose={() => setIsKillSwitchOpen(false)}
        riskStatus={riskStatus}
        onToggleKillSwitch={handleToggleKillSwitch}
      />
    </div>
  );
};

export default App;
