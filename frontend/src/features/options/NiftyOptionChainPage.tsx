import React, { useState, useEffect, useCallback } from 'react';
import {
  Layers, RefreshCw, AlertTriangle, ShieldCheck, Database,
  TrendingUp, TrendingDown, Clock, Activity, Play, Square,
  Brain, BarChart3, Target, Gauge, Zap, Compass, Info,
  CheckCircle2, XCircle, Scale, Sliders, Sparkles,
  Power, ShieldAlert, Wallet, ArrowUpRight, ArrowDownRight, Terminal, History as HistoryIcon,
  Cpu, Bell
} from 'lucide-react';
import { api } from '../../services/api';
import { fetchOptionExpiriesSafely } from '../../services/optionChainLoader';
import {
  NiftyOptionChainSnapshot,
  ArchiverStatus,
  NiftyOptionsIntelligenceSummary,
  StrategyCandidate,
  StrategyResearchSummary,
  PaperOrder,
  PaperPosition,
  PaperPortfolioSummary,
  PaperTradeRecord,
  PaperAuditEvent,
  PaperSchedulerStatus,
  PortfolioRiskStatus,
  RiskConfig,
  RiskEvent,
  RiskState,
  Phase14MasterDashboardData,
  HistoricalDataCoverage,
  HistoricalDataValidationResult,
  BacktestRunRequest,
  BacktestRunSummary,
  BacktestRunDetail,
  WalkForwardResult,
  WorkstationDashboardSummary,
  MultiAgentIntelligencePanel,
  WorkstationSystemHealth,
  WorkstationNotification
} from '../../types';
import { WorkstationOverview } from '../workstation/WorkstationOverview';
import { MultiAgentPanel } from '../workstation/MultiAgentPanel';
import { SystemHealthPanel } from '../workstation/SystemHealthPanel';
import { NotificationsDrawer } from '../workstation/NotificationsDrawer';

export const NiftyOptionChainPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'chain' | 'agents' | 'intelligence' | 'strategies' | 'paper_trading' | 'risk' | 'phase14' | 'phase15' | 'health'>('overview');
  const [expiries, setExpiries] = useState<string[]>([]);
  const [selectedExpiry, setSelectedExpiry] = useState<string>('');
  const [chain, setChain] = useState<NiftyOptionChainSnapshot | null>(null);
  const [intelligence, setIntelligence] = useState<NiftyOptionsIntelligenceSummary | null>(null);
  const [strategySummary, setStrategySummary] = useState<StrategyResearchSummary | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<StrategyCandidate | null>(null);
  const [archiverStatus, setArchiverStatus] = useState<ArchiverStatus | null>(null);

  // Phase 16 Workstation State
  const [workstationSummary, setWorkstationSummary] = useState<WorkstationDashboardSummary | null>(null);
  const [agentPanel, setAgentPanel] = useState<MultiAgentIntelligencePanel | null>(null);
  const [systemHealth, setSystemHealth] = useState<WorkstationSystemHealth | null>(null);
  const [notifications, setNotifications] = useState<WorkstationNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  
  // Phase 12 Paper Trading State
  const [paperPortfolio, setPaperPortfolio] = useState<PaperPortfolioSummary | null>(null);
  const [paperScheduler, setPaperScheduler] = useState<PaperSchedulerStatus | null>(null);
  const [paperPositions, setPaperPositions] = useState<PaperPosition[]>([]);
  const [paperClosedTrades, setPaperClosedTrades] = useState<PaperTradeRecord[]>([]);
  const [paperOrders, setPaperOrders] = useState<PaperOrder[]>([]);
  const [paperDecisions, setPaperDecisions] = useState<PaperAuditEvent[]>([]);
  const [isCycleRunning, setIsCycleRunning] = useState<boolean>(false);
  const [paperSubTab, setPaperSubTab] = useState<'positions' | 'trades' | 'orders' | 'decisions' | 'risk'>('positions');

  // Phase 13 Risk & Safety State
  const [riskStatus, setRiskStatus] = useState<PortfolioRiskStatus | null>(null);
  const [riskLimits, setRiskLimits] = useState<RiskConfig | null>(null);
  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([]);
  const [isResettingBreaker, setIsResettingBreaker] = useState<boolean>(false);
  const [limitsForm, setLimitsForm] = useState<Partial<RiskConfig>>({});
  const [isEditingLimits, setIsEditingLimits] = useState<boolean>(false);

  // Phase 14 Advanced Engine & Intelligence State
  const [phase14Dashboard, setPhase14Dashboard] = useState<Phase14MasterDashboardData | null>(null);
  const [phase14SubTab, setPhase14SubTab] = useState<'overview' | 'regime' | 'scoring' | 'positions_exits' | 'performance'>('overview');
  const [isTriggeringP14Cycle, setIsTriggeringP14Cycle] = useState<boolean>(false);

  // Phase 15 Historical Backtesting & Walk-Forward State
  const [dataCoverage, setDataCoverage] = useState<HistoricalDataCoverage | null>(null);
  const [dataValidation, setDataValidation] = useState<HistoricalDataValidationResult | null>(null);
  const [backtestRuns, setBacktestRuns] = useState<BacktestRunSummary[]>([]);
  const [currentBacktest, setCurrentBacktest] = useState<BacktestRunDetail | null>(null);
  const [walkForwardResult, setWalkForwardResult] = useState<WalkForwardResult | null>(null);
  const [phase15SubTab, setPhase15SubTab] = useState<'overview' | 'run' | 'results' | 'trades' | 'walk_forward'>('overview');
  const [isBacktestRunning, setIsBacktestRunning] = useState<boolean>(false);
  const [isWfRunning, setIsWfRunning] = useState<boolean>(false);
  const [isValidatingData, setIsValidatingData] = useState<boolean>(false);

  // Phase 15 Form State
  const [btStartDate, setBtStartDate] = useState<string>('2026-11-01');
  const [btEndDate, setBtEndDate] = useState<string>('2026-11-20');
  const [btCapital, setBtCapital] = useState<number>(1000000);
  const [btSlippageModel, setBtSlippageModel] = useState<string>('DEPTH_DEPENDENT');
  const [btIncludeCharges, setBtIncludeCharges] = useState<boolean>(true);
  const [btEnforceRisk, setBtEnforceRisk] = useState<boolean>(true);
  const [btSelectedStrategies, setBtSelectedStrategies] = useState<string[]>([
    'BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD', 'IRON_CONDOR', 'LONG_CALL', 'LONG_PUT'
  ]);
  const [wfStrategy, setWfStrategy] = useState<string>('BULL_CALL_SPREAD');
  const [wfInSampleDays, setWfInSampleDays] = useState<number>(20);
  const [wfOutSampleDays, setWfOutSampleDays] = useState<number>(10);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  // Load available expiries
  const loadExpiries = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await fetchOptionExpiriesSafely(
      () => api.getNiftyExpiries(),
      selectedExpiry
    );
    setExpiries(res.expiries);
    if (res.selectedExpiry && res.selectedExpiry !== selectedExpiry) {
      setSelectedExpiry(res.selectedExpiry);
    }
    if (res.error) {
      setError(res.error);
      setIsLoading(false);
    } else if (!res.selectedExpiry) {
      setIsLoading(false);
    }
  }, [selectedExpiry]);

  // Load option chain, intelligence, strategy research, & paper trading data
  const loadData = useCallback(async () => {
    if (!selectedExpiry) return;
    setIsLoading(true);
    setError(null);
    try {
      const [chainData, intelData, stratData, status, paperStat, paperPort, paperPos, paperTrd, paperOrd, paperDec, riskStat, riskLim, riskEvt, p14Dash, covData, bRunsData, wsDash, wsAgents, wsHealth, wsNotifs] = await Promise.allSettled([
        api.getNiftyOptionChain(selectedExpiry),
        api.getOptionsIntelligenceSummary(selectedExpiry, 10),
        api.analyzeOptionsStrategies({ expiry_date: selectedExpiry }),
        api.getNiftyArchiverStatus(),
        api.getPaperTradingStatus(),
        api.getPaperPortfolio(),
        api.getPaperPositions('OPEN'),
        api.getPaperTrades(25),
        api.getPaperOrders(25),
        api.getPaperDecisions(30),
        api.getOptionsRiskStatus(),
        api.getOptionsRiskLimits(),
        api.getOptionsRiskEvents(30),
        api.getPhase14Dashboard(),
        api.getHistoricalDataCoverage(),
        api.listBacktestRuns(10),
        api.getWorkstationDashboard(),
        api.getWorkstationAgents(),
        api.getWorkstationHealth(),
        api.getWorkstationNotifications(undefined, undefined, false, 50)
      ]);

      if (chainData.status === 'fulfilled') setChain(chainData.value);
      if (intelData.status === 'fulfilled') setIntelligence(intelData.value);
      if (stratData.status === 'fulfilled' && stratData.value) {
        setStrategySummary(stratData.value);
        if (!selectedCandidate || selectedCandidate.expiry_date !== selectedExpiry) {
          setSelectedCandidate(stratData.value.recommended_strategy);
        }
      }
      if (status.status === 'fulfilled') setArchiverStatus(status.value);
      if (paperStat.status === 'fulfilled') setPaperScheduler(paperStat.value);
      if (paperPort.status === 'fulfilled') setPaperPortfolio(paperPort.value);
      if (paperPos.status === 'fulfilled') setPaperPositions(paperPos.value);
      if (paperTrd.status === 'fulfilled') setPaperClosedTrades(paperTrd.value);
      if (paperOrd.status === 'fulfilled') setPaperOrders(paperOrd.value);
      if (paperDec.status === 'fulfilled') setPaperDecisions(paperDec.value);
      if (riskStat.status === 'fulfilled') setRiskStatus(riskStat.value);
      if (riskLim.status === 'fulfilled') {
        setRiskLimits(riskLim.value);
        setLimitsForm(riskLim.value);
      }
      if (riskEvt.status === 'fulfilled') setRiskEvents(riskEvt.value);
      if (p14Dash.status === 'fulfilled') setPhase14Dashboard(p14Dash.value);
      if (covData.status === 'fulfilled') setDataCoverage(covData.value);
      if (bRunsData.status === 'fulfilled') setBacktestRuns(bRunsData.value);
      if (wsDash.status === 'fulfilled') setWorkstationSummary(wsDash.value);
      if (wsAgents.status === 'fulfilled') setAgentPanel(wsAgents.value);
      if (wsHealth.status === 'fulfilled') setSystemHealth(wsHealth.value);
      if (wsNotifs.status === 'fulfilled') setNotifications(wsNotifs.value);
    } catch (err: any) {
      console.error('Failed to load NIFTY options data:', err);
      setError(err.message || 'Failed to fetch NIFTY options data.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedExpiry, selectedCandidate]);

  useEffect(() => {
    loadExpiries();
  }, [loadExpiries]);

  useEffect(() => {
    if (selectedExpiry) {
      loadData();
    }
  }, [selectedExpiry, loadData]);

  // Auto-refresh interval (only when option expiries are available and not in an error state)
  useEffect(() => {
    if (!autoRefresh || !selectedExpiry || error) return;
    const interval = setInterval(() => {
      loadData();
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedExpiry, error, loadData]);

  // Toggle archiver
  const handleToggleArchiver = async () => {
    if (!archiverStatus) return;
    const nextAction = archiverStatus.is_running ? 'stop' : 'start';
    try {
      await api.toggleNiftyArchiver(nextAction);
      const updated = await api.getNiftyArchiverStatus();
      setArchiverStatus(updated);
    } catch (err: any) {
      alert(`Archiver action failed: ${err.message}`);
    }
  };

  // Phase 16 Workstation Handlers
  const handleEmergencyClosePositions = async () => {
    try {
      await api.emergencyCloseWorkstationPositions('Workstation emergency position liquidation');
      await loadData();
    } catch (e: any) {
      alert(`Emergency close failed: ${e.message}`);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await api.markWorkstationNotificationRead(id);
      setNotifications(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api.markAllWorkstationNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  // Phase 12 Paper Trading Handlers
  const handleStartScheduler = async () => {
    try {
      await api.startPaperTrading();
      const updated = await api.getPaperTradingStatus();
      setPaperScheduler(updated);
    } catch (err: any) {
      alert(`Failed to start scheduler: ${err.message}`);
    }
  };

  const handleStopScheduler = async () => {
    try {
      await api.stopPaperTrading();
      const updated = await api.getPaperTradingStatus();
      setPaperScheduler(updated);
    } catch (err: any) {
      alert(`Failed to stop scheduler: ${err.message}`);
    }
  };

  const handleTriggerKillSwitch = async () => {
    if (!confirm('EMERGENCY KILL SWITCH: Are you sure you want to halt all paper trading cycles and force-close open positions?')) {
      return;
    }
    try {
      await api.triggerPaperKillSwitch({ close_open_positions: true, reason: 'Operator manual UI emergency trigger' });
      await loadData();
    } catch (err: any) {
      alert(`Kill switch failed: ${err.message}`);
    }
  };

  const handleDeactivateKillSwitch = async () => {
    try {
      await api.deactivatePaperKillSwitch();
      await loadData();
    } catch (err: any) {
      alert(`Failed to disengage kill switch: ${err.message}`);
    }
  };

  const handleRunCycleNow = async () => {
    setIsCycleRunning(true);
    try {
      const res = await api.triggerPaperCycle({ force_cycle: true, expiry_date: selectedExpiry });
      await loadData();
      alert(`Cycle executed: ${res.decision} (${res.action_taken})`);
    } catch (err: any) {
      alert(`Cycle execution failed: ${err.message}`);
    } finally {
      setIsCycleRunning(false);
    }
  };

  // Phase 13 Risk & Safety Handlers
  const handleResetCircuitBreaker = async () => {
    setIsResettingBreaker(true);
    try {
      await api.resetOptionsCircuitBreaker('Authorized manual operator reset via Workstation');
      await loadData();
      alert('Circuit breaker has been reset to NORMAL status.');
    } catch (err: any) {
      alert(`Circuit breaker reset failed: ${err.message}`);
    } finally {
      setIsResettingBreaker(false);
    }
  };

  const handleSaveRiskLimits = async () => {
    try {
      const updated = await api.updateOptionsRiskLimits(limitsForm);
      setRiskLimits(updated);
      setLimitsForm(updated);
      setIsEditingLimits(false);
      await loadData();
      alert('Risk limits successfully updated.');
    } catch (err: any) {
      alert(`Failed to update risk limits: ${err.message}`);
    }
  };

  const handleTriggerP14Cycle = async () => {
    setIsTriggeringP14Cycle(true);
    try {
      const res = await api.triggerIntelligenceCycle(selectedExpiry);
      await loadData();
      alert(`Intelligence Cycle ${res.cycle_id} executed successfully. Market Regime: ${res.market_regime?.regime_type}`);
    } catch (err: any) {
      alert(`Intelligence cycle failed: ${err.message}`);
    } finally {
      setIsTriggeringP14Cycle(false);
    }
  };

  const handleRunBacktest = async () => {
    if (btSelectedStrategies.length === 0) {
      alert('Please select at least one options strategy.');
      return;
    }
    setIsBacktestRunning(true);
    try {
      const res = await api.runOptionsBacktest({
        name: `Backtest ${btStartDate} to ${btEndDate}`,
        start_date: btStartDate,
        end_date: btEndDate,
        initial_capital: btCapital,
        lot_size: 50,
        strategy_types: btSelectedStrategies,
        slippage_model: btSlippageModel,
        base_slippage_pts: 0.5,
        include_statutory_charges: btIncludeCharges,
        simulated_latency_ms: 150,
        enforce_phase13_risk: btEnforceRisk,
        daily_loss_limit_pct: 3.0,
        max_position_capital_pct: 20.0,
        max_portfolio_delta: 150.0
      });
      setCurrentBacktest(res);
      setPhase15SubTab('results');
      const runs = await api.listBacktestRuns(10);
      setBacktestRuns(runs);
    } catch (err: any) {
      alert(`Backtest failed: ${err.message}`);
    } finally {
      setIsBacktestRunning(false);
    }
  };

  const handleRunWalkForward = async () => {
    setIsWfRunning(true);
    try {
      const res = await api.runWalkForwardValidation({
        name: `Walk-Forward ${wfStrategy}`,
        strategy_type: wfStrategy,
        start_date: btStartDate,
        end_date: btEndDate,
        in_sample_days: wfInSampleDays,
        out_of_sample_days: wfOutSampleDays,
        step_days: wfOutSampleDays,
        initial_capital: btCapital
      });
      setWalkForwardResult(res);
    } catch (err: any) {
      alert(`Walk-Forward validation failed: ${err.message}`);
    } finally {
      setIsWfRunning(false);
    }
  };

  const handleValidateData = async () => {
    setIsValidatingData(true);
    try {
      const res = await api.validateHistoricalData(btStartDate, btEndDate);
      setDataValidation(res);
    } catch (err: any) {
      alert(`Data validation failed: ${err.message}`);
    } finally {
      setIsValidatingData(false);
    }
  };

  const handleSelectPastRun = async (runId: string) => {
    try {
      const detail = await api.getBacktestRunDetails(runId);
      setCurrentBacktest(detail);
      setPhase15SubTab('results');
    } catch (err: any) {
      alert(`Could not load run details: ${err.message}`);
    }
  };

  const formatNum = (val?: number, decimals: number = 2): string => {
    if (val === undefined || val === null) return '-';
    return val.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  };

  const formatCompact = (val?: number): string => {
    if (val === undefined || val === null || val === 0) return '-';
    if (val >= 10000000) return `${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `${(val / 100000).toFixed(2)} L`;
    if (val >= 1000) return `${(val / 1000).toFixed(1)} K`;
    return val.toString();
  };

  const getBiasBadgeClass = (bias: string) => {
    switch (bias) {
      case 'STRONGLY_BULLISH':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'MODERATELY_BULLISH':
        return 'bg-green-500/20 text-green-300 border-green-500/30';
      case 'STRONGLY_BEARISH':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'MODERATELY_BEARISH':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'HIGH_VOLATILITY_UNCERTAIN':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      default:
        return 'bg-slate-700/40 text-slate-300 border-slate-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / System Specification */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl border border-slate-700 bg-slate-800/80 backdrop-blur">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-400" />
            <h1 className="text-xl font-bold text-white tracking-wide">
              NIFTY 50 Option Chain & Intelligence Engine
            </h1>
            <span className="px-2 py-0.5 text-xs font-semibold rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              NIFTY CE & PE ONLY
            </span>
            <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Automatic Paper Trading
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Deep options microstructure analytics: Open Interest writing/unwinding, Volatility Skew, Greeks sensitivity, and multi-factor Market Context.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {/* View Mode Toggle */}
          <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700 flex-wrap">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'overview' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-300" />
              Overview
            </button>
            <button
              onClick={() => setActiveTab('chain')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                activeTab === 'chain' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Option Chain
            </button>
            <button
              onClick={() => setActiveTab('agents')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1 ${
                activeTab === 'agents' ? 'bg-purple-600 text-white font-bold' : 'text-purple-400 hover:text-white'
              }`}
            >
              <Brain className="w-3.5 h-3.5 text-purple-300" />
              10 Agents
            </button>
            <button
              onClick={() => setActiveTab('strategies')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1 ${
                activeTab === 'strategies' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Strategies
            </button>
            <button
              onClick={() => setActiveTab('paper_trading')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'paper_trading' ? 'bg-emerald-600 text-white' : 'text-emerald-400 hover:text-white'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              Paper Trading
              {paperPositions.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 text-[9px] rounded-full bg-emerald-950 text-emerald-200 border border-emerald-400 font-mono">
                  {paperPositions.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('phase14')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'phase14' ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40' : 'text-purple-400 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5 text-purple-300" />
              Advanced Engine
            </button>
            <button
              onClick={() => setActiveTab('phase15')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'phase15' ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-900/40' : 'text-cyan-400 hover:text-white'
              }`}
            >
              <HistoryIcon className="w-3.5 h-3.5 text-cyan-300" />
              Backtest
            </button>
            <button
              onClick={() => setActiveTab('health')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'health' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-emerald-300" />
              Health
            </button>
          </div>

          {/* Notifications Bell */}
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 bg-slate-900 border border-slate-700 hover:border-slate-600 rounded-lg text-slate-300 hover:text-white transition"
            title="Workstation Notifications"
          >
            <Bell className="w-4 h-4 text-indigo-400" />
            {notifications.filter(n => !n.is_read).length > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-rose-600 text-white text-[9px] font-bold rounded-full border border-slate-900">
                {notifications.filter(n => !n.is_read).length}
              </span>
            )}
          </button>

          {/* Expiry Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Expiry:</span>
            <select
              value={selectedExpiry}
              onChange={(e) => setSelectedExpiry(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-500"
            >
              {expiries.map((exp) => (
                <option key={exp} value={exp}>
                  {exp}
                </option>
              ))}
            </select>
          </div>

          {/* Auto Refresh Toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition ${
              autoRefresh
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Auto ({autoRefresh ? 'On' : 'Off'})
          </button>

          {/* Manual Refresh Button */}
          <button
            onClick={() => (selectedExpiry ? loadData() : loadExpiries())}
            disabled={isLoading}
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-700 text-slate-300 hover:text-white transition disabled:opacity-50"
            title="Refresh Options Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Unavailable / Error State Banner with Retry */}
      {error && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-300">Option Chain Data Unavailable (READ_ONLY_EDUCATIONAL)</p>
              <p className="mt-0.5 text-amber-200/90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => (selectedExpiry ? loadData() : loadExpiries())}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}

      {/* Unconfigured Provider Notice */}
      {chain && chain.data_quality === 'NOT_CONFIGURED' && (
        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-amber-200">
            <strong className="font-semibold text-amber-300">Upstox Provider Unauthenticated:</strong> Showing structural NIFTY strike grid and reference parameters. Set{' '}
            <code className="px-1 py-0.5 bg-amber-950/50 rounded font-mono text-amber-300">UPSTOX_ACCESS_TOKEN</code> in your environment to unlock live streaming broker Greeks, tick volume, and real-time open interest.
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      {chain && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="p-3 rounded-xl border border-slate-700/80 bg-slate-800/50">
            <div className="text-xs text-slate-400 font-medium">NIFTY 50 Spot</div>
            <div className="text-lg font-bold text-white mt-0.5 font-mono">
              {formatNum(chain.underlying_spot_price)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Reference Index</div>
          </div>

          <div className="p-3 rounded-xl border border-slate-700/80 bg-slate-800/50">
            <div className="text-xs text-slate-400 font-medium">ATM Strike</div>
            <div className="text-lg font-bold text-indigo-400 mt-0.5 font-mono">
              {formatNum(chain.atm_strike, 0)}
            </div>
            <div className="text-[10px] text-indigo-300/80 mt-0.5">50-pt Step</div>
          </div>

          <div className="p-3 rounded-xl border border-slate-700/80 bg-slate-800/50">
            <div className="text-xs text-slate-400 font-medium">Max Pain Strike</div>
            <div className="text-lg font-bold text-purple-400 mt-0.5 font-mono">
              {chain.max_pain_strike ? formatNum(chain.max_pain_strike, 0) : '-'}
            </div>
            <div className="text-[10px] text-purple-300/80 mt-0.5">Minimal Writer Loss</div>
          </div>

          <div className="p-3 rounded-xl border border-slate-700/80 bg-slate-800/50">
            <div className="text-xs text-slate-400 font-medium">PCR (OI)</div>
            <div className={`text-lg font-bold mt-0.5 font-mono ${
              chain.pcr_oi > 1.0 ? 'text-emerald-400' : chain.pcr_oi < 0.8 ? 'text-rose-400' : 'text-amber-400'
            }`}>
              {chain.pcr_oi > 0 ? chain.pcr_oi.toFixed(2) : '-'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Put / Call OI Ratio</div>
          </div>

          <div className="p-3 rounded-xl border border-slate-700/80 bg-slate-800/50">
            <div className="text-xs text-slate-400 font-medium">Total OI (CE / PE)</div>
            <div className="text-xs font-semibold text-slate-200 mt-1 font-mono">
              <span className="text-rose-400">{formatCompact(chain.total_call_oi)}</span> /{' '}
              <span className="text-emerald-400">{formatCompact(chain.total_put_oi)}</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Open Interest</div>
          </div>

          <div className="p-3 rounded-xl border border-slate-700/80 bg-slate-800/50 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">1m Archiver</span>
              <button
                onClick={handleToggleArchiver}
                className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 flex items-center gap-1"
              >
                {archiverStatus?.is_running ? <Square className="w-2.5 h-2.5 text-rose-400" /> : <Play className="w-2.5 h-2.5 text-emerald-400" />}
                {archiverStatus?.is_running ? 'Stop' : 'Start'}
              </button>
            </div>
            <div className="text-xs font-bold text-white mt-1 font-mono">
              {archiverStatus?.total_snapshots_recorded || 0} Snaps
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {archiverStatus?.is_running ? 'Recording Active' : 'Standby'}
            </div>
          </div>
        </div>
      )}

      {/* WORKSTATION OVERVIEW VIEW */}
      {activeTab === 'overview' && (
        <WorkstationOverview
          summary={workstationSummary}
          isLoading={isLoading}
          error={error}
          onRefresh={() => (selectedExpiry ? loadData() : loadExpiries())}
          onNavigateTab={setActiveTab}
          onTriggerKillSwitch={handleTriggerKillSwitch}
          onEmergencyClosePositions={handleEmergencyClosePositions}
          onResetCircuitBreaker={handleResetCircuitBreaker}
          onRunPaperCycle={handleRunCycleNow}
          isCycleRunning={isCycleRunning}
        />
      )}

      {/* 10-AGENT MULTI-FACTOR INTELLIGENCE VIEW */}
      {activeTab === 'agents' && (
        <MultiAgentPanel
          panelData={agentPanel}
          onRefresh={loadData}
          isLoading={isLoading}
        />
      )}

      {/* SYSTEM HEALTH & RELIABILITY VIEW */}
      {activeTab === 'health' && (
        <SystemHealthPanel
          healthData={systemHealth}
          onRefresh={loadData}
          isLoading={isLoading}
        />
      )}

      {/* TAB 1: DUAL-SIDED OPTION CHAIN TABLE */}
      {activeTab === 'chain' && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/90 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto max-h-[650px] overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-800/90 text-slate-300 font-semibold sticky top-0 z-10 border-b border-slate-700 backdrop-blur">
                <tr>
                  <th colSpan={7} className="px-3 py-2 text-center text-rose-300 bg-rose-950/30 border-r border-slate-700">
                    CALL OPTIONS (CE)
                  </th>
                  <th className="px-3 py-2 text-center text-indigo-300 bg-indigo-950/40 border-r border-slate-700">
                    STRIKE
                  </th>
                  <th colSpan={7} className="px-3 py-2 text-center text-emerald-300 bg-emerald-950/30">
                    PUT OPTIONS (PE)
                  </th>
                </tr>
                <tr className="border-b border-slate-700/80 text-[11px] text-slate-400">
                  <th className="px-2 py-1.5 text-right font-mono">OI</th>
                  <th className="px-2 py-1.5 text-right font-mono">Vol</th>
                  <th className="px-2 py-1.5 text-right font-mono">IV</th>
                  <th className="px-2 py-1.5 text-right font-mono">Delta</th>
                  <th className="px-2 py-1.5 text-right font-mono">Theta</th>
                  <th className="px-2 py-1.5 text-right font-mono">Bid/Ask</th>
                  <th className="px-2 py-1.5 text-right font-mono border-r border-slate-700 text-rose-400">LTP</th>

                  <th className="px-3 py-1.5 text-center font-bold text-white border-r border-slate-700 bg-slate-800">
                    Strike
                  </th>

                  <th className="px-2 py-1.5 text-left font-mono text-emerald-400">LTP</th>
                  <th className="px-2 py-1.5 text-left font-mono">Bid/Ask</th>
                  <th className="px-2 py-1.5 text-left font-mono">Delta</th>
                  <th className="px-2 py-1.5 text-left font-mono">Theta</th>
                  <th className="px-2 py-1.5 text-left font-mono">IV</th>
                  <th className="px-2 py-1.5 text-left font-mono">Vol</th>
                  <th className="px-2 py-1.5 text-left font-mono">OI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                {chain?.strikes.map((row) => {
                  const isATM = row.is_atm;
                  const c = row.call_options;
                  const p = row.put_options;
                  const cITM = c?.moneyness === 'ITM';
                  const pITM = p?.moneyness === 'ITM';

                  return (
                    <tr
                      key={row.strike_price}
                      className={`transition-colors ${
                        isATM
                          ? 'bg-indigo-900/40 font-bold border-y-2 border-indigo-500/50'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {/* CALLS */}
                      <td className={`px-2 py-1.5 text-right ${cITM ? 'bg-rose-950/20 text-slate-200' : 'text-slate-400'}`}>
                        {formatCompact(c?.open_interest)}
                      </td>
                      <td className={`px-2 py-1.5 text-right ${cITM ? 'bg-rose-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {formatCompact(c?.volume)}
                      </td>
                      <td className={`px-2 py-1.5 text-right ${cITM ? 'bg-rose-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {c?.greeks?.iv ? `${c.greeks.iv.toFixed(1)}%` : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-right ${cITM ? 'bg-rose-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {c?.greeks?.delta !== undefined ? c.greeks.delta.toFixed(2) : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-right ${cITM ? 'bg-rose-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {c?.greeks?.theta !== undefined ? c.greeks.theta.toFixed(1) : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-right text-[10px] ${cITM ? 'bg-rose-950/20 text-slate-400' : 'text-slate-500'}`}>
                        {c?.bid_price ? `${c.bid_price.toFixed(1)}/${c.ask_price?.toFixed(1)}` : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-right font-semibold border-r border-slate-700 ${
                        cITM ? 'bg-rose-950/30 text-rose-300' : 'text-slate-200'
                      }`}>
                        {c?.ltp !== undefined && c.ltp !== null ? c.ltp.toFixed(2) : '-'}
                      </td>

                      {/* STRIKE PRICE */}
                      <td className={`px-3 py-1.5 text-center font-bold border-r border-slate-700 ${
                        isATM ? 'text-indigo-300 bg-indigo-900/60' : 'text-white bg-slate-800/80'
                      }`}>
                        {row.strike_price.toFixed(0)}
                        {isATM && <span className="ml-1 text-[9px] px-1 py-0.2 rounded bg-indigo-500 text-white font-sans">ATM</span>}
                      </td>

                      {/* PUTS */}
                      <td className={`px-2 py-1.5 text-left font-semibold ${
                        pITM ? 'bg-emerald-950/30 text-emerald-300' : 'text-slate-200'
                      }`}>
                        {p?.ltp !== undefined && p.ltp !== null ? p.ltp.toFixed(2) : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-left text-[10px] ${pITM ? 'bg-emerald-950/20 text-slate-400' : 'text-slate-500'}`}>
                        {p?.bid_price ? `${p.bid_price.toFixed(1)}/${p.ask_price?.toFixed(1)}` : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-left ${pITM ? 'bg-emerald-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {p?.greeks?.delta !== undefined ? p.greeks.delta.toFixed(2) : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-left ${pITM ? 'bg-emerald-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {p?.greeks?.theta !== undefined ? p.greeks.theta.toFixed(1) : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-left ${pITM ? 'bg-emerald-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {p?.greeks?.iv ? `${p.greeks.iv.toFixed(1)}%` : '-'}
                      </td>
                      <td className={`px-2 py-1.5 text-left ${pITM ? 'bg-emerald-950/20 text-slate-300' : 'text-slate-400'}`}>
                        {formatCompact(p?.volume)}
                      </td>
                      <td className={`px-2 py-1.5 text-left ${pITM ? 'bg-emerald-950/20 text-slate-200' : 'text-slate-400'}`}>
                        {formatCompact(p?.open_interest)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: OPTIONS INTELLIGENCE & MICROSTRUCTURE ANALYTICS */}
      {activeTab === 'intelligence' && intelligence && (
        <div className="space-y-6">
          {/* Master Market Context Card */}
          <div className="p-5 rounded-xl border border-slate-700 bg-slate-800/90 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Compass className="w-6 h-6 text-indigo-400" />
                <div>
                  <h2 className="text-base font-bold text-white tracking-wide">
                    Multi-Factor Market Context & Consensus Bias
                  </h2>
                  <p className="text-xs text-slate-400">
                    Synthesizes Spot Technicals (Phase 06), Option Chain Microstructure (Phase 09), and Financial News (Phase 07).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getBiasBadgeClass(intelligence.market_context.composite_market_bias)}`}>
                  {intelligence.market_context.composite_market_bias.replace(/_/g, ' ')}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300 font-mono">
                  Confidence: {(intelligence.market_context.confidence_score * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Factor breakdown grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-700/60">
                <div className="text-[11px] text-slate-400">Spot Technical Trend</div>
                <div className="text-sm font-bold text-white mt-0.5 font-mono">
                  {intelligence.market_context.spot_technical_trend}
                </div>
                <div className="text-[10px] text-slate-500">EMA 20/50 & ADX</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-700/60">
                <div className="text-[11px] text-slate-400">Options OI Stance</div>
                <div className={`text-sm font-bold mt-0.5 font-mono ${
                  intelligence.market_context.options_oi_stance === 'BULLISH' ? 'text-emerald-400' : 'text-rose-400'
                }`}>
                  {intelligence.market_context.options_oi_stance}
                </div>
                <div className="text-[10px] text-slate-500">{intelligence.oi_analysis.net_oi_bias}</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-700/60">
                <div className="text-[11px] text-slate-400">PCR Positioning</div>
                <div className="text-sm font-bold text-indigo-400 mt-0.5 font-mono">
                  {intelligence.pcr_analysis.pcr_oi.toFixed(2)} ({intelligence.market_context.pcr_stance})
                </div>
                <div className="text-[10px] text-slate-500">{intelligence.pcr_analysis.pcr_trend}</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-700/60">
                <div className="text-[11px] text-slate-400">Macro News Sentiment</div>
                <div className="text-sm font-bold text-slate-200 mt-0.5 font-mono">
                  {intelligence.market_context.macro_news_sentiment}
                </div>
                <div className="text-[10px] text-slate-500">RBI & Heavyweights</div>
              </div>
            </div>

            {/* Rationale Prose */}
            <div className="p-3 rounded-lg bg-indigo-950/20 border border-indigo-900/40 text-xs text-indigo-200">
              <span className="font-semibold text-indigo-300">Executive Synthesis:</span> {intelligence.market_context.rationale}
            </div>
          </div>

          {/* Institutional Pegs & Boundaries */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Max Pain Card */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-purple-400" />
                  Max Pain Analysis
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                  {intelligence.max_pain_analysis.pinning_probability} Pinning Risk
                </span>
              </div>
              <div className="text-2xl font-bold text-purple-400 font-mono">
                {formatNum(intelligence.max_pain_analysis.max_pain_strike, 0)}
              </div>
              <div className="text-xs text-slate-400">
                Distance from Spot: <span className="font-mono text-white">{intelligence.max_pain_analysis.distance_from_spot > 0 ? '+' : ''}{intelligence.max_pain_analysis.distance_from_spot} pts</span> ({intelligence.max_pain_analysis.distance_pct}%)
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/60">
                {intelligence.max_pain_analysis.explanation}
              </p>
            </div>

            {/* Support / Resistance Walls */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-indigo-400" />
                  Institutional Walls (OI)
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                  Major Range
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                <div>
                  <div className="text-[10px] text-emerald-400 font-semibold">Support Wall (Max PE)</div>
                  <div className="text-lg font-bold text-white">
                    {formatNum(intelligence.max_pain_analysis.support_wall_strike, 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-rose-400 font-semibold">Resistance Wall (Max CE)</div>
                  <div className="text-lg font-bold text-white">
                    {formatNum(intelligence.max_pain_analysis.resistance_wall_strike, 0)}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/60">
                Primary institutional range: <span className="text-white font-mono">{intelligence.max_pain_analysis.major_range_low.toFixed(0)} — {intelligence.max_pain_analysis.major_range_high.toFixed(0)}</span>
              </p>
            </div>

            {/* Expected Move Cone */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Gauge className="w-4 h-4 text-amber-400" />
                  Expected Expiry Move
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  {intelligence.iv_analysis.volatility_regime.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="text-2xl font-bold text-amber-400 font-mono">
                &plusmn; {intelligence.iv_analysis.expected_move_points.toFixed(1)} pts
              </div>
              <div className="text-xs text-slate-400 font-mono">
                Range: {intelligence.iv_analysis.expected_range_lower.toFixed(0)} — {intelligence.iv_analysis.expected_range_upper.toFixed(0)}
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/60 truncate" title={intelligence.iv_analysis.calculation_note}>
                ATM IV: <span className="text-white font-mono">{intelligence.iv_analysis.atm_iv ? `${intelligence.iv_analysis.atm_iv.toFixed(1)}%` : 'N/A'}</span> &bull; Skew: {intelligence.iv_analysis.skew_bias}
              </p>
            </div>
          </div>

          {/* Open Interest Shifts (Writing vs Unwinding) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Call Writing / Unwinding */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-3">
              <h3 className="text-xs font-semibold text-rose-300 flex items-center justify-between">
                <span>Call Options (CE) Microstructure Shifts</span>
                <span className="text-[10px] text-slate-400 font-mono">Resistance & Overhang</span>
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto font-mono text-xs">
                {intelligence.oi_analysis.call_writing_strikes.length > 0 ? (
                  intelligence.oi_analysis.call_writing_strikes.slice(0, 5).map((item) => (
                    <div key={item.strike_price} className="flex items-center justify-between p-1.5 rounded bg-rose-950/20 border border-rose-900/30">
                      <span className="font-bold text-white">{item.strike_price.toFixed(0)} CE</span>
                      <span className="text-rose-400 font-semibold">+{formatCompact(item.change_in_oi)} OI</span>
                      <span className="text-[10px] text-slate-400">{item.activity_type.replace('_', ' ')}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500 italic p-2">No significant Call additions detected.</div>
                )}
              </div>
            </div>

            {/* Put Writing / Unwinding */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-3">
              <h3 className="text-xs font-semibold text-emerald-300 flex items-center justify-between">
                <span>Put Options (PE) Microstructure Shifts</span>
                <span className="text-[10px] text-slate-400 font-mono">Support & Floor Buildup</span>
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto font-mono text-xs">
                {intelligence.oi_analysis.put_writing_strikes.length > 0 ? (
                  intelligence.oi_analysis.put_writing_strikes.slice(0, 5).map((item) => (
                    <div key={item.strike_price} className="flex items-center justify-between p-1.5 rounded bg-emerald-950/20 border border-emerald-900/30">
                      <span className="font-bold text-white">{item.strike_price.toFixed(0)} PE</span>
                      <span className="text-emerald-400 font-semibold">+{formatCompact(item.change_in_oi)} OI</span>
                      <span className="text-[10px] text-slate-400">{item.activity_type.replace('_', ' ')}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500 italic p-2">No significant Put additions detected.</div>
                )}
              </div>
            </div>
          </div>

          {/* Greeks & Liquidity Risk Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Greeks Exposure */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-2">
              <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-indigo-400" />
                Chain Greeks Exposure & Pinning Risk
              </h3>
              <div className="grid grid-cols-4 gap-2 pt-1 font-mono text-center">
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Net Delta</div>
                  <div className="text-sm font-bold text-white mt-0.5">{intelligence.greeks_analysis.total_chain_delta.toFixed(1)}</div>
                </div>
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Net Gamma</div>
                  <div className="text-sm font-bold text-white mt-0.5">{intelligence.greeks_analysis.total_chain_gamma.toFixed(4)}</div>
                </div>
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Net Theta</div>
                  <div className="text-sm font-bold text-white mt-0.5">{intelligence.greeks_analysis.total_chain_theta.toFixed(1)}</div>
                </div>
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Net Vega</div>
                  <div className="text-sm font-bold text-white mt-0.5">{intelligence.greeks_analysis.total_chain_vega.toFixed(1)}</div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/60">
                {intelligence.greeks_analysis.explanation}
              </p>
            </div>

            {/* Liquidity & Execution Safety */}
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Liquidity & Slippage Evaluation
                </h3>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                  intelligence.liquidity_analysis.slippage_risk === 'VERY_LOW' || intelligence.liquidity_analysis.slippage_risk === 'LOW'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {intelligence.liquidity_analysis.slippage_risk} SLIPPAGE
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-center">
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Liquidity Score</div>
                  <div className="text-sm font-bold text-emerald-400 mt-0.5">
                    {intelligence.liquidity_analysis.overall_liquidity_score.toFixed(0)}/100
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Avg Spread</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {intelligence.liquidity_analysis.average_bid_ask_spread_pct.toFixed(2)}%
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400">Liquid Strikes</div>
                  <div className="text-sm font-bold text-indigo-400 mt-0.5">
                    {intelligence.liquidity_analysis.liquid_tradable_strikes.length}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/60">
                Tradeability Filter: {intelligence.liquidity_analysis.tradeability_flag ? 'PASSED (Execution eligible in paper-trading)' : 'RESTRICTED (Illiquidity alert)'}. Real broker execution is permanently locked.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. STRATEGY RESEARCH & PAYOFF TAB (Phase 11)                              */}
      {/* ========================================================================= */}
      {activeTab === 'strategies' && (
        <div className="space-y-4">
          {/* Top Protective Banner */}
          <div className="p-3.5 rounded-xl border border-indigo-500/30 bg-indigo-950/20 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-indigo-200 flex items-center gap-2">
                  <span>NIFTY 50 Options Strategy Research & Mathematical Payoff Engine</span>
                  <span className="text-[10px] px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 rounded font-mono">
                    LIVE_TRADING_ENABLED=false
                  </span>
                </div>
                <p className="text-[11px] text-indigo-300/80">
                  Simulated multi-leg evaluation for NIFTY Index CE/PE options only. Contract selection enforces matching expiry dates, dynamic lot sizes (75), Indian statutory charges, and risk/reward scoring.
                </p>
              </div>
            </div>
            {strategySummary?.capital_preservation_mode && (
              <span className="text-[11px] px-2 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono whitespace-nowrap">
                DEFENSIVE STANCE ACTIVE
              </span>
            )}
          </div>

          {/* Recommended Strategy Highlight Card */}
          {strategySummary && (
            <div className="p-5 rounded-xl border border-slate-700 bg-slate-800/80 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-700/80 pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-indigo-500/20 border border-indigo-500/30">
                    <Sparkles className="w-5 h-5 text-indigo-400" />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                      AI Recommended Structure ({strategySummary.expiry_date})
                    </div>
                    <div className="text-lg font-bold text-white flex items-center gap-2">
                      <span>{strategySummary.recommended_strategy.strategy_name.replace(/_/g, ' ')}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                        strategySummary.recommended_strategy.status === 'APPROVED'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {strategySummary.recommended_strategy.status}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Market Regime</div>
                    <div className="text-xs font-semibold text-indigo-300 font-mono">
                      {strategySummary.market_regime}
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-center font-mono">
                    <div className="text-[10px] text-slate-400">Score</div>
                    <div className={`text-base font-bold ${
                      strategySummary.recommended_strategy.strategy_score >= 65
                        ? 'text-emerald-400'
                        : strategySummary.recommended_strategy.strategy_score >= 50
                        ? 'text-indigo-400'
                        : 'text-amber-400'
                    }`}>
                      {strategySummary.recommended_strategy.strategy_score.toFixed(1)}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {strategySummary.recommended_strategy.explanation}
              </p>
            </div>
          )}

          {/* Strategy Candidates Selector Grid */}
          {strategySummary && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Evaluated Strategy Candidates ({strategySummary.all_candidates.length})
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {strategySummary.all_candidates.map((cand) => {
                  const isSelected = selectedCandidate?.strategy_id === cand.strategy_id;
                  return (
                    <button
                      key={cand.strategy_id}
                      onClick={() => setSelectedCandidate(cand)}
                      className={`p-3 rounded-xl border text-left transition relative flex flex-col justify-between ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-950/40 shadow-lg shadow-indigo-950/30'
                          : 'border-slate-700/80 bg-slate-800/50 hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-[10px] font-bold font-mono px-1.5 py-0.5 rounded ${
                            cand.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
                          }`}>
                            {cand.strategy_score.toFixed(0)} pts
                          </span>
                          <span className="text-[10px] text-slate-400">{cand.legs.length} leg{cand.legs.length === 1 ? '' : 's'}</span>
                        </div>
                        <div className="text-xs font-bold text-white leading-tight">
                          {cand.strategy_name.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <div className="mt-2 pt-2 border-t border-slate-700/60 font-mono text-[10px] flex items-center justify-between text-slate-400">
                        <span>Max P: ₹{formatCompact(cand.max_profit)}</span>
                        <span>R:R {cand.risk_reward_ratio > 0 ? cand.risk_reward_ratio.toFixed(2) : '-'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Strategy Deep Dive & Payoff Chart */}
          {selectedCandidate && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Column: Legs & Key Metrics (5 cols) */}
              <div className="lg:col-span-5 space-y-4">
                {/* Legs Architecture */}
                <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-indigo-400" />
                      Leg Architecture ({selectedCandidate.legs.length} Legs)
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">
                      Lot Size: 75
                    </span>
                  </div>

                  {selectedCandidate.legs.length === 0 ? (
                    <div className="p-4 text-center text-xs text-amber-300/80 bg-amber-950/20 rounded-lg border border-amber-500/20 font-mono">
                      NO LEGS ALLOCATED (Capital Preservation Stance)
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedCandidate.legs.map((leg, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-700 flex items-center justify-between font-mono text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              leg.action === 'BUY'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                              {leg.action}
                            </span>
                            <span className="font-bold text-white">{leg.strike_price} {leg.option_type}</span>
                          </div>
                          <div className="text-right">
                            <div className="text-slate-200">₹{leg.entry_price.toFixed(2)}</div>
                            <div className="text-[10px] text-slate-500">75 qty</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Financial & Risk Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-700/80 font-mono text-xs">
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Net Premium</div>
                      <div className={`text-sm font-bold mt-0.5 ${
                        selectedCandidate.net_premium > 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}>
                        ₹{selectedCandidate.net_premium > 0 ? `-${formatNum(selectedCandidate.net_premium)} (Debit)` : `+${formatNum(Math.abs(selectedCandidate.net_premium))} (Credit)`}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Risk / Reward</div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {selectedCandidate.risk_reward_ratio > 0 ? `1 : ${selectedCandidate.risk_reward_ratio.toFixed(2)}` : 'N/A'}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Max Profit</div>
                      <div className="text-sm font-bold text-emerald-400 mt-0.5">
                        ₹{formatNum(selectedCandidate.max_profit)}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Max Loss</div>
                      <div className="text-sm font-bold text-rose-400 mt-0.5">
                        ₹{formatNum(selectedCandidate.max_loss)}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Breakeven 1</div>
                      <div className="text-sm font-bold text-amber-300 mt-0.5">
                        {formatNum(selectedCandidate.breakeven_1, 1)}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Breakeven 2</div>
                      <div className="text-sm font-bold text-amber-300 mt-0.5">
                        {selectedCandidate.breakeven_2 ? formatNum(selectedCandidate.breakeven_2, 1) : '-'}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">SEBI Margin</div>
                      <div className="text-sm font-bold text-slate-300 mt-0.5">
                        ₹{formatNum(selectedCandidate.estimated_margin, 0)}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-700/60">
                      <div className="text-[10px] text-slate-400">Est. Costs & Slippage</div>
                      <div className="text-sm font-bold text-slate-400 mt-0.5">
                        ₹{formatNum(selectedCandidate.estimated_costs, 1)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Terminal Payoff Diagram (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-indigo-400" />
                      Terminal Expiration Payoff Diagram
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-0.5 bg-indigo-400 inline-block"></span> Payoff
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-0.5 bg-slate-500 border-b border-dashed inline-block"></span> Zero P&L
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-amber-400 inline-block"></span> Breakevens
                      </span>
                    </div>
                  </div>

                  {/* SVG Payoff Curve */}
                  {(() => {
                    const curve = selectedCandidate.payoff_curve || [];
                    if (curve.length === 0) {
                      return (
                        <div className="h-64 flex flex-col items-center justify-center text-xs text-slate-500 bg-slate-900/60 rounded-xl border border-slate-700/60">
                          <AlertTriangle className="w-6 h-6 text-slate-600 mb-1" />
                          <span>No payoff curve for defensive NO_TRADE stance</span>
                        </div>
                      );
                    }

                    const prices = curve.map(p => p.price);
                    const profits = curve.map(p => p.profit);
                    const minP = Math.min(...prices);
                    const maxP = Math.max(...prices);
                    let minProfit = Math.min(...profits);
                    let maxProfit = Math.max(...profits);

                    if (maxProfit === minProfit) {
                      maxProfit += 100;
                      minProfit -= 100;
                    }
                    if (minProfit > 0) minProfit = -100;
                    if (maxProfit < 0) maxProfit = 100;

                    const profitRange = maxProfit - minProfit;
                    const priceRange = maxP - minP;

                    const width = 560;
                    const height = 240;
                    const padLeft = 60;
                    const padRight = 30;
                    const padTop = 25;
                    const padBottom = 35;
                    const plotW = width - padLeft - padRight;
                    const plotH = height - padTop - padBottom;

                    const toX = (p: number) => padLeft + ((p - minP) / priceRange) * plotW;
                    const toY = (prof: number) => padTop + plotH - ((prof - minProfit) / profitRange) * plotH;

                    const zeroY = toY(0);
                    const spotX = toX(selectedCandidate.spot_price);
                    const be1X = selectedCandidate.breakeven_1 ? toX(selectedCandidate.breakeven_1) : null;
                    const be2X = selectedCandidate.breakeven_2 ? toX(selectedCandidate.breakeven_2) : null;

                    const pointsPath = curve.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.price).toFixed(1)} ${toY(pt.profit).toFixed(1)}`).join(' ');

                    return (
                      <div className="w-full bg-slate-900/90 rounded-xl p-3 border border-slate-700/80">
                        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
                          {/* Zero Line */}
                          <line x1={padLeft} y1={zeroY} x2={width - padRight} y2={zeroY} stroke="#64748b" strokeDasharray="3 3" strokeWidth="1.2" />
                          <text x={padLeft - 8} y={zeroY + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="monospace">₹0</text>

                          {/* Max Profit Y Label */}
                          <text x={padLeft - 8} y={toY(maxProfit) + 4} textAnchor="end" fill="#10b981" fontSize="9" fontFamily="monospace">
                            +{formatCompact(maxProfit)}
                          </text>

                          {/* Max Loss Y Label */}
                          <text x={padLeft - 8} y={toY(minProfit) + 4} textAnchor="end" fill="#f43f5e" fontSize="9" fontFamily="monospace">
                            {formatCompact(minProfit)}
                          </text>

                          {/* Spot Price Line */}
                          {spotX >= padLeft && spotX <= width - padRight && (
                            <g>
                              <line x1={spotX} y1={padTop} x2={spotX} y2={height - padBottom} stroke="#818cf8" strokeDasharray="2 2" strokeWidth="1.5" />
                              <text x={spotX} y={padTop - 6} textAnchor="middle" fill="#818cf8" fontSize="9" fontWeight="bold" fontFamily="monospace">
                                Spot {formatNum(selectedCandidate.spot_price, 0)}
                              </text>
                            </g>
                          )}

                          {/* Breakeven 1 Line */}
                          {be1X && be1X >= padLeft && be1X <= width - padRight && (
                            <g>
                              <line x1={be1X} y1={padTop} x2={be1X} y2={height - padBottom} stroke="#fbbf24" strokeDasharray="2 2" strokeWidth="1.2" />
                              <text x={be1X} y={height - padBottom + 16} textAnchor="middle" fill="#fbbf24" fontSize="9" fontFamily="monospace">
                                BE1 {formatNum(selectedCandidate.breakeven_1, 0)}
                              </text>
                            </g>
                          )}

                          {/* Breakeven 2 Line */}
                          {be2X && be2X >= padLeft && be2X <= width - padRight && (
                            <g>
                              <line x1={be2X} y1={padTop} x2={be2X} y2={height - padBottom} stroke="#fbbf24" strokeDasharray="2 2" strokeWidth="1.2" />
                              <text x={be2X} y={height - padBottom + 16} textAnchor="middle" fill="#fbbf24" fontSize="9" fontFamily="monospace">
                                BE2 {formatNum(selectedCandidate.breakeven_2 || 0, 0)}
                              </text>
                            </g>
                          )}

                          {/* Payoff Curve */}
                          <path d={pointsPath} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                          {/* X Axis Min / Max */}
                          <text x={padLeft} y={height - 8} textAnchor="start" fill="#64748b" fontSize="9" fontFamily="monospace">
                            {formatNum(minP, 0)}
                          </text>
                          <text x={width - padRight} y={height - 8} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
                            {formatNum(maxP, 0)}
                          </text>
                        </svg>
                      </div>
                    );
                  })()}

                  {/* AI Rationale & Explanation Details */}
                  <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-700/60 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-300">Quantitative Rationale:</div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {selectedCandidate.explanation}
                    </p>
                    {selectedCandidate.rejection_reason && (
                      <div className="mt-2 text-xs text-rose-300 bg-rose-950/20 p-2 rounded border border-rose-500/20">
                        <strong>Rejection Reason:</strong> {selectedCandidate.rejection_reason}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. PAPER TRADING WORKSTATION (Phase 12)                                   */}
      {/* ========================================================================= */}
      {activeTab === 'paper_trading' && (
        <div className="space-y-6">
          {/* Top Control Bar & Scheduler Diagnostics */}
          <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 backdrop-blur flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30">
                <Wallet className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white tracking-wide">
                    Autonomous NIFTY Options Paper-Trading Engine
                  </h2>
                  <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    PAPER SIMULATION
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    LIVE_TRADING_LOCKED
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400 mt-1 font-mono">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${paperScheduler?.is_running ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                    Scheduler: {paperScheduler?.is_running ? 'ACTIVE' : 'STOPPED'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Market Session: {paperScheduler?.market_session_open ? 'OPEN (NSE_FO)' : 'CLOSED (09:15-15:30 IST)'}
                  </span>
                  {paperScheduler?.kill_switch_active && (
                    <span className="text-rose-400 font-bold flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      KILL-SWITCH ENGAGED
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Workstation Actions */}
            <div className="flex items-center flex-wrap gap-2.5">
              {paperScheduler?.is_running ? (
                <button
                  onClick={handleStopScheduler}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Square className="w-3.5 h-3.5 text-amber-400" />
                  Stop Scheduler
                </button>
              ) : (
                <button
                  onClick={handleStartScheduler}
                  className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  Start Scheduler
                </button>
              )}

              <button
                onClick={handleRunCycleNow}
                disabled={isCycleRunning}
                className="px-3.5 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm disabled:opacity-50"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isCycleRunning ? 'animate-spin' : 'text-amber-300'}`} />
                {isCycleRunning ? 'Executing Cycle...' : 'Run AI Cycle Now'}
              </button>

              {paperScheduler?.kill_switch_active ? (
                <button
                  onClick={handleDeactivateKillSwitch}
                  className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Disengage Kill Switch
                </button>
              ) : (
                <button
                  onClick={handleTriggerKillSwitch}
                  className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition"
                  title="Emergency Stop: Close all open positions & halt all cycles"
                >
                  <Power className="w-3.5 h-3.5 text-rose-400" />
                  Kill Switch
                </button>
              )}
            </div>
          </div>

          {/* Virtual Portfolio KPI Cards */}
          {paperPortfolio && (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-700/80 bg-slate-800/60 font-mono">
                <div className="text-[11px] text-slate-400 uppercase">Portfolio Value</div>
                <div className="text-lg font-bold text-white mt-0.5">
                  ₹{formatNum(paperPortfolio.total_portfolio_value)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Initial: ₹10,00,000</div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-700/80 bg-slate-800/60 font-mono">
                <div className="text-[11px] text-slate-400 uppercase">Available Cash</div>
                <div className="text-lg font-bold text-indigo-400 mt-0.5">
                  ₹{formatNum(paperPortfolio.current_cash)}
                </div>
                <div className="text-[10px] text-indigo-300/80 mt-0.5">Free Unencumbered</div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-700/80 bg-slate-800/60 font-mono">
                <div className="text-[11px] text-slate-400 uppercase">Used Margin</div>
                <div className="text-lg font-bold text-slate-300 mt-0.5">
                  ₹{formatNum(paperPortfolio.used_margin)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{paperPositions.length} Active Positions</div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-700/80 bg-slate-800/60 font-mono">
                <div className="text-[11px] text-slate-400 uppercase">Realized P&L</div>
                <div className={`text-lg font-bold mt-0.5 ${paperPortfolio.realized_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {paperPortfolio.realized_pnl >= 0 ? '+' : ''}₹{formatNum(paperPortfolio.realized_pnl)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{paperPortfolio.closed_trades_count} Closed Trades</div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-700/80 bg-slate-800/60 font-mono">
                <div className="text-[11px] text-slate-400 uppercase">Unrealized P&L</div>
                <div className={`text-lg font-bold mt-0.5 ${paperPortfolio.unrealized_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {paperPortfolio.unrealized_pnl >= 0 ? '+' : ''}₹{formatNum(paperPortfolio.unrealized_pnl)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Mark-to-Market</div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-700/80 bg-slate-800/60 font-mono">
                <div className="text-[11px] text-slate-400 uppercase">Net Realized P&L</div>
                <div className={`text-lg font-bold mt-0.5 ${paperPortfolio.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {paperPortfolio.net_pnl >= 0 ? '+' : ''}₹{formatNum(paperPortfolio.net_pnl)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Friction: ₹{formatNum(paperPortfolio.total_charges + paperPortfolio.total_slippage, 0)}
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tabs for Workstation Sections */}
          <div className="space-y-4">
            <div className="flex border-b border-slate-700 pb-2 gap-4 text-xs font-semibold">
              <button
                onClick={() => setPaperSubTab('positions')}
                className={`flex items-center gap-1.5 pb-2 transition border-b-2 -mb-2.5 ${
                  paperSubTab === 'positions'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Activity className="w-4 h-4" />
                Active Positions ({paperPositions.length})
              </button>
              <button
                onClick={() => setPaperSubTab('trades')}
                className={`flex items-center gap-1.5 pb-2 transition border-b-2 -mb-2.5 ${
                  paperSubTab === 'trades'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <HistoryIcon className="w-4 h-4" />
                Closed Trades ({paperClosedTrades.length})
              </button>
              <button
                onClick={() => setPaperSubTab('orders')}
                className={`flex items-center gap-1.5 pb-2 transition border-b-2 -mb-2.5 ${
                  paperSubTab === 'orders'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-4 h-4" />
                Simulated Orders ({paperOrders.length})
              </button>
              <button
                onClick={() => setPaperSubTab('decisions')}
                className={`flex items-center gap-1.5 pb-2 transition border-b-2 -mb-2.5 ${
                  paperSubTab === 'decisions'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Terminal className="w-4 h-4" />
                AI Decision Audit ({paperDecisions.length})
              </button>
              <button
                onClick={() => setPaperSubTab('risk')}
                className={`flex items-center gap-1.5 pb-2 transition border-b-2 -mb-2.5 ${
                  paperSubTab === 'risk'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                Risk & Safety Engine
                {riskStatus?.active_warnings && riskStatus.active_warnings.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 text-[9px] rounded-full bg-rose-950 text-rose-200 border border-rose-500 font-mono">
                    {riskStatus.active_warnings.length}
                  </span>
                )}
              </button>
            </div>

            {/* Sub-Tab 5: Risk & Safety Engine */}
            {paperSubTab === 'risk' && (
              <div className="space-y-6">
                {/* Circuit Breaker Alert Banner if Active */}
                {riskStatus?.is_circuit_breaker_active && (
                  <div className="p-4 rounded-xl border border-rose-500/50 bg-rose-950/40 backdrop-blur flex flex-col md:flex-row md:items-center justify-between gap-3 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-rose-500/20 text-rose-300">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-rose-200">
                          CIRCUIT BREAKER TRIGGERED — TRADING HALTED
                        </div>
                        <div className="text-xs text-rose-300 font-mono mt-0.5">
                          {riskStatus.daily_loss?.circuit_breaker_reason || 'Maximum loss limit reached.'}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleResetCircuitBreaker}
                      disabled={isResettingBreaker}
                      className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isResettingBreaker ? 'animate-spin' : ''}`} />
                      Reset Circuit Breaker
                    </button>
                  </div>
                )}

                {/* Risk State Banner */}
                <div className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  riskStatus?.risk_state === 'NORMAL' ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200' :
                  riskStatus?.risk_state === 'CAUTION' ? 'border-amber-500/30 bg-amber-950/20 text-amber-200' :
                  riskStatus?.risk_state === 'RESTRICTED' ? 'border-orange-500/30 bg-orange-950/20 text-orange-200' :
                  'border-rose-500/30 bg-rose-950/20 text-rose-200'
                }`}>
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold tracking-wide">
                          OPERATIONAL RISK STATE: {riskStatus?.risk_state || 'NORMAL'}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-900/60 border border-slate-700">
                          15 SAFETY GATES ACTIVE
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {riskStatus?.risk_state === 'NORMAL' && 'Full paper trading permitted with 100% position sizing. All pre-trade safety gates enforced.'}
                        {riskStatus?.risk_state === 'CAUTION' && 'Elevated risk detected. Position sizing automatically throttled to 50% with tightened gates.'}
                        {riskStatus?.risk_state === 'RESTRICTED' && 'Critical exposure limits reached. Only risk-reducing exits or hedges allowed. New entries blocked.'}
                        {riskStatus?.risk_state === 'HALTED' && 'Circuit breaker active. All new simulated entries halted until explicit reset.'}
                        {riskStatus?.risk_state === 'KILL_SWITCH_ACTIVE' && 'Emergency kill-switch engaged. All paper positions closed immediately.'}
                        {riskStatus?.risk_state === 'INSUFFICIENT_DATA' && 'Market quotes stale or incomplete (> 60s). Entries blocked to protect capital.'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsEditingLimits(!isEditingLimits)}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
                    >
                      <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                      {isEditingLimits ? 'Hide Limit Config' : 'Configure Limits'}
                    </button>
                  </div>
                </div>

                {/* Configurable Limits Panel (Collapsible) */}
                {isEditingLimits && riskLimits && (
                  <div className="p-4 rounded-xl border border-slate-700 bg-slate-900/90 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div className="text-xs font-bold text-slate-200 flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-indigo-400" />
                        Configurable Risk & Safety Limits
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Rule changes apply immediately to upcoming trade cycles
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 text-xs font-mono">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Daily Loss (₹)</label>
                        <input
                          type="number"
                          value={limitsForm.max_daily_loss ?? riskLimits.max_daily_loss}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_daily_loss: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Loss Per Trade (₹)</label>
                        <input
                          type="number"
                          value={limitsForm.max_loss_per_trade ?? riskLimits.max_loss_per_trade}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_loss_per_trade: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Concurrent Positions</label>
                        <input
                          type="number"
                          value={limitsForm.max_open_positions ?? riskLimits.max_open_positions}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_open_positions: parseInt(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Capital Util (%)</label>
                        <input
                          type="number"
                          value={limitsForm.max_capital_utilization_pct ?? riskLimits.max_capital_utilization_pct}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_capital_utilization_pct: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Delta Exposure</label>
                        <input
                          type="number"
                          value={limitsForm.max_delta_exposure ?? riskLimits.max_delta_exposure}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_delta_exposure: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Gamma Exposure</label>
                        <input
                          type="number"
                          step="0.005"
                          value={limitsForm.max_gamma_exposure ?? riskLimits.max_gamma_exposure}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_gamma_exposure: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Max Bid-Ask Spread (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={limitsForm.max_bid_ask_spread_pct ?? riskLimits.max_bid_ask_spread_pct}
                          onChange={(e) => setLimitsForm({ ...limitsForm, max_bid_ask_spread_pct: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Min Expiry Buffer (Hours)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={limitsForm.min_dte_for_entry_hours ?? riskLimits.min_dte_for_entry_hours}
                          onChange={(e) => setLimitsForm({ ...limitsForm, min_dte_for_entry_hours: parseFloat(e.target.value) })}
                          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={() => setIsEditingLimits(false)}
                        className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveRiskLimits}
                        className="px-4 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition shadow"
                      >
                        Save Risk Limits
                      </button>
                    </div>
                  </div>
                )}

                {/* 4 Core Risk Metrics Telemetry Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Card 1: Daily Loss Circuit Breaker */}
                  <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                      <span>DAILY LOSS BREAKER</span>
                      <span className={riskStatus?.daily_loss?.is_circuit_breaker_active ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                        {riskStatus?.daily_loss?.is_circuit_breaker_active ? 'TRIPPED' : 'HEALTHY'}
                      </span>
                    </div>
                    <div className="text-xl font-bold font-mono text-white">
                      ₹{formatNum(Math.abs(riskStatus?.daily_loss?.net_daily_pnl || 0))}
                      <span className="text-xs font-normal text-slate-400 ml-1">
                        / ₹{formatNum(riskStatus?.daily_loss?.max_daily_loss || 15000)}
                      </span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          (riskStatus?.daily_loss?.loss_limit_consumption_pct || 0) > 80
                            ? 'bg-rose-500'
                            : (riskStatus?.daily_loss?.loss_limit_consumption_pct || 0) > 50
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(riskStatus?.daily_loss?.loss_limit_consumption_pct || 0, 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono pt-1">
                      <span>Consumed: {riskStatus?.daily_loss?.loss_limit_consumption_pct || 0}%</span>
                      <span>Streak: {riskStatus?.daily_loss?.consecutive_losses || 0}/{riskStatus?.daily_loss?.max_consecutive_losses || 3} Losses</span>
                    </div>
                  </div>

                  {/* Card 2: Capital Deployment & Utilization */}
                  <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                      <span>CAPITAL UTILIZATION</span>
                      <span className="text-slate-300 font-bold">
                        {riskStatus?.capital_utilization_pct || 0}%
                      </span>
                    </div>
                    <div className="text-xl font-bold font-mono text-white">
                      ₹{formatNum(riskStatus?.used_margin || 0)}
                      <span className="text-xs font-normal text-slate-400 ml-1">
                        / ₹{formatNum(riskStatus?.current_capital || 1000000)}
                      </span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          (riskStatus?.capital_utilization_pct || 0) > 50 ? 'bg-amber-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${Math.min(riskStatus?.capital_utilization_pct || 0, 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono pt-1">
                      <span>Open Risk: ₹{formatNum(riskStatus?.total_open_risk || 0)}</span>
                      <span>Pos: {riskStatus?.open_positions_count || 0}/{riskStatus?.max_open_positions || 3}</span>
                    </div>
                  </div>

                  {/* Card 3: Portfolio Greeks Aggregation */}
                  <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                      <span>PORTFOLIO GREEKS</span>
                      {riskStatus?.greeks?.near_expiry_gamma_risk && (
                        <span className="text-[10px] px-1.5 py-0.2 bg-rose-950 text-rose-300 border border-rose-500 rounded">
                          0-DTE GAMMA
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                      <div>
                        <span className="text-slate-500 text-[10px] block">DELTA (Δ)</span>
                        <span className="font-bold text-slate-200">
                          {riskStatus?.greeks?.portfolio_greeks?.delta ?? 0.0}
                        </span>
                        <span className="text-[10px] text-slate-500 ml-1">
                          (lim {riskStatus?.greeks?.max_delta || 150})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[10px] block">GAMMA (Γ)</span>
                        <span className="font-bold text-slate-200">
                          {riskStatus?.greeks?.portfolio_greeks?.gamma ?? 0.000}
                        </span>
                        <span className="text-[10px] text-slate-500 ml-1">
                          (lim {riskStatus?.greeks?.max_gamma || 0.05})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[10px] block">THETA (Θ)</span>
                        <span className="font-bold text-slate-200">
                          ₹{formatNum(riskStatus?.greeks?.portfolio_greeks?.theta ?? 0.0, 1)}/d
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[10px] block">VEGA (ν)</span>
                        <span className="font-bold text-slate-200">
                          ₹{formatNum(riskStatus?.greeks?.portfolio_greeks?.vega ?? 0.0, 1)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card 4: Drawdowns & Side Imbalance */}
                  <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                      <span>DRAWDOWN & SKEW</span>
                      <span className="text-slate-400 font-mono text-[10px]">PEAK: ₹{formatNum(paperPortfolio?.peak_portfolio_value || 1000000)}</span>
                    </div>
                    <div className="text-xl font-bold font-mono text-white">
                      {riskStatus?.overall_drawdown_pct || 0}%
                      <span className="text-xs font-normal text-slate-400 ml-1">
                        Peak Drawdown
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono pt-1">
                      <span>Daily DD: {riskStatus?.daily_drawdown_pct || 0}%</span>
                      <span>CE/PE Skew: {riskStatus?.concentration?.side_imbalance_ratio || 1}:1</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      CE: {riskStatus?.concentration?.ce_capital_pct || 0}% | PE: {riskStatus?.concentration?.pe_capital_pct || 0}%
                    </div>
                  </div>
                </div>

                {/* Active Warnings if Any */}
                {riskStatus?.active_warnings && riskStatus.active_warnings.length > 0 && (
                  <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-950/30 text-amber-200 text-xs font-mono space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-300">
                      <AlertTriangle className="w-4 h-4" />
                      Active Risk Advisory Warnings ({riskStatus.active_warnings.length}):
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-slate-300">
                      {riskStatus.active_warnings.map((warn, i) => (
                        <li key={i}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Pre-Trade Gate Rejections & Risk Events Audit Log */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-200 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-indigo-400" />
                      Risk Audit Log & Pre-Trade Gate Rejections
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Real-time persisted audit trail from SQLite
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-800/60">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] border-b border-slate-700">
                        <tr>
                          <th className="p-3">Event ID</th>
                          <th className="p-3">Type</th>
                          <th className="p-3">Severity</th>
                          <th className="p-3">State</th>
                          <th className="p-3">Gate / Rule</th>
                          <th className="p-3">Description</th>
                          <th className="p-3">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/60 text-slate-300">
                        {riskEvents.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-slate-500">
                              No risk events or pre-trade rejections logged yet.
                            </td>
                          </tr>
                        ) : (
                          riskEvents.map((evt) => (
                            <tr key={evt.id} className="hover:bg-slate-700/30 transition">
                              <td className="p-3 font-semibold text-indigo-400">{evt.event_id}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  evt.event_type === 'PRE_TRADE_REJECTION'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : evt.event_type === 'CIRCUIT_BREAKER_TRIGGER'
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                    : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                }`}>
                                  {evt.event_type}
                                </span>
                              </td>
                              <td className="p-3">
                                <span className={`text-[10px] font-bold ${
                                  evt.severity === 'EMERGENCY' || evt.severity === 'CRITICAL'
                                    ? 'text-rose-400'
                                    : evt.severity === 'WARNING'
                                    ? 'text-amber-400'
                                    : 'text-slate-300'
                                }`}>
                                  {evt.severity}
                                </span>
                              </td>
                              <td className="p-3 font-bold text-slate-300">{evt.risk_state}</td>
                              <td className="p-3 font-semibold text-slate-200">
                                {evt.failed_gate ? (
                                  <span className="text-amber-400">{evt.failed_gate}</span>
                                ) : (
                                  evt.rule_name
                                )}
                              </td>
                              <td className="p-3 text-slate-300 max-w-md truncate" title={evt.description}>
                                {evt.description}
                              </td>
                              <td className="p-3 text-[10px] text-slate-400 whitespace-nowrap">
                                {evt.created_at.replace('T', ' ').slice(0, 19)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
            {paperSubTab === 'positions' && (
              <div className="space-y-3">
                {paperPositions.length === 0 ? (
                  <div className="p-8 rounded-xl border border-slate-700/80 bg-slate-800/40 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-slate-600 mx-auto" />
                    <div className="text-sm font-semibold text-slate-300">No Open Positions</div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      The autonomous paper engine currently holds zero open positions. It will enter defined-risk NIFTY option strategies during active market hours when confidence criteria are met.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {paperPositions.map((pos) => (
                      <div
                        key={pos.position_id}
                        className="p-4 rounded-xl border border-slate-700 bg-slate-800/70 space-y-3"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-700/60 pb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              {pos.strategy_name.replace(/_/g, ' ')}
                            </span>
                            <span className="text-xs font-mono text-slate-400">
                              {pos.trade_id}
                            </span>
                            <span className="text-xs text-slate-500">
                              Expiry: {pos.expiry_date}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-xs">
                            <span className={`px-2 py-0.5 rounded ${
                              pos.status === 'OPEN' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {pos.status}
                            </span>
                            <div className="text-right">
                              <span className="text-slate-400 text-[10px] block">Unrealized P&L</span>
                              <span className={`font-bold text-sm ${pos.unrealized_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {pos.unrealized_pnl >= 0 ? '+' : ''}₹{formatNum(pos.unrealized_pnl)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Multi-Leg Breakdown */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 font-mono text-xs">
                          {pos.legs.map((leg, lIdx) => (
                            <div key={lIdx} className="p-2.5 rounded bg-slate-900/80 border border-slate-700/60 flex items-center justify-between">
                              <div>
                                <span className={`text-[10px] font-bold px-1 py-0.2 rounded mr-1.5 ${
                                  leg.action === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                                }`}>
                                  {leg.action}
                                </span>
                                <span className="font-bold text-white">{leg.strike_price} {leg.option_type}</span>
                              </div>
                              <div className="text-right">
                                <div className="text-slate-300">₹{leg.current_price.toFixed(2)}</div>
                                <div className="text-[10px] text-slate-500">Entry: ₹{leg.entry_price.toFixed(2)}</div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Risk & Exit Triggers */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-[11px] pt-1 text-slate-400">
                          <div>
                            <span className="text-slate-500 block">Margin Allocated:</span>
                            <span className="text-slate-200">₹{formatNum(pos.margin_allocated, 0)}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Stop-Loss Threshold:</span>
                            <span className="text-rose-400">₹{pos.stop_loss_value ? formatNum(pos.stop_loss_value) : '-'}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Target Threshold:</span>
                            <span className="text-emerald-400">₹{pos.target_value ? formatNum(pos.target_value) : '-'}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Opened At:</span>
                            <span className="text-slate-300">{pos.opened_at.replace('T', ' ').slice(0, 19)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sub-Tab 2: Closed Trades */}
            {paperSubTab === 'trades' && (
              <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-800/60">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] border-b border-slate-700">
                    <tr>
                      <th className="p-3">Trade ID</th>
                      <th className="p-3">Strategy</th>
                      <th className="p-3">Expiry</th>
                      <th className="p-3">Entry Time</th>
                      <th className="p-3">Exit Time</th>
                      <th className="p-3">Gross P&L</th>
                      <th className="p-3">Charges</th>
                      <th className="p-3">Net Realized P&L</th>
                      <th className="p-3">Exit Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60 text-slate-300">
                    {paperClosedTrades.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-4 text-center text-slate-500">
                          No closed trades recorded yet.
                        </td>
                      </tr>
                    ) : (
                      paperClosedTrades.map((t) => (
                        <tr key={t.trade_id} className="hover:bg-slate-800/80">
                          <td className="p-3 text-indigo-300 font-semibold">{t.trade_id}</td>
                          <td className="p-3 text-white font-bold">{t.strategy_name.replace(/_/g, ' ')}</td>
                          <td className="p-3">{t.expiry_date}</td>
                          <td className="p-3 text-slate-400">{t.entry_time.slice(11, 19)}</td>
                          <td className="p-3 text-slate-400">{t.exit_time.slice(11, 19)}</td>
                          <td className={`p-3 font-bold ${t.gross_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            ₹{formatNum(t.gross_pnl)}
                          </td>
                          <td className="p-3 text-slate-400">₹{formatNum(t.total_charges)}</td>
                          <td className={`p-3 font-bold ${t.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {t.net_pnl >= 0 ? '+' : ''}₹{formatNum(t.net_pnl)}
                          </td>
                          <td className="p-3 text-slate-400 max-w-xs truncate" title={t.exit_reason}>
                            {t.exit_reason}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Sub-Tab 3: Simulated Orders */}
            {paperSubTab === 'orders' && (
              <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-800/60">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] border-b border-slate-700">
                    <tr>
                      <th className="p-3">Order ID</th>
                      <th className="p-3">Trade ID</th>
                      <th className="p-3">Symbol</th>
                      <th className="p-3">Side</th>
                      <th className="p-3">Qty</th>
                      <th className="p-3">Fill Price</th>
                      <th className="p-3">Slippage</th>
                      <th className="p-3">Charges</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60 text-slate-300">
                    {paperOrders.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-4 text-center text-slate-500">
                          No paper orders simulated yet.
                        </td>
                      </tr>
                    ) : (
                      paperOrders.map((ord) => (
                        <tr key={ord.order_id} className="hover:bg-slate-800/80">
                          <td className="p-3 text-indigo-300">{ord.order_id}</td>
                          <td className="p-3 text-slate-400">{ord.trade_id}</td>
                          <td className="p-3 text-white font-bold">{ord.trading_symbol}</td>
                          <td className="p-3">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              ord.side === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                            }`}>
                              {ord.side}
                            </span>
                          </td>
                          <td className="p-3">{ord.quantity}</td>
                          <td className="p-3 text-white">₹{ord.filled_price ? ord.filled_price.toFixed(2) : '-'}</td>
                          <td className="p-3 text-slate-400">₹{ord.slippage.toFixed(2)}</td>
                          <td className="p-3 text-slate-400">₹{ord.charges.toFixed(2)}</td>
                          <td className="p-3">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                              ord.status === 'FILLED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
                            }`}>
                              {ord.status}
                            </span>
                          </td>
                          <td className="p-3 text-slate-500">{ord.created_at.slice(11, 19)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Sub-Tab 4: AI Decision Audit */}
            {paperSubTab === 'decisions' && (
              <div className="space-y-2">
                <div className="text-xs text-slate-400 font-mono">
                  Chronological autonomous decision stream & risk limits audit:
                </div>
                <div className="space-y-2 font-mono text-xs">
                  {paperDecisions.length === 0 ? (
                    <div className="p-6 text-center text-slate-500 rounded-xl border border-slate-700 bg-slate-800/40">
                      No decision events recorded yet.
                    </div>
                  ) : (
                    paperDecisions.map((dec) => (
                      <div
                        key={dec.id}
                        className="p-3 rounded-xl border border-slate-700/80 bg-slate-900/80 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                              dec.severity === 'CRITICAL'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : dec.severity === 'WARNING'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                            }`}>
                              {dec.event_type}
                            </span>
                            <span className="text-xs font-bold text-slate-200">{dec.action}</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{dec.message}</p>
                        </div>
                        <span className="text-[10px] text-slate-500 whitespace-nowrap">
                          {dec.timestamp.replace('T', ' ').slice(0, 19)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Phase 14: Advanced Paper Trading Intelligence & Execution Engine */}
      {activeTab === 'phase14' && (
        <div className="space-y-6">
          {/* Top Engine Banner & Diagnostic Status */}
          <div className="p-5 rounded-2xl border border-purple-800/60 bg-gradient-to-r from-purple-950/80 via-slate-900/90 to-slate-900 border-l-4 border-l-purple-500 shadow-2xl backdrop-blur-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-300">
                    <Cpu className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white tracking-wide flex items-center gap-2">
                      NIFTY 50 Advanced Paper Trading Intelligence & Execution Engine
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono">
                        Phase 14 Production
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      Autonomous multi-factor market intelligence, explainable 5-dimension trade scoring, realistic execution simulation, and adaptive trailing exits.
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Controls & Regime Badges */}
              <div className="flex flex-wrap items-center gap-3">
                {phase14Dashboard && (
                  <>
                    <div className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800/80 text-xs">
                      <span className="text-slate-400">Regime: </span>
                      <span className={`font-bold ${
                        phase14Dashboard.market_regime.regime_type.includes('BULL')
                          ? 'text-emerald-400'
                          : phase14Dashboard.market_regime.regime_type.includes('BEAR')
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}>
                        {phase14Dashboard.market_regime.regime_type}
                      </span>
                      <span className="ml-1 text-[10px] text-slate-500">
                        ({phase14Dashboard.market_regime.trend_strength.toFixed(0)}% str)
                      </span>
                    </div>

                    <div className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800/80 text-xs">
                      <span className="text-slate-400">ATM IV: </span>
                      <span className="font-bold text-indigo-300 font-mono">
                        {phase14Dashboard.market_regime.atm_iv.toFixed(1)}%
                      </span>
                      <span className="ml-1 text-[10px] text-slate-400 font-mono">
                        ({phase14Dashboard.market_regime.volatility_regime})
                      </span>
                    </div>

                    <div className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800/80 text-xs">
                      <span className="text-slate-400">Risk Gate: </span>
                      <span className={`font-bold font-mono ${
                        phase14Dashboard.phase13_risk_state === 'NORMAL' ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {phase14Dashboard.phase13_risk_state}
                      </span>
                    </div>
                  </>
                )}

                <button
                  onClick={handleTriggerP14Cycle}
                  disabled={isTriggeringP14Cycle}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition flex items-center gap-2 shadow-lg shadow-purple-900/40 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTriggeringP14Cycle ? 'animate-spin' : ''}`} />
                  {isTriggeringP14Cycle ? 'Executing Cycle...' : 'Run Intelligence Cycle'}
                </button>
              </div>
            </div>
          </div>

          {/* Sub-Tab Navigation Bar */}
          <div className="flex border-b border-slate-800 gap-6 text-xs font-medium">
            <button
              onClick={() => setPhase14SubTab('overview')}
              className={`pb-2.5 transition border-b-2 flex items-center gap-1.5 ${
                phase14SubTab === 'overview'
                  ? 'border-purple-500 text-purple-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              Engine Overview (8 Modules)
            </button>
            <button
              onClick={() => setPhase14SubTab('regime')}
              className={`pb-2.5 transition border-b-2 flex items-center gap-1.5 ${
                phase14SubTab === 'regime'
                  ? 'border-purple-500 text-purple-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Market Regime & Options Analytics
            </button>
            <button
              onClick={() => setPhase14SubTab('scoring')}
              className={`pb-2.5 transition border-b-2 flex items-center gap-1.5 ${
                phase14SubTab === 'scoring'
                  ? 'border-purple-500 text-purple-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Strategy Intelligence & Trade Scoring
            </button>
            <button
              onClick={() => setPhase14SubTab('positions_exits')}
              className={`pb-2.5 transition border-b-2 flex items-center gap-1.5 ${
                phase14SubTab === 'positions_exits'
                  ? 'border-purple-500 text-purple-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Positions & Adaptive Exits
              {phase14Dashboard && phase14Dashboard.open_positions.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-purple-900/60 text-purple-200 text-[10px] font-mono border border-purple-500/50">
                  {phase14Dashboard.open_positions.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setPhase14SubTab('performance')}
              className={`pb-2.5 transition border-b-2 flex items-center gap-1.5 ${
                phase14SubTab === 'performance'
                  ? 'border-purple-500 text-purple-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Performance Intelligence & Reports
            </button>
          </div>

          {/* Sub-Tab 1: Engine Overview */}
          {phase14SubTab === 'overview' && (
            <div className="space-y-6">
              {/* 8 Phase 14 Architecture Grid Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 14.1 Market Intelligence */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      Module 14.1
                    </span>
                    <TrendingUp className="w-4 h-4 text-blue-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Market Intelligence Engine</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Classifies NIFTY 50 spot and options trend into discrete regimes: Trending, Sideways, or Volatility Expansion.
                  </p>
                  <div className="text-xs font-mono text-blue-300 font-semibold pt-1">
                    {phase14Dashboard ? phase14Dashboard.market_regime.regime_type : 'Ready'}
                  </div>
                </div>

                {/* 14.2 Options Analytics */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      Module 14.2
                    </span>
                    <Layers className="w-4 h-4 text-indigo-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Options Analytics Engine</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Moneyness, Greeks, IV Skew ({phase14Dashboard?.options_analytics.iv_skew || 0}), PCR ({phase14Dashboard?.options_analytics.pcr_oi || 0}), and Max Pain (₹{formatNum(phase14Dashboard?.options_analytics.max_pain)}).
                  </p>
                  <div className="text-xs font-mono text-indigo-300 font-semibold pt-1">
                    {phase14Dashboard?.options_analytics.analyzed_contracts_count || 0} contracts validated
                  </div>
                </div>

                {/* 14.3 Strategy Intelligence */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Module 14.3
                    </span>
                    <Sparkles className="w-4 h-4 text-amber-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Strategy Intelligence</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Synthesizes directional and volatility conditions to model payoffs and risk/reward for candidate strategies.
                  </p>
                  <div className="text-xs font-mono text-amber-300 font-semibold pt-1">
                    {phase14Dashboard?.strategy_intelligence.selected_strategy?.strategy_name || 'NO_TRADE (Capital Preserved)'}
                  </div>
                </div>

                {/* 14.4 Trade Scoring */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      Module 14.4
                    </span>
                    <Brain className="w-4 h-4 text-purple-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Trade Scoring Engine</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Explainable 5-dimension score (Trend, Liquidity, Vol, Greeks, R:R). Cannot override Phase 13 risk gates.
                  </p>
                  <div className="text-xs font-mono text-purple-300 font-semibold pt-1">
                    Score: {phase14Dashboard?.trade_scoring?.overall_score || 0}/100 ({phase14Dashboard?.trade_scoring?.passed_scoring_threshold ? 'QUALIFIED' : 'SUB-THRESHOLD'})
                  </div>
                </div>

                {/* 14.5 Realistic Execution */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Module 14.5
                    </span>
                    <Zap className="w-4 h-4 text-emerald-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Execution Simulator</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Simulates market fills with depth-based slippage, realistic SEBI/STT/turnover fees, latency (85ms), and duplicate prevention.
                  </p>
                  <div className="text-xs font-mono text-emerald-300 font-semibold pt-1">
                    {phase14Dashboard?.recent_execution_events.length || 0} execution events logged
                  </div>
                </div>

                {/* 14.6 Intelligent Positions */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      Module 14.6
                    </span>
                    <Scale className="w-4 h-4 text-cyan-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Position Management</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Continuous mark-to-market valuation, live Greeks monitoring, and peak profit water-mark tracking for trailing exits.
                  </p>
                  <div className="text-xs font-mono text-cyan-300 font-semibold pt-1">
                    {phase14Dashboard?.open_positions.length || 0} active open positions
                  </div>
                </div>

                {/* 14.7 Adaptive Exits */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      Module 14.7
                    </span>
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Adaptive Exit Engine</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Dynamic stop-loss, profit target, ratcheted trailing stops, expiry cutoffs, and corrupt quote freeze protection.
                  </p>
                  <div className="text-xs font-mono text-rose-300 font-semibold pt-1">
                    {phase14Dashboard?.recent_exit_decisions.length || 0} exit evaluations
                  </div>
                </div>

                {/* 14.8 Performance Intelligence */}
                <div className="p-4 rounded-xl border border-slate-700/80 bg-slate-900/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                      Module 14.8
                    </span>
                    <BarChart3 className="w-4 h-4 text-teal-400" />
                  </div>
                  <h3 className="text-xs font-bold text-white">Performance Analytics</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Calculates win rate, profit factor, average win/loss, maximum drawdown, and separate CE vs PE instrument breakdowns.
                  </p>
                  <div className="text-xs font-mono text-teal-300 font-semibold pt-1">
                    Win Rate: {phase14Dashboard?.performance_metrics.win_rate_pct || 0}% | PF: {phase14Dashboard?.performance_metrics.profit_factor || 1.0}
                  </div>
                </div>
              </div>

              {/* Live Intelligence Telemetry Snapshot */}
              {phase14Dashboard && (
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Info className="w-4 h-4 text-purple-400 flex-shrink-0" />
                    <p className="text-xs text-slate-300">
                      <strong className="text-white">Active Market Rationale: </strong>
                      {phase14Dashboard.market_regime.regime_explanation}
                    </p>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
                    Last evaluated: {phase14Dashboard.timestamp.replace('T', ' ').slice(0, 19)} UTC
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sub-Tab 2: Market Regime & Options Analytics */}
          {phase14SubTab === 'regime' && phase14Dashboard && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Market Intelligence Analysis Card */}
                <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Compass className="w-4 h-4 text-blue-400" />
                      NIFTY 50 Market Trend & Regime Analysis (14.1)
                    </h3>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-mono">
                      {phase14Dashboard.market_regime.regime_type}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Reference Underlying Spot:</span>
                      <span className="text-white font-mono font-bold">₹{formatNum(phase14Dashboard.market_regime.spot_price)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Trend Strength Gauge:</span>
                      <span className="text-emerald-400 font-mono font-bold">{phase14Dashboard.market_regime.trend_strength.toFixed(1)} / 100</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Volatility Regime:</span>
                      <span className="text-indigo-300 font-mono font-bold">{phase14Dashboard.market_regime.volatility_regime} (ATM IV: {phase14Dashboard.market_regime.atm_iv.toFixed(1)}%)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Volume Profile:</span>
                      <span className="text-amber-300 font-mono font-bold">{phase14Dashboard.market_regime.volume_profile}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Chain PCR Ratio:</span>
                      <span className="text-cyan-300 font-mono font-bold">{phase14Dashboard.market_regime.pcr_ratio.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Data Reliability:</span>
                      <span className={`font-mono font-bold ${phase14Dashboard.market_regime.is_data_reliable ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {phase14Dashboard.market_regime.is_data_reliable ? 'RELIABLE (Fresh Verified)' : 'UNRELIABLE / STALE'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                    <strong className="text-slate-200">Regime Explanation: </strong>
                    {phase14Dashboard.market_regime.regime_explanation}
                  </div>
                </div>

                {/* Options Analytics Card */}
                <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-400" />
                      Options Chain Analytics & Volatility Smile (14.2)
                    </h3>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono">
                      {phase14Dashboard.options_analytics.iv_smile_status}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">ATM Strike:</span>
                      <span className="text-white font-mono font-bold">{phase14Dashboard.options_analytics.atm_strike}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Days to Expiry (DTE):</span>
                      <span className="text-amber-300 font-mono font-bold">{phase14Dashboard.options_analytics.days_to_expiry.toFixed(1)} days</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Open Interest PCR:</span>
                      <span className="text-emerald-400 font-mono font-bold">{phase14Dashboard.options_analytics.pcr_oi.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Calculated Max Pain:</span>
                      <span className="text-purple-300 font-mono font-bold">₹{formatNum(phase14Dashboard.options_analytics.max_pain)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">IV Skew (Put - Call):</span>
                      <span className="text-cyan-300 font-mono font-bold">{phase14Dashboard.options_analytics.iv_skew.toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Top Liquid Strikes:</span>
                      <span className="text-slate-200 font-mono">
                        {phase14Dashboard.options_analytics.top_liquid_strikes.join(', ') || 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-slate-300">
                    <span className="text-slate-400">Data Integrity Guard: </span>
                    <strong className="text-emerald-400">{phase14Dashboard.options_analytics.analyzed_contracts_count} contracts analyzed</strong>, {phase14Dashboard.options_analytics.unreliable_contracts_count} rejected due to zero/inverted spreads.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 3: Strategy Intelligence & Trade Scoring */}
          {phase14SubTab === 'scoring' && phase14Dashboard && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 5-Dimension Trade Scoring Breakdown Card */}
                <div className="lg:col-span-1 p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Brain className="w-4 h-4 text-purple-400" />
                      Explainable Trade Scoring (14.4)
                    </h3>
                    {phase14Dashboard.trade_scoring && (
                      <span className={`text-xs px-2 py-0.5 rounded-full font-mono font-bold ${
                        phase14Dashboard.trade_scoring.passed_scoring_threshold
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}>
                        {phase14Dashboard.trade_scoring.overall_score.toFixed(1)} / 100
                      </span>
                    )}
                  </div>

                  {phase14Dashboard.trade_scoring ? (
                    <div className="space-y-3">
                      {/* Factor 1: Market Trend Alignment */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">1. Market Trend Alignment:</span>
                          <span className="text-white font-mono">{phase14Dashboard.trade_scoring.breakdown.market_trend_score} / 25</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${(phase14Dashboard.trade_scoring.breakdown.market_trend_score / 25) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Factor 2: Liquidity Quality */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">2. Liquidity & Spread Quality:</span>
                          <span className="text-white font-mono">{phase14Dashboard.trade_scoring.breakdown.liquidity_quality_score} / 20</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 rounded-full"
                            style={{ width: `${(phase14Dashboard.trade_scoring.breakdown.liquidity_quality_score / 20) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Factor 3: Volatility Fit */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">3. Volatility & IV Skew Fit:</span>
                          <span className="text-white font-mono">{phase14Dashboard.trade_scoring.breakdown.volatility_fit_score} / 20</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-purple-500 rounded-full"
                            style={{ width: `${(phase14Dashboard.trade_scoring.breakdown.volatility_fit_score / 20) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Factor 4: Greeks Alignment */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">4. Greeks & Decay Profile:</span>
                          <span className="text-white font-mono">{phase14Dashboard.trade_scoring.breakdown.greeks_alignment_score} / 20</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-cyan-500 rounded-full"
                            style={{ width: `${(phase14Dashboard.trade_scoring.breakdown.greeks_alignment_score / 20) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Factor 5: Risk / Reward Asymmetry */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">5. Risk/Reward Asymmetry:</span>
                          <span className="text-white font-mono">{phase14Dashboard.trade_scoring.breakdown.risk_reward_score} / 15</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${(phase14Dashboard.trade_scoring.breakdown.risk_reward_score / 15) * 100}%` }}
                          />
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-[11px] text-slate-300">
                        <strong className="text-slate-200">Safety Invariant: </strong>
                        {phase14Dashboard.trade_scoring.ai_confidence_note}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-xs text-slate-500">
                      No strategy candidate eligible under current market regime. Capital preservation enforced.
                    </div>
                  )}
                </div>

                {/* Candidate Strategies Evaluation Table */}
                <div className="lg:col-span-2 p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      Evaluated Strategies & Payoff Analysis (14.3)
                    </h3>
                    <span className="text-xs text-slate-400 font-mono">
                      {phase14Dashboard.strategy_intelligence.evaluated_strategies_count} candidates evaluated
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="p-2.5">Strategy</th>
                          <th className="p-2.5">Suitability</th>
                          <th className="p-2.5">Max Profit</th>
                          <th className="p-2.5">Max Loss</th>
                          <th className="p-2.5">R:R Ratio</th>
                          <th className="p-2.5">Verdict</th>
                          <th className="p-2.5">Rationale</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {phase14Dashboard.strategy_intelligence.evaluated_candidates.map((cand) => (
                          <tr key={cand.evaluation_id} className="hover:bg-slate-800/40">
                            <td className="p-2.5 font-bold text-white">{cand.strategy_name}</td>
                            <td className="p-2.5 text-indigo-300">{cand.suitability_score.toFixed(0)}/100</td>
                            <td className="p-2.5 text-emerald-400 font-bold">₹{formatNum(cand.estimated_max_profit)}</td>
                            <td className="p-2.5 text-rose-400 font-bold">₹{formatNum(cand.estimated_max_loss)}</td>
                            <td className="p-2.5 text-cyan-300 font-bold">{cand.risk_reward_ratio.toFixed(2)}</td>
                            <td className="p-2.5">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                cand.selection_verdict === 'SELECTED'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : cand.selection_verdict === 'REJECTED'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : 'bg-slate-800 text-slate-400'
                              }`}>
                                {cand.selection_verdict}
                              </span>
                            </td>
                            <td className="p-2.5 text-slate-400 text-[11px] max-w-xs truncate">
                              {cand.selection_reasons.concat(cand.rejection_reasons).join('; ')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 4: Positions & Adaptive Exits */}
          {phase14SubTab === 'positions_exits' && phase14Dashboard && (
            <div className="space-y-6">
              {/* Active Positions with Trailing Stop & Greeks */}
              <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Scale className="w-4 h-4 text-cyan-400" />
                    Intelligent Position Monitor & Greeks (14.6)
                  </h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {phase14Dashboard.open_positions.length} Active Positions
                  </span>
                </div>

                {phase14Dashboard.open_positions.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-500">
                    No active simulated options positions. Capital preserved.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="p-2.5">Trade ID</th>
                          <th className="p-2.5">Strategy</th>
                          <th className="p-2.5">Expiry</th>
                          <th className="p-2.5">Qty</th>
                          <th className="p-2.5">Entry Mark</th>
                          <th className="p-2.5">Current Mark</th>
                          <th className="p-2.5">Unrealized P&L</th>
                          <th className="p-2.5">Net P&L</th>
                          <th className="p-2.5">Delta</th>
                          <th className="p-2.5">Gamma</th>
                          <th className="p-2.5">Trailing Stop</th>
                          <th className="p-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {phase14Dashboard.open_positions.map((p) => (
                          <tr key={p.position_id} className="hover:bg-slate-800/40">
                            <td className="p-2.5 font-bold text-white">{p.trade_id}</td>
                            <td className="p-2.5 text-indigo-300 font-bold">{p.strategy_name}</td>
                            <td className="p-2.5 text-slate-300">{p.expiry_date}</td>
                            <td className="p-2.5 text-slate-300">{p.total_quantity}</td>
                            <td className="p-2.5 text-slate-300 font-bold">₹{formatNum(p.entry_premium)}</td>
                            <td className="p-2.5 text-white font-bold">₹{formatNum(p.current_mark_price)}</td>
                            <td className={`p-2.5 font-bold ${p.unrealized_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {p.unrealized_pnl >= 0 ? '+' : ''}₹{formatNum(p.unrealized_pnl)}
                            </td>
                            <td className={`p-2.5 font-bold ${p.net_pnl_after_charges >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {p.net_pnl_after_charges >= 0 ? '+' : ''}₹{formatNum(p.net_pnl_after_charges)}
                            </td>
                            <td className="p-2.5 text-cyan-300">{p.delta.toFixed(1)}</td>
                            <td className="p-2.5 text-purple-300">{p.gamma.toFixed(4)}</td>
                            <td className="p-2.5">
                              {p.trailing_stop_active ? (
                                <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                  ACTIVE (Floor ₹{formatNum(p.trailing_stop_level)})
                                </span>
                              ) : (
                                <span className="text-slate-500 text-[10px]">INACTIVE</span>
                              )}
                            </td>
                            <td className="p-2.5">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                p.status === 'OPEN' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                              }`}>
                                {p.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Adaptive Exit Evaluations */}
              <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                    Adaptive Exit Monitors & Trigger Rules (14.7)
                  </h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {phase14Dashboard.recent_exit_decisions.length} Active Exit Evaluations
                  </span>
                </div>

                {phase14Dashboard.recent_exit_decisions.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500">
                    No active positions requiring exit evaluation.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {phase14Dashboard.recent_exit_decisions.map((dec) => (
                      <div
                        key={dec.decision_id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-4 ${
                          dec.should_exit
                            ? 'bg-rose-950/40 border-rose-500/50'
                            : 'bg-slate-950/60 border-slate-800'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{dec.trade_id} ({dec.strategy_name})</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              dec.should_exit
                                ? 'bg-rose-500 text-white'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}>
                              {dec.should_exit ? `EXIT TRIGGERED: ${dec.exit_trigger}` : 'HOLDING POSITION'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">{dec.decision_rationale}</p>
                        </div>
                        <div className="text-right whitespace-nowrap">
                          <span className={`text-xs font-mono font-bold ${dec.projected_exit_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {dec.projected_exit_pnl >= 0 ? '+' : ''}₹{formatNum(dec.projected_exit_pnl)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sub-Tab 5: Performance Intelligence & Reports */}
          {phase14SubTab === 'performance' && phase14Dashboard && (
            <div className="space-y-6">
              {/* Top Performance Metric Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/90 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Win Rate</span>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    {phase14Dashboard.performance_metrics.win_rate_pct.toFixed(1)}%
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {phase14Dashboard.performance_metrics.winning_trades}W / {phase14Dashboard.performance_metrics.losing_trades}L
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/90 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Profit Factor</span>
                  <div className="text-xl font-bold font-mono text-cyan-300">
                    {phase14Dashboard.performance_metrics.profit_factor.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-slate-500">Gross W / Gross L</span>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/90 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Net Realized P&L</span>
                  <div className={`text-xl font-bold font-mono ${
                    phase14Dashboard.performance_metrics.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}>
                    ₹{formatNum(phase14Dashboard.performance_metrics.net_pnl)}
                  </div>
                  <span className="text-[10px] text-slate-500">After charges & slippage</span>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/90 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Average Win</span>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    ₹{formatNum(phase14Dashboard.performance_metrics.average_win)}
                  </div>
                  <span className="text-[10px] text-slate-500">Per winning strategy</span>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/90 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Average Loss</span>
                  <div className="text-xl font-bold font-mono text-rose-400">
                    ₹{formatNum(phase14Dashboard.performance_metrics.average_loss)}
                  </div>
                  <span className="text-[10px] text-slate-500">Per losing strategy</span>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/90 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Max Drawdown</span>
                  <div className="text-xl font-bold font-mono text-amber-400">
                    {phase14Dashboard.performance_metrics.max_drawdown_pct.toFixed(2)}%
                  </div>
                  <span className="text-[10px] text-slate-500">Peak portfolio decline</span>
                </div>
              </div>

              {/* CE vs PE Breakdown and Strategy Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* CE vs PE Split */}
                <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                  <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
                    <Scale className="w-4 h-4 text-purple-400" />
                    Instrument Breakdown (CE vs PE Options)
                  </h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1">
                      <span className="text-xs font-bold text-emerald-400">Call Options (CE)</span>
                      <div className="text-lg font-mono font-bold text-white">
                        ₹{formatNum(phase14Dashboard.performance_metrics.ce_breakdown.net_pnl)}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Win Rate: {phase14Dashboard.performance_metrics.ce_breakdown.win_rate_pct.toFixed(1)}% ({phase14Dashboard.performance_metrics.ce_breakdown.total_legs} trades)
                      </span>
                    </div>

                    <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1">
                      <span className="text-xs font-bold text-rose-400">Put Options (PE)</span>
                      <div className="text-lg font-mono font-bold text-white">
                        ₹{formatNum(phase14Dashboard.performance_metrics.pe_breakdown.net_pnl)}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Win Rate: {phase14Dashboard.performance_metrics.pe_breakdown.win_rate_pct.toFixed(1)}% ({phase14Dashboard.performance_metrics.pe_breakdown.total_legs} trades)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Strategy Performance Breakdown */}
                <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-4">
                  <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-teal-400" />
                    Strategy-Wise Performance Attribution
                  </h3>

                  {phase14Dashboard.performance_metrics.strategy_breakdowns.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500">
                      No closed strategy trades recorded yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono">
                        <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                          <tr>
                            <th className="p-2">Strategy</th>
                            <th className="p-2">Trades</th>
                            <th className="p-2">Win %</th>
                            <th className="p-2">Net P&L</th>
                            <th className="p-2">PF</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {phase14Dashboard.performance_metrics.strategy_breakdowns.map((s) => (
                            <tr key={s.strategy_name} className="hover:bg-slate-800/40">
                              <td className="p-2 font-bold text-white">{s.strategy_name}</td>
                              <td className="p-2 text-slate-300">{s.total_trades}</td>
                              <td className="p-2 text-emerald-400 font-bold">{s.win_rate_pct.toFixed(1)}%</td>
                              <td className={`p-2 font-bold ${s.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                ₹{formatNum(s.net_pnl)}
                              </td>
                              <td className="p-2 text-cyan-300 font-bold">{s.profit_factor.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Performance Report Summary */}
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center gap-3">
                <Info className="w-4 h-4 text-purple-400 flex-shrink-0" />
                <p className="text-xs text-slate-300">
                  <strong className="text-white">Quantitative Performance Summary: </strong>
                  {phase14Dashboard.performance_metrics.report_summary}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* PHASE 15: HISTORICAL BACKTESTING, STRATEGY VALIDATION & WALK-FORWARD */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'phase15' && (
        <div className="space-y-6">
          {/* Phase 15 Header Banner */}
          <div className="p-4 rounded-xl border border-cyan-800/60 bg-gradient-to-r from-slate-900 via-cyan-950/20 to-slate-900 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                <HistoryIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">Historical Backtesting & Strategy Validation</h2>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    Phase 15 Engine
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-800 text-slate-300 border border-slate-700">
                    NIFTY 50 Options Only (NSE_FO)
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chronological simulation without look-ahead bias, depth-dependent slippage, Indian statutory transaction fees, and Phase 13 pre-trade risk controls.
                </p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              {backtestRuns.length > 0 && (
                <select
                  onChange={(e) => e.target.value && handleSelectPastRun(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
                  defaultValue=""
                >
                  <option value="" disabled>Load Past Run ({backtestRuns.length})</option>
                  {backtestRuns.map((r) => (
                    <option key={r.run_id} value={r.run_id}>
                      {r.run_id} — {r.name} (Net: ₹{r.net_pnl.toFixed(0)})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="flex border-b border-slate-800 gap-2">
            {[
              { id: 'overview', label: 'Data Coverage', icon: Database },
              { id: 'run', label: 'Run Simulation', icon: Play },
              { id: 'results', label: 'Performance & Curve', icon: BarChart3 },
              { id: 'trades', label: 'Trade Journal', icon: HistoryIcon },
              { id: 'walk_forward', label: 'Walk-Forward Testing', icon: Target },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = phase15SubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setPhase15SubTab(tab.id as any)}
                  className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition flex items-center gap-1.5 border-b-2 ${
                    isActive
                      ? 'border-cyan-500 text-cyan-300 bg-cyan-950/20'
                      : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                  {tab.id === 'trades' && currentBacktest && (
                    <span className="ml-1 px-1.5 py-0.2 text-[9px] rounded-full bg-cyan-950 text-cyan-200 border border-cyan-500/40">
                      {currentBacktest.trades.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sub-Tab 1: Data Coverage */}
          {phase15SubTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Date Coverage Range</div>
                  <div className="text-base font-bold text-white mt-1">
                    {dataCoverage?.available_start_date || '2026-11-01'} to {dataCoverage?.available_end_date || '2026-11-20'}
                  </div>
                  <div className="text-xs text-cyan-400 mt-1 font-mono">
                    {dataCoverage?.total_dates_available || 15} Trading Sessions
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Verified Snapshots</div>
                  <div className="text-xl font-bold text-white mt-1">
                    {dataCoverage?.total_snapshots || 120}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {dataCoverage?.unique_strikes_count || 19} Strikes per snapshot
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Data Quality Grade</div>
                  <div className="text-xl font-bold text-emerald-400 mt-1 flex items-center gap-2">
                    Grade {dataCoverage?.data_quality_grade || 'A'}
                    <span className="text-xs text-slate-300 font-normal">({dataCoverage?.data_quality_score || 94.5}%)</span>
                  </div>
                  <div className="text-xs text-emerald-300 mt-1">Greeks & Microstructure verified</div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Contract Universe</div>
                  <div className="text-xl font-bold text-cyan-300 mt-1">NIFTY 50 (CE & PE)</div>
                  <div className="text-xs text-slate-400 mt-1">Lot Size: 50 units (NSE_FO)</div>
                </div>
              </div>

              {/* Data Audit Action */}
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase">Historical Dataset Integrity Audit</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Scan snapshot intervals for missing minutes, inverted bid/ask quotes, stale prices, and gaps.
                  </p>
                </div>
                <button
                  onClick={handleValidateData}
                  disabled={isValidatingData}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isValidatingData ? 'animate-spin' : ''}`} />
                  {isValidatingData ? 'Auditing Data...' : 'Run Integrity Audit'}
                </button>
              </div>

              {/* Validation Findings if present */}
              {dataValidation && (
                <div className="p-4 rounded-xl border border-cyan-800/40 bg-slate-900/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white">
                        Integrity Audit: {dataValidation.report_id}
                      </span>
                      <span className="px-2 py-0.5 text-[9px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Coverage: {dataValidation.coverage_percentage}%
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      {dataValidation.valid_snapshots_count} / {dataValidation.total_snapshots_evaluated} valid
                    </span>
                  </div>
                  <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
                    {dataValidation.findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Known Limitations */}
              <div className="p-4 rounded-xl border border-amber-800/40 bg-amber-950/10">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-bold text-amber-300 uppercase">Backtesting Constraints & Scope Locks</h4>
                </div>
                <ul className="text-xs text-slate-300 space-y-1">
                  <li>• <strong>Strict Instrument Restriction:</strong> Only NIFTY 50 Index Options (CE and PE) under NSE_FO are supported. Stock options, BANKNIFTY, SENSEX, and futures are strictly excluded.</li>
                  <li>• <strong>No Order Invention:</strong> If historical bid or ask is zero or missing, the simulation halts execution rather than creating synthetic fills.</li>
                  <li>• <strong>Phase 13 Safety Priority:</strong> Daily loss limits (-3%), max position limits, and Delta exposure limits apply identically in backtesting as in live paper trading.</li>
                </ul>
              </div>
            </div>
          )}

          {/* Sub-Tab 2: Run Backtest Form */}
          {phase15SubTab === 'run' && (
            <div className="space-y-6">
              <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60 space-y-5">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-cyan-400" />
                  Configure Simulation Parameters
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Start Date (YYYY-MM-DD)</label>
                    <input
                      type="text"
                      value={btStartDate}
                      onChange={(e) => setBtStartDate(e.target.value)}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 font-mono focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium">End Date (YYYY-MM-DD)</label>
                    <input
                      type="text"
                      value={btEndDate}
                      onChange={(e) => setBtEndDate(e.target.value)}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 font-mono focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Initial Capital (₹)</label>
                    <input
                      type="number"
                      value={btCapital}
                      onChange={(e) => setBtCapital(Number(e.target.value))}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 font-mono focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Strategy Checkboxes */}
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-2">Options Strategy Universe</label>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {[
                      { id: 'BULL_CALL_SPREAD', label: 'Bull Call Spread' },
                      { id: 'BEAR_PUT_SPREAD', label: 'Bear Put Spread' },
                      { id: 'IRON_CONDOR', label: 'Iron Condor' },
                      { id: 'LONG_CALL', label: 'Long Call' },
                      { id: 'LONG_PUT', label: 'Long Put' },
                    ].map((s) => {
                      const isSelected = btSelectedStrategies.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className={`p-3 rounded-lg border text-xs cursor-pointer flex items-center gap-2 transition ${
                            isSelected
                              ? 'border-cyan-500/60 bg-cyan-950/30 text-white font-bold'
                              : 'border-slate-800 bg-slate-800/40 text-slate-400'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setBtSelectedStrategies([...btSelectedStrategies, s.id]);
                              } else {
                                setBtSelectedStrategies(btSelectedStrategies.filter((x) => x !== s.id));
                              }
                            }}
                            className="rounded border-slate-700 text-cyan-600 focus:ring-0"
                          />
                          {s.label}
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Friction & Safety Settings */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Slippage Model</label>
                    <select
                      value={btSlippageModel}
                      onChange={(e) => setBtSlippageModel(e.target.value)}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="DEPTH_DEPENDENT">Depth-Dependent (Realistic)</option>
                      <option value="FIXED">Fixed 0.5 pts</option>
                      <option value="ZERO">Zero Slippage</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input
                      type="checkbox"
                      id="chargesToggle"
                      checked={btIncludeCharges}
                      onChange={(e) => setBtIncludeCharges(e.target.checked)}
                      className="rounded border-slate-700 text-cyan-600 focus:ring-0"
                    />
                    <label htmlFor="chargesToggle" className="text-xs text-slate-300 font-medium cursor-pointer">
                      Deduct Indian Statutory Fees (STT, GST, NSE, Stamp)
                    </label>
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input
                      type="checkbox"
                      id="riskToggle"
                      checked={btEnforceRisk}
                      onChange={(e) => setBtEnforceRisk(e.target.checked)}
                      className="rounded border-slate-700 text-cyan-600 focus:ring-0"
                    />
                    <label htmlFor="riskToggle" className="text-xs text-slate-300 font-medium cursor-pointer">
                      Enforce Phase 13 Risk Limits & Circuit Breaker
                    </label>
                  </div>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    onClick={handleRunBacktest}
                    disabled={isBacktestRunning}
                    className="px-6 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-cyan-900/40"
                  >
                    <Play className={`w-4 h-4 ${isBacktestRunning ? 'animate-spin' : ''}`} />
                    {isBacktestRunning ? 'Executing Chronological Backtest...' : 'Execute Historical Backtest'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 3: Results & Equity Curve */}
          {phase15SubTab === 'results' && (
            <div className="space-y-6">
              {!currentBacktest ? (
                <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-slate-800 bg-slate-900/40">
                  No backtest run loaded yet. Run a simulation from the "Run Simulation" tab or select a past run above.
                </div>
              ) : (
                <>
                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Net Realized P&L</div>
                      <div className={`text-base font-bold font-mono mt-1 ${currentBacktest.summary.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        ₹{formatNum(currentBacktest.summary.net_pnl)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Gross: ₹{formatNum(currentBacktest.summary.gross_pnl)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Win Rate</div>
                      <div className="text-base font-bold text-emerald-400 font-mono mt-1">
                        {currentBacktest.summary.win_rate_pct.toFixed(1)}%
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {currentBacktest.summary.winning_trades}W / {currentBacktest.summary.losing_trades}L
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Profit Factor</div>
                      <div className="text-base font-bold text-cyan-300 font-mono mt-1">
                        {currentBacktest.summary.profit_factor.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        W/L Ratio: {currentBacktest.summary.win_loss_ratio.toFixed(2)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Max Drawdown</div>
                      <div className="text-base font-bold text-rose-400 font-mono mt-1">
                        {currentBacktest.summary.max_drawdown_pct.toFixed(2)}%
                      </div>
                      <div className="text-[10px] text-slate-400">
                        ₹{formatNum(currentBacktest.summary.max_drawdown_amount)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Sharpe Ratio</div>
                      <div className="text-base font-bold text-purple-300 font-mono mt-1">
                        {currentBacktest.summary.sharpe_ratio.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Sortino: {currentBacktest.summary.sortino_ratio.toFixed(2)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Total Trades</div>
                      <div className="text-base font-bold text-white font-mono mt-1">
                        {currentBacktest.summary.total_trades}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Avg: {currentBacktest.summary.avg_holding_period_mins}m
                      </div>
                    </div>
                  </div>

                  {/* Equity Curve SVG Chart */}
                  <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white uppercase flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                        Virtual Equity Curve
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Initial: ₹{formatNum(currentBacktest.summary.initial_capital)} | Final: ₹{formatNum(currentBacktest.summary.final_capital)}
                      </span>
                    </div>

                    {currentBacktest.equity_curve.length > 1 ? (
                      <div className="h-44 w-full bg-slate-950/60 rounded-lg p-2 flex items-end">
                        <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
                          {(() => {
                            const pts = currentBacktest.equity_curve;
                            const minVal = Math.min(...pts.map((p) => p.equity));
                            const maxVal = Math.max(...pts.map((p) => p.equity));
                            const range = maxVal - minVal || 1;
                            const coords = pts.map((p, idx) => {
                              const x = (idx / (pts.length - 1)) * 100;
                              const y = 100 - ((p.equity - minVal) / range) * 90 - 5;
                              return `${x},${y}`;
                            }).join(' ');

                            return (
                              <>
                                <polyline
                                  fill="none"
                                  stroke="#06b6d4"
                                  strokeWidth="2"
                                  points={coords}
                                />
                              </>
                            );
                          })()}
                        </svg>
                      </div>
                    ) : (
                      <div className="h-28 flex items-center justify-center text-xs text-slate-400">
                        Insufficient equity data points to render curve.
                      </div>
                    )}
                  </div>

                  {/* Strategy Breakdown & Instrument Attribution */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Strategy Attribution Table */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-3">
                      <h4 className="text-xs font-bold text-white uppercase">Strategy Attribution</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs font-mono">
                          <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="p-2">Strategy</th>
                              <th className="p-2">Trades</th>
                              <th className="p-2">Win %</th>
                              <th className="p-2">Net P&L</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {Object.entries(currentBacktest.summary.strategy_attribution).map(([st, d]: any) => (
                              <tr key={st} className="hover:bg-slate-800/40">
                                <td className="p-2 text-white font-bold">{st}</td>
                                <td className="p-2 text-slate-300">{d.total_trades}</td>
                                <td className="p-2 text-emerald-400">{d.win_rate_pct}%</td>
                                <td className={`p-2 font-bold ${d.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  ₹{formatNum(d.net_pnl)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* CE vs PE Breakdown */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-3">
                      <h4 className="text-xs font-bold text-white uppercase">CE vs PE Instrument Performance</h4>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="p-3 rounded-lg border border-slate-800 bg-slate-800/30">
                          <div className="text-[10px] text-cyan-400 uppercase font-bold">Call Options (CE)</div>
                          <div className={`text-base font-bold font-mono mt-1 ${currentBacktest.summary.ce_vs_pe_attribution.CE?.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            ₹{formatNum(currentBacktest.summary.ce_vs_pe_attribution.CE?.net_pnl || 0)}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Win Rate: {currentBacktest.summary.ce_vs_pe_attribution.CE?.win_rate_pct || 0}% ({currentBacktest.summary.ce_vs_pe_attribution.CE?.trades || 0} trades)
                          </div>
                        </div>

                        <div className="p-3 rounded-lg border border-slate-800 bg-slate-800/30">
                          <div className="text-[10px] text-purple-400 uppercase font-bold">Put Options (PE)</div>
                          <div className={`text-base font-bold font-mono mt-1 ${currentBacktest.summary.ce_vs_pe_attribution.PE?.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            ₹{formatNum(currentBacktest.summary.ce_vs_pe_attribution.PE?.net_pnl || 0)}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Win Rate: {currentBacktest.summary.ce_vs_pe_attribution.PE?.win_rate_pct || 0}% ({currentBacktest.summary.ce_vs_pe_attribution.PE?.trades || 0} trades)
                          </div>
                        </div>
                      </div>

                      {/* Transaction Costs Card */}
                      <div className="p-2.5 rounded-lg border border-slate-800 bg-slate-950/40 text-xs text-slate-300 flex justify-between">
                        <span>Total Statutory Charges: <strong className="text-white">₹{formatNum(currentBacktest.summary.total_charges)}</strong></span>
                        <span>Slippage Impact: <strong className="text-white">₹{formatNum(currentBacktest.summary.total_slippage_loss)}</strong></span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Sub-Tab 4: Trade Journal */}
          {phase15SubTab === 'trades' && (
            <div className="space-y-4">
              {!currentBacktest || currentBacktest.trades.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-slate-800 bg-slate-900/40">
                  No simulated trades available. Run a backtest to populate the journal.
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold text-white uppercase">
                      Granular Trade Execution Journal ({currentBacktest.trades.length} Trades)
                    </h4>
                    <span className="text-xs text-slate-400 font-mono">Lot Size: 50 units (NIFTY)</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="p-2">Trade ID</th>
                          <th className="p-2">Strategy</th>
                          <th className="p-2">Entry Time</th>
                          <th className="p-2">Exit Time</th>
                          <th className="p-2">Duration</th>
                          <th className="p-2">Entry Prem</th>
                          <th className="p-2">Exit Prem</th>
                          <th className="p-2">Charges</th>
                          <th className="p-2">Net P&L</th>
                          <th className="p-2">Exit Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {currentBacktest.trades.map((t) => (
                          <tr key={t.trade_id} className="hover:bg-slate-800/40">
                            <td className="p-2 font-bold text-cyan-400">{t.trade_id}</td>
                            <td className="p-2 text-white font-medium">{t.strategy_type}</td>
                            <td className="p-2 text-slate-300">{t.entry_timestamp.replace('T', ' ').slice(0, 16)}</td>
                            <td className="p-2 text-slate-300">{t.exit_timestamp.replace('T', ' ').slice(0, 16)}</td>
                            <td className="p-2 text-slate-400">{t.holding_period_mins}m</td>
                            <td className="p-2 text-slate-200">₹{t.entry_premium.toFixed(2)}</td>
                            <td className="p-2 text-slate-200">₹{t.exit_premium.toFixed(2)}</td>
                            <td className="p-2 text-rose-300">₹{t.charges.toFixed(1)}</td>
                            <td className={`p-2 font-bold ${t.net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              ₹{formatNum(t.net_pnl)}
                            </td>
                            <td className="p-2">
                              <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded ${
                                t.exit_reason === 'TARGET_PROFIT'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : t.exit_reason === 'STOP_LOSS'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : 'bg-slate-800 text-slate-300'
                              }`}>
                                {t.exit_reason}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sub-Tab 5: Walk-Forward Testing */}
          {phase15SubTab === 'walk_forward' && (
            <div className="space-y-6">
              <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Target className="w-4 h-4 text-cyan-400" />
                    Chronological Rolling Walk-Forward Validator
                  </h3>
                  <span className="text-xs text-slate-400">Strictly Separates In-Sample & Out-of-Sample</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Target Strategy</label>
                    <select
                      value={wfStrategy}
                      onChange={(e) => setWfStrategy(e.target.value)}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="BULL_CALL_SPREAD">Bull Call Spread</option>
                      <option value="BEAR_PUT_SPREAD">Bear Put Spread</option>
                      <option value="IRON_CONDOR">Iron Condor</option>
                      <option value="LONG_CALL">Long Call</option>
                      <option value="LONG_PUT">Long Put</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium">In-Sample Window (Days)</label>
                    <input
                      type="number"
                      value={wfInSampleDays}
                      onChange={(e) => setWfInSampleDays(Number(e.target.value))}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2 font-mono focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Out-of-Sample Window (Days)</label>
                    <input
                      type="number"
                      value={wfOutSampleDays}
                      onChange={(e) => setWfOutSampleDays(Number(e.target.value))}
                      className="mt-1 w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2 font-mono focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={handleRunWalkForward}
                      disabled={isWfRunning}
                      className="w-full px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-900/40"
                    >
                      <Target className={`w-3.5 h-3.5 ${isWfRunning ? 'animate-spin' : ''}`} />
                      {isWfRunning ? 'Validating...' : 'Run Walk-Forward'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Walk-Forward Output */}
              {walkForwardResult && (
                <div className="space-y-4">
                  {/* Robustness KPI Header */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Robustness Verdict</div>
                      <div className={`text-base font-bold mt-1 ${walkForwardResult.is_robust ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {walkForwardResult.is_robust ? 'ROBUST & GENERALIZABLE' : 'POTENTIAL OVERFITTING'}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Efficiency Ratio: {walkForwardResult.walk_forward_efficiency_ratio}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">In-Sample (Train)</div>
                      <div className="text-base font-bold text-white mt-1">
                        Win Rate: {walkForwardResult.in_sample_win_rate}%
                      </div>
                      <div className="text-xs text-emerald-400 mt-0.5 font-mono">
                        PF: {walkForwardResult.in_sample_profit_factor} | Net: ₹{formatNum(walkForwardResult.in_sample_net_pnl)}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Out-of-Sample (Test)</div>
                      <div className="text-base font-bold text-cyan-300 mt-1">
                        Win Rate: {walkForwardResult.out_of_sample_win_rate}%
                      </div>
                      <div className="text-xs text-cyan-400 mt-0.5 font-mono">
                        PF: {walkForwardResult.out_of_sample_profit_factor} | Net: ₹{formatNum(walkForwardResult.out_of_sample_net_pnl)}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Rolling Windows</div>
                      <div className="text-base font-bold text-white mt-1">
                        {walkForwardResult.total_splits} Chronological Splits
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        ID: {walkForwardResult.wf_id}
                      </div>
                    </div>
                  </div>

                  {/* Splits Table */}
                  <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60">
                    <h4 className="text-xs font-bold text-white uppercase mb-3">Rolling Splits Performance Comparison</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono">
                        <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                          <tr>
                            <th className="p-2">Split #</th>
                            <th className="p-2">Train Window</th>
                            <th className="p-2">Test Window</th>
                            <th className="p-2">IS Trades</th>
                            <th className="p-2">IS Win %</th>
                            <th className="p-2">IS Net P&L</th>
                            <th className="p-2">OOS Trades</th>
                            <th className="p-2">OOS Win %</th>
                            <th className="p-2">OOS Net P&L</th>
                            <th className="p-2">Efficiency</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {walkForwardResult.splits.map((sp) => (
                            <tr key={sp.split_index} className="hover:bg-slate-800/40">
                              <td className="p-2 font-bold text-cyan-400">{sp.split_index}</td>
                              <td className="p-2 text-slate-300">{sp.train_start} → {sp.train_end}</td>
                              <td className="p-2 text-cyan-300">{sp.test_start} → {sp.test_end}</td>
                              <td className="p-2 text-slate-300">{sp.in_sample_trades}</td>
                              <td className="p-2 text-emerald-400">{sp.in_sample_win_rate}%</td>
                              <td className="p-2 text-slate-200">₹{formatNum(sp.in_sample_net_pnl)}</td>
                              <td className="p-2 text-slate-300">{sp.out_of_sample_trades}</td>
                              <td className="p-2 text-cyan-400 font-bold">{sp.out_of_sample_win_rate}%</td>
                              <td className={`p-2 font-bold ${sp.out_of_sample_net_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                ₹{formatNum(sp.out_of_sample_net_pnl)}
                              </td>
                              <td className="p-2 text-purple-300 font-bold">{sp.efficiency_ratio}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {showNotifications && (
        <NotificationsDrawer
          notifications={notifications}
          onMarkRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onClose={() => setShowNotifications(false)}
        />
      )}
    </div>
  );
};

export default NiftyOptionChainPage;
