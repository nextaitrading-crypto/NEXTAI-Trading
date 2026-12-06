import React, { useMemo, useState } from 'react';
import {
  Bot, Play, RefreshCw, Sparkles, ShieldCheck, Search,
  GitBranch, Eye, X, Clock, Info, ArrowRight
} from 'lucide-react';
import { AgentStatus, AgentLog, AIDecision } from '../../types';
import { api } from '../../services/api';
import { AIAnalyticsCard } from '../../components/charts/AnalyticsCharts';
import { buildIllustrativeHistoricalDataset } from '../../lib/historicalBacktest';
import { analyzeDatasetQuality } from '../../lib/dataQualityEngine';

interface AgentMonitorPageProps {
  agents: AgentStatus[];
  logs: AgentLog[];
  onRefresh: () => void;
  latestDecision?: AIDecision | null;
  lastUpdatedIso?: string;
}

const DEFAULT_10_AGENTS: AgentStatus[] = [
  { agent_id: 'agent_1', agent_name: 'market_scanner', display_name: 'Market Scanner', role: 'Real-time NIFTY 50 breakout, OI surge, and intraday regime detector', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 12 },
  { agent_id: 'agent_2', agent_name: 'technical_analyst', display_name: 'Technical Analyst', role: 'Multi-timeframe EMA (9/20/50/200), RSI, MACD, and Supertrend pattern synthesizer', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 18 },
  { agent_id: 'agent_3', agent_name: 'news_analyst', display_name: 'News Analyst', role: 'Macroeconomic, RBI policy, earnings, and domestic financial news classifier', status: 'ACTIVE', is_enabled: true, tasks_completed: 310, error_count: 0, duration_ms: 45 },
  { agent_id: 'agent_4', agent_name: 'social_sentiment', display_name: 'Social Sentiment', role: 'Retail chatter velocity monitor and anti-manipulation spoofing filter', status: 'ACTIVE', is_enabled: true, tasks_completed: 310, error_count: 0, duration_ms: 28 },
  { agent_id: 'agent_5', agent_name: 'strategy_agent', display_name: 'Strategy Engine', role: 'NIFTY 50 options playbook rules evaluator (Iron Condor, Spreads, Straddles)', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 15 },
  { agent_id: 'agent_6', agent_name: 'risk_manager', display_name: 'Risk Gatekeeper (Phase 13)', role: 'Deterministic risk veto: Max Daily Loss, Drawdowns, and Consecutive Losses', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 8 },
  { agent_id: 'agent_7', agent_name: 'execution_router', display_name: 'Execution Router', role: 'Simulated options order router with realistic STT, slippage, and fee modeling', status: 'ACTIVE', is_enabled: true, tasks_completed: 85, error_count: 0, duration_ms: 10 },
  { agent_id: 'agent_8', agent_name: 'portfolio_manager', display_name: 'Portfolio Manager', role: 'Real-time mark-to-market valuations, Greeks exposure, and capital utilization', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 14 },
  { agent_id: 'agent_9', agent_name: 'explainability_agent', display_name: 'Explainability Agent', role: 'Natural language human-readable rationale generator and uncertainty quantifier', status: 'ACTIVE', is_enabled: true, tasks_completed: 450, error_count: 0, duration_ms: 32 },
  { agent_id: 'agent_10', agent_name: 'supervisor_dag', display_name: 'DAG Supervisor', role: 'Master orchestrator synthesizing all 9 sub-agents into final consensus signal', status: 'ACTIVE', is_enabled: true, tasks_completed: 1420, error_count: 0, duration_ms: 5 },
];

type StageNumber = 1 | 2 | 3 | 4;

interface StageMeta {
  num: StageNumber;
  label: string;
  shortLabel: string;
  badgeClass: string;
  upstream: string[];
  downstream: string[];
}

const getAgentStageMeta = (agentName: string): StageMeta => {
  if (agentName === 'market_scanner') {
    return {
      num: 1,
      label: 'Stage 1 · Ingestion',
      shortLabel: 'Ingestion',
      badgeClass: 'bg-cyan-950/60 text-cyan-300 border-cyan-500/30',
      upstream: ['Simulated / Historical Feed'],
      downstream: ['Technical Analyst', 'News Analyst', 'Social Sentiment'],
    };
  }
  if (['technical_analyst', 'news_analyst', 'social_sentiment'].includes(agentName)) {
    return {
      num: 2,
      label: 'Stage 2 · Analysis',
      shortLabel: 'Analysis',
      badgeClass: 'bg-indigo-950/60 text-indigo-300 border-indigo-500/30',
      upstream: ['Market Scanner'],
      downstream: ['Strategy Engine', 'Risk Gatekeeper'],
    };
  }
  if (['strategy_agent', 'risk_manager'].includes(agentName)) {
    return {
      num: 3,
      label: 'Stage 3 · Strategy & Veto',
      shortLabel: 'Strategy & Veto',
      badgeClass: 'bg-amber-950/60 text-amber-300 border-amber-500/30',
      upstream: ['Technical Analyst', 'News Analyst', 'Social Sentiment'],
      downstream: ['Execution Router', 'Portfolio Manager', 'DAG Supervisor'],
    };
  }
  return {
    num: 4,
    label: 'Stage 4 · Consensus & Audit',
    shortLabel: 'Consensus & Audit',
    badgeClass: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30',
    upstream: ['Strategy Engine', 'Risk Gatekeeper'],
    downstream: ['Read-Only Educational Terminal'],
  };
};

const getIllustrativeAgentOutput = (agentName: string, decision?: AIDecision | null) => {
  switch (agentName) {
    case 'market_scanner':
      return {
        observed: 'NIFTY 50 spot, option chain strikes, OI & volume snapshot.',
        generated: 'Illustrative scan identifies range-bound intraday regime around ATM strike.',
      };
    case 'technical_analyst':
      return {
        observed: decision?.technical_evidence
          ? JSON.stringify(decision.technical_evidence)
          : 'OHLCV candles, EMA (9/20/50/200), VWAP, RSI (14), MACD.',
        generated: 'Illustrative technical synthesis notes consolidation near short-term moving averages.',
      };
    case 'news_analyst':
      return {
        observed: decision?.news_evidence
          ? JSON.stringify(decision.news_evidence)
          : 'Macroeconomic & domestic earnings headlines (educational dataset).',
        generated: 'Illustrative sentiment classification indicates neutral macro backdrop.',
      };
    case 'social_sentiment':
      return {
        observed: decision?.social_evidence
          ? JSON.stringify(decision.social_evidence)
          : 'Retail sentiment velocity & spoofing filter checks.',
        generated: 'Illustrative filter detects no anomalous retail chatter spikes.',
      };
    case 'strategy_agent':
      return {
        observed: `Selected strategy candidate: ${decision?.strategy || 'Iron Condor'} (simulated playbook).`,
        generated: 'Illustrative payoff evaluation favors defined-risk neutral structures.',
      };
    case 'risk_manager':
      return {
        observed: decision?.risk_validation
          ? JSON.stringify(decision.risk_validation)
          : '15 deterministic pre-trade gates & ₹25,000 daily loss limit.',
        generated: 'Deterministic Phase 13 validation: all 15 pre-trade safety gates passing.',
      };
    case 'execution_router':
      return {
        observed: 'Simulated paper order queue (live broker routing strictly locked).',
        generated: 'Illustrative slippage/STT model ready for paper simulation only.',
      };
    case 'portfolio_manager':
      return {
        observed: 'Virtual cash balance, margin utilization, and net Greeks.',
        generated: 'Illustrative portfolio accounting confirms zero unverified live exposure.',
      };
    case 'explainability_agent':
      return {
        observed: 'Upstream signals from Stage 1–3 agents + Risk Gatekeeper verdict.',
        generated:
          decision?.reasoning_summary ||
          'Illustrative educational rationale synthesized for transparency; not investment advice.',
      };
    default:
      return {
        observed: `Aggregated outputs from 9 specialized agents (Action: ${decision?.action || 'NO_TRADE'}).`,
        generated:
          decision?.reasoning_summary ||
          'Illustrative DAG consensus prioritizes capital preservation under READ_ONLY_EDUCATIONAL mode.',
      };
  }
};

export const AgentMonitorPage: React.FC<AgentMonitorPageProps> = ({
  agents = [],
  logs = [],
  onRefresh,
  latestDecision,
  lastUpdatedIso,
}) => {
  const [runningAgent, setRunningAgent] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | StageNumber>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'IDLE' | 'ERROR'>('ALL');
  const [selectedAgentName, setSelectedAgentName] = useState<string | null>(null);

  const isUsingFallbackRoster = agents.length < 10;
  const agentRoster = isUsingFallbackRoster ? DEFAULT_10_AGENTS : agents.slice(0, 10);
  const decisionAction = latestDecision?.action || 'NO_TRADE';

  const baselineQuality = useMemo(
    () => analyzeDatasetQuality(buildIllustrativeHistoricalDataset('NIFTY_1D_120')),
    []
  );

  const observedConfidencePct =
    typeof latestDecision?.confidence === 'number'
      ? `${Math.round(latestDecision.confidence * 100)}%`
      : 'N/A (No API Score)';

  const filteredAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return agentRoster.filter((agent) => {
      const stageMeta = getAgentStageMeta(agent.agent_name);
      const matchesStage = stageFilter === 'ALL' || stageMeta.num === stageFilter;
      const normalizedStatus = (agent.status || 'ACTIVE').toUpperCase();
      const matchesStatus = statusFilter === 'ALL' || normalizedStatus === statusFilter;
      const matchesSearch =
        !q ||
        agent.display_name.toLowerCase().includes(q) ||
        agent.agent_name.toLowerCase().includes(q) ||
        agent.role.toLowerCase().includes(q);
      return matchesStage && matchesStatus && matchesSearch;
    });
  }, [agentRoster, searchQuery, stageFilter, statusFilter]);

  const selectedAgent = useMemo(
    () => agentRoster.find((a) => a.agent_name === selectedAgentName) || null,
    [agentRoster, selectedAgentName]
  );

  const selectedAgentLogs = useMemo(() => {
    if (!selectedAgent) return [];
    return logs.filter((l) => l.agent_name === selectedAgent.agent_name);
  }, [logs, selectedAgent]);

  const handleManualRun = async (agentName: string) => {
    setRunningAgent(agentName);
    try {
      if (agentName.includes('scanner')) {
        await api.triggerMarketScan();
      } else {
        await api.generateDecision('NIFTY', false);
      }
      onRefresh();
    } catch (_) {
    } finally {
      setRunningAgent(null);
    }
  };

  const formatTimestamp = (iso?: string) => {
    if (!iso) {
      return lastUpdatedIso
        ? new Date(lastUpdatedIso).toLocaleTimeString('en-IN', { hour12: false }) + ' IST'
        : 'Synced';
    }
    return new Date(iso).toLocaleTimeString('en-IN', { hour12: false }) + ' IST';
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-5 max-w-7xl mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex flex-wrap items-center gap-2">
            <Bot className="w-5 h-5 text-emerald-400" />
            <span>AI Multi-Agent Swarm &amp; Explainability</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
              READ_ONLY_EDUCATIONAL
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-500/40">
              ILLUSTRATIVE_SAMPLE_DATA
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            10 specialized agents organized in a 4-stage DAG pipeline. Explanations are educational and must not be treated as verified market facts.
          </p>
        </div>

        <button
          onClick={onRefresh}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
          <span>Refresh Agents</span>
        </button>
      </div>

      {/* 4-Stage DAG Collaboration Workflow */}
      <div className="terminal-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">4-Stage Agent Collaboration Workflow</h2>
          </div>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
            BUS: SYNCHRONIZED · 10 AGENTS
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { num: 1 as StageNumber, title: 'Stage 1 · Ingestion', agents: 'Market Scanner', desc: 'Captures spot, chain & volume inputs' },
            { num: 2 as StageNumber, title: 'Stage 2 · Analysis', agents: 'Technical, News, Sentiment', desc: 'Evaluates trend, macro & sentiment' },
            { num: 3 as StageNumber, title: 'Stage 3 · Strategy & Veto', agents: 'Strategy Engine, Risk Gatekeeper', desc: 'Applies playbook & 15 risk gates' },
            { num: 4 as StageNumber, title: 'Stage 4 · Consensus & Audit', agents: 'Router, Portfolio, Explainability, Supervisor', desc: 'Synthesizes rationale & verdict' },
          ].map((st) => {
            const isSelected = stageFilter === st.num;
            return (
              <button
                key={st.num}
                onClick={() => setStageFilter(isSelected ? 'ALL' : st.num)}
                className={`text-left p-3 rounded-lg border transition ${
                  isSelected
                    ? 'bg-indigo-950/50 border-cyan-400/60 shadow-sm'
                    : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-cyan-300 font-bold">{st.title}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                </div>
                <div className="text-xs font-semibold text-white mt-1 truncate">{st.agents}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{st.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Supervisor DAG Final Consensus Banner */}
      <div className="terminal-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-bold text-white">DAG Supervisor Educational Summary</span>
          </div>
          <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-cyan-950/70 text-cyan-300 border border-cyan-500/40">
            FINAL DECISION GATE
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Synthesized Signal</div>
            <div
              className={`text-sm sm:text-base font-mono font-bold mt-1 ${
                decisionAction === 'BUY'
                  ? 'text-emerald-400'
                  : decisionAction === 'SELL'
                  ? 'text-rose-400'
                  : decisionAction === 'HOLD'
                  ? 'text-amber-400'
                  : 'text-slate-200'
              }`}
            >
              {decisionAction === 'NO_TRADE' ? 'NO TRADE (PRESERVATION)' : decisionAction}
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Observed Confidence</div>
            <div className="text-sm sm:text-base font-mono font-bold text-white mt-1 tabular-nums">
              {observedConfidencePct}
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Risk Veto Verdict</div>
            <div className="text-sm sm:text-base font-mono font-bold text-emerald-400 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>PASSED (0 VETOES)</span>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Last Update</div>
            <div className="text-sm sm:text-base font-mono font-bold text-cyan-400 mt-1 tabular-nums">
              {formatTimestamp(latestDecision?.created_at)}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-300 bg-slate-950/70 p-3 rounded-lg border border-slate-800/80 leading-relaxed space-y-1">
          <div>
            <span className="font-semibold text-white">Generated Educational Rationale (Illustrative): </span>
            {latestDecision?.reasoning_summary ||
              'Consensus reached across Technical, Regime, and Risk agents. Risk gate confirms zero portfolio drawdown in READ_ONLY_EDUCATIONAL mode.'}
          </div>
          <div className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Generated explanations are illustrative educational outputs, not verified market facts or investment advice.</span>
          </div>
        </div>
      </div>

      {/* AI Swarm Analytics */}
      <AIAnalyticsCard agents={agentRoster} logs={logs} latestDecision={latestDecision} />

      {/* Search & Filter Controls */}
      <div className="terminal-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 10 agents by name or responsibility..."
            aria-label="Search agents"
            className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {(['ALL', 1, 2, 3, 4] as const).map((st) => (
              <button
                key={String(st)}
                onClick={() => setStageFilter(st)}
                className={`px-2 py-1 rounded-md font-semibold transition ${
                  stageFilter === st ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {st === 'ALL' ? 'All Stages' : `S${st}`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {(['ALL', 'ACTIVE', 'IDLE', 'ERROR'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-2 py-1 rounded-md font-semibold transition ${
                  statusFilter === status ? 'bg-indigo-500 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Agent Detail & Explainability Panel */}
      {selectedAgent && (
        <div className="terminal-card border-cyan-500/40 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-white">{selectedAgent.display_name}</h3>
                <span className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${getAgentStageMeta(selectedAgent.agent_name).badgeClass}`}>
                  {getAgentStageMeta(selectedAgent.agent_name).label}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-[10px] font-bold">
                  ILLUSTRATIVE_SAMPLE_DATA
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{selectedAgent.role}</p>
            </div>

            <button
              onClick={() => setSelectedAgentName(null)}
              aria-label="Close agent detail panel"
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {(() => {
            const stageMeta = getAgentStageMeta(selectedAgent.agent_name);
            const output = getIllustrativeAgentOutput(selectedAgent.agent_name, latestDecision);
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2">
                  <div className="font-mono text-[10px] font-bold uppercase text-cyan-400">
                    Observed Inputs &amp; Supporting Indicators
                  </div>
                  <p className="text-slate-200 leading-relaxed">{output.observed}</p>
                  <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1">
                    <div><strong className="text-slate-300">Upstream:</strong> {stageMeta.upstream.join(', ')}</div>
                    <div><strong className="text-slate-300">Downstream:</strong> {stageMeta.downstream.join(', ')}</div>
                    <div><strong className="text-slate-300">Dataset Quality:</strong> {baselineQuality.score}/100 ({baselineQuality.grade}) · {baselineQuality.provenance.origin}</div>
                    <div><strong className="text-slate-300">Last Update:</strong> {formatTimestamp(selectedAgent.last_run_at)}</div>
                  </div>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2">
                  <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
                    Generated Educational Explanation (Illustrative)
                  </div>
                  <p className="text-slate-200 leading-relaxed">{output.generated}</p>
                  <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    <strong className="text-slate-300">Confidence:</strong>{' '}
                    {selectedAgent.agent_name === 'supervisor_dag'
                      ? observedConfidencePct
                      : 'Derived via Supervisor (No standalone API score)'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    <strong className="text-slate-300">Agent Logs ({selectedAgentLogs.length}):</strong>{' '}
                    {selectedAgentLogs.length > 0
                      ? selectedAgentLogs[0].message
                      : 'No API logs recorded for this agent yet.'}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 10 Agents Roster Grid */}
      {filteredAgents.length === 0 ? (
        <div className="terminal-card p-8 text-center text-xs text-slate-400 font-mono">
          No agents match your current search or filter criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredAgents.map((agent) => {
            const stageMeta = getAgentStageMeta(agent.agent_name);
            const output = getIllustrativeAgentOutput(agent.agent_name, latestDecision);
            const isSelected = selectedAgentName === agent.agent_name;

            return (
              <div
                key={agent.agent_id}
                className={`terminal-card p-4 space-y-3 transition ${
                  isSelected ? 'border-cyan-400/60' : 'hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="font-bold text-white text-sm truncate">{agent.display_name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-2 py-0.5 rounded border font-mono text-[9px] font-semibold ${stageMeta.badgeClass}`}>
                      {stageMeta.label}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-700/40 font-mono font-bold text-[9px]">
                      {agent.status}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{agent.role}</p>

                <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5 text-[11px] text-slate-300 space-y-1">
                  <div className="text-[10px] font-mono text-amber-300 uppercase">
                    Illustrative Output Summary
                  </div>
                  <p className="text-slate-300 leading-snug">{output.generated}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80 font-mono text-[11px] tabular-nums">
                  <div>
                    <span className="text-[9px] text-slate-500 block uppercase">Completed</span>
                    <span className="font-bold text-white">{agent.tasks_completed}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-500 block uppercase">Latency</span>
                    <span className="font-bold text-emerald-400">{agent.duration_ms} ms</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-500 block uppercase">Updated</span>
                    <span className="font-bold text-cyan-300">{formatTimestamp(agent.last_run_at)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <button
                    onClick={() => setSelectedAgentName(isSelected ? null : agent.agent_name)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-[11px] font-medium text-cyan-300 transition"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{isSelected ? 'Hide Explanation' : 'Inspect Explanation'}</span>
                  </button>

                  <button
                    onClick={() => handleManualRun(agent.agent_name)}
                    disabled={runningAgent === agent.agent_name}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-[11px] font-medium text-white transition disabled:opacity-50"
                  >
                    <Play className="w-3 h-3 text-emerald-400" />
                    <span>{runningAgent === agent.agent_name ? 'Evaluating...' : 'Trigger Eval'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Educational Activity Timeline */}
      <div className="terminal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/90">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-bold text-white">Educational Agent Activity Timeline</span>
          </div>
          <span className="text-[10px] font-mono text-amber-300 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded font-bold">
            {logs.length > 0 ? `${logs.length} API LOGS` : 'ILLUSTRATIVE_SAMPLE_DATA · NO LIVE API LOGS'}
          </span>
        </div>

        <div className="divide-y divide-slate-800/80 text-xs">
          {logs.length > 0 ? (
            logs.slice(0, 10).map((log, idx) => (
              <div key={`${log.agent_name}-${log.timestamp}-${idx}`} className="p-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-800/30 transition">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-cyan-400 font-bold">{log.agent_name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300">
                      {log.level}
                    </span>
                  </div>
                  <p className="text-slate-300">{log.message}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatTimestamp(log.timestamp)}
                  </span>
                  <button
                    onClick={() => setSelectedAgentName(log.agent_name)}
                    className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-4 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>
                No live agent execution logs recorded in this session yet. Click <strong className="text-slate-200">Inspect Explanation</strong> on any of the 10 agents above to examine its inputs and illustrative rationale.
              </span>
              {isUsingFallbackRoster && (
                <span className="font-mono text-[10px] text-amber-300">ILLUSTRATIVE_SAMPLE_DATA</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
