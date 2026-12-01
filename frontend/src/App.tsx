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
import { marketWsService, StreamStatus } from './services/websocket';
import {
  AuthSessionState,
  getActiveSession,
  isSessionExpired,
  logoutSession,
  restoreOrInitializeSession,
} from './services/authSession';
import { LoginScreen } from './features/auth/LoginScreen';

// 11 Core Navigation Features
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ChartsPage } from './features/charts/ChartsPage';
import { NiftyOptionChainPage } from './features/options/NiftyOptionChainPage';
import { AgentMonitorPage } from './features/agent_monitor/AgentMonitorPage';
import { StrategyLabPage } from './features/strategy_lab/StrategyLabPage';
import { PaperTradingPage } from './features/paper_trading/PaperTradingPage';
import { RiskCenterPage } from './features/risk_center/RiskCenterPage';
import { BacktestingPage } from './features/backtesting/BacktestingPage';
import { NewsPage } from './features/news/NewsPage';
import { JournalPage } from './features/journal/JournalPage';
import { ProvidersPage } from './features/providers/ProvidersPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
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

  // UI state
  const [isKillSwitchOpen, setIsKillSwitchOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  const handleLogout = (notice?: string) => {
    logoutSession();
    marketWsService.disconnect();
    resetSensitiveState();
    setAuthSession(null);
    setSessionNotice(notice || 'You have been signed out securely.');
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
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkExpiry);
    };
  }, [authSession]);

  // Initial & Recurring Data Fetch (only when authenticated)
  const loadInitialData = async () => {
    if (!getActiveSession()) return;
    try {
      const [
        dashData, healthData, notifData,
        portData, qData, cData, techData,
        decData, newsData, agData, logData, posData,
        ordData, jrnData, rskData, btData,
        paperPortData, paperPosData, paperOrdData
      ] = await Promise.allSettled([
        api.getWorkstationDashboard(),
        api.getWorkstationHealth(),
        api.getWorkstationNotifications(undefined, undefined, false, 20),
        api.getPortfolio(),
        api.getQuote('NIFTY'),
        api.getCandles('NIFTY', timeframe, 150),
        api.getTechnicalSummary('NIFTY', timeframe),
        api.getLatestDecisions(),
        api.getNewsFeed(15),
        api.getAgentsStatus(),
        api.getAgentsLogs(),
        api.getPositions(),
        api.getOrders(),
        api.getJournal(),
        api.getRiskStatus(),
        api.getBacktestHistory(),
        api.getPaperPortfolio(),
        api.getPaperPositions('ALL'),
        api.getPaperOrders(50),
      ]);

      if (dashData.status === 'fulfilled') setWorkstationSummary(dashData.value);
      if (healthData.status === 'fulfilled') setSystemHealth(healthData.value);
      if (notifData.status === 'fulfilled') setNotifications(notifData.value);
      if (portData.status === 'fulfilled') setPortfolio(portData.value);
      if (qData.status === 'fulfilled') setActiveQuote(qData.value);
      if (cData.status === 'fulfilled') setCandles(cData.value);
      if (techData.status === 'fulfilled') setTechnical(techData.value);
      if (decData.status === 'fulfilled') setDecisions(decData.value);
      if (newsData.status === 'fulfilled') setNews(newsData.value);
      if (agData.status === 'fulfilled') setAgents(agData.value);
      if (logData.status === 'fulfilled') setAgentLogs(logData.value);
      if (posData.status === 'fulfilled') setPositions(posData.value);
      if (ordData.status === 'fulfilled') setOrders(ordData.value);
      if (jrnData.status === 'fulfilled') setJournal(jrnData.value);
      if (rskData.status === 'fulfilled') setRiskStatus(rskData.value);
      if (btData.status === 'fulfilled') setBacktestHistory(btData.value);
      if (paperPortData.status === 'fulfilled') setPaperPortfolio(paperPortData.value);
      if (paperPosData.status === 'fulfilled') setPaperPositions(paperPosData.value);
      if (paperOrdData.status === 'fulfilled') setPaperOrders(paperOrdData.value);

      // Safe standalone read-only fallbacks if backend is disconnected
      if (paperPortData.status !== 'fulfilled') setPaperPortfolio(SAMPLE_PAPER_PORTFOLIO);
      if (paperPosData.status !== 'fulfilled') setPaperPositions(SAMPLE_PAPER_POSITIONS);
      if (paperOrdData.status !== 'fulfilled') setPaperOrders(SAMPLE_PAPER_ORDERS);
      if (agData.status !== 'fulfilled') setAgents(SAMPLE_10_AGENTS);
      if (decData.status !== 'fulfilled') setDecisions([SAMPLE_AI_DECISION]);
      if (healthData.status !== 'fulfilled') setSystemHealth(SAMPLE_SYSTEM_HEALTH);
      if (qData.status !== 'fulfilled') setActiveQuote(SAMPLE_QUOTE);
    } catch (err) {
      console.error('Workstation data load error:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!authSession?.authenticated) return;
    loadInitialData();
    const interval = setInterval(loadInitialData, 12000); // 12s polling interval
    return () => clearInterval(interval);
  }, [timeframe, authSession]);

  const handleManualRefresh = () => {
    if (!authSession?.authenticated) return;
    setIsRefreshing(true);
    loadInitialData();
  };

  // WebSocket Live Stream connection (only when authenticated)
  useEffect(() => {
    if (!authSession?.authenticated) return;
    marketWsService.connect();

    const unsubTicks = marketWsService.addTickListener((payload) => {
      if (payload.sample_quotes) {
        const matching = payload.sample_quotes.find((q: any) => q && (q.symbol === 'NIFTY' || q.symbol === 'NIFTY 50'));
        if (matching) {
          setActiveQuote(matching);
        }
      }
    });

    const unsubStatus = marketWsService.addStatusListener((status) => {
      setFeedStatusBadge(status);
    });

    return () => {
      unsubTicks();
      unsubStatus();
      marketWsService.disconnect();
    };
  }, [authSession]);

  const handleToggleKillSwitch = async (active: boolean, reason: string) => {
    await api.toggleKillSwitch(active, reason);
    const updatedRisk = await api.getRiskStatus();
    setRiskStatus(updatedRisk);
    loadInitialData();
  };

  const unreadAlerts = notifications.filter(n => !n.is_read).length;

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
          setSessionNotice(null);
          setAuthSession(session);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans">
      {/* 1. TOP HEADER */}
      <TopNavbar
        summary={workstationSummary}
        systemHealth={systemHealth}
        riskStatus={riskStatus}
        feedStatusBadge={feedStatusBadge}
        unreadAlertCount={unreadAlerts}
        authSession={authSession}
        onLogout={() => handleLogout('You have been signed out securely.')}
        onOpenKillSwitch={() => setIsKillSwitchOpen(true)}
        onOpenNotifications={() => setActivePage('notifications')}
        onNavigateToHealth={() => setActivePage('system_health')}
        onRefreshData={handleManualRefresh}
        isRefreshing={isRefreshing}
      />

      {/* 2. DEDICATED NIFTY 50 OPTIONS TICKER */}
      <MarketTicker
        summary={workstationSummary}
        niftySpot={activeQuote?.current_price || workstationSummary?.spot_price || 24150.0}
        niftyChange={activeQuote?.change_points || workstationSummary?.spot_change || 0.0}
        niftyPctChange={activeQuote?.change_pct || workstationSummary?.spot_pct_change || 0.0}
      />

      {/* 3. MAIN TERMINAL WORKSPACE */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar (11 Navigation Panels) */}
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          unreadCount={unreadAlerts}
        />

        {/* Center Content View */}
        <main className="flex-1 overflow-y-auto bg-slate-900/60">
          <ErrorBoundary fallbackTitle="NIFTY Workstation View Error">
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

            {/* 9. NEWS INTELLIGENCE (Market Sentiment & Macro Impact) */}
            {(activePage === 'news_intelligence' || activePage === 'news') && (
              <NewsPage news={news} onSelectSymbol={() => {}} />
            )}

            {/* 10. TRADE JOURNAL (Paper Trading Journal & Audit Records) */}
            {(activePage === 'trade_journal' || activePage === 'journal') && (
              <JournalPage journal={journal} />
            )}

            {/* 11. SYSTEM HEALTH (Subsystems, Providers & Telemetry) */}
            {(activePage === 'system_health' || activePage === 'providers') && (
              <ProvidersPage />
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
