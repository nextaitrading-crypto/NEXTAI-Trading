import React from 'react';
import {
  Brain, ShieldAlert, ShieldCheck, CheckCircle2, XCircle, AlertTriangle,
  Activity, RefreshCw, BarChart2, Compass, Layers, Lock
} from 'lucide-react';
import { MultiAgentIntelligencePanel } from '../../types';

interface MultiAgentPanelProps {
  panelData: MultiAgentIntelligencePanel | null;
  onRefresh: () => void;
  isLoading?: boolean;
}

export const MultiAgentPanel: React.FC<MultiAgentPanelProps> = ({
  panelData,
  onRefresh,
  isLoading = false,
}) => {
  if (!panelData) {
    return (
      <div className="flex items-center justify-center h-64 bg-slate-900 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-3 text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
          <span>Synthesizing Multi-Agent Intelligence...</span>
        </div>
      </div>
    );
  }

  const riskVeto = panelData.risk_veto_applied || panelData.risk_gate_override_active;

  return (
    <div className="space-y-6">
      {/* Top Consensus Header */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950/40 to-slate-900 border border-purple-900/40 rounded-xl p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-purple-600/20 rounded-xl border border-purple-500/30">
              <Brain className="w-7 h-7 text-purple-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">10-AGENT MULTI-FACTOR CONSENSUS</h2>
                <span className="text-xs text-purple-300 font-mono bg-purple-950 px-2 py-0.5 rounded border border-purple-800">
                  Consensus: {panelData.overall_consensus}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Synthesizing findings from all 10 specialized intelligence agents for NIFTY 50 options.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-slate-400">Average Confidence</div>
              <div className="text-xl font-mono font-bold text-purple-300">
                {panelData.overall_confidence_pct.toFixed(1)}%
              </div>
            </div>
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh Agents
            </button>
          </div>
        </div>

        {/* Risk Veto Banner */}
        {riskVeto && (
          <div className="mt-4 p-3 bg-rose-950/80 border border-rose-700 rounded-lg flex items-center gap-3 text-rose-200">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            <div className="text-xs">
              <strong className="font-bold">PHASE 13 RISK VETO ENFORCED:</strong> Risk Management Agent rejected execution. By strict architectural mandate, AI confidence can never override risk gates. New paper trades are halted.
            </div>
          </div>
        )}
      </div>

      {/* 10 Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {panelData.agents.map((agent, idx) => {
          const isRiskAgent = agent.agent_id.includes('risk');
          const isSupervisor = agent.agent_id.includes('supervisor');
          
          return (
            <div
              key={agent.agent_id}
              className={`bg-slate-900 border rounded-xl p-4 transition shadow-sm ${
                isRiskAgent
                  ? 'border-rose-900/60 bg-gradient-to-br from-slate-900 to-rose-950/20'
                  : isSupervisor
                  ? 'border-purple-900/60 bg-gradient-to-br from-slate-900 to-purple-950/20'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                      #{idx + 1}
                    </span>
                    <h4 className="text-sm font-bold text-white">{agent.agent_name}</h4>
                    {isRiskAgent && (
                      <span className="text-[9px] font-bold bg-rose-950 text-rose-300 border border-rose-600 px-1.5 py-0.2 rounded-full">
                        FINAL VETO AUTHORITY
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{agent.role}</div>
                </div>

                <div className="text-right">
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                    agent.verdict === 'PASS' || agent.verdict === 'APPROVED' || agent.verdict === 'EXECUTE_PAPER' || agent.verdict === 'HIGH_LIQUIDITY'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                      : agent.verdict === 'REJECT' || agent.verdict === 'NO_TRADE'
                      ? 'bg-rose-950 text-rose-300 border border-rose-700'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}>
                    {agent.verdict}
                  </span>
                </div>
              </div>

              {/* Findings */}
              <div className="text-xs text-slate-300 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80 mb-3 leading-relaxed">
                {agent.findings}
              </div>

              {/* Metrics & Confidence */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Confidence: <strong className="text-white font-mono">{agent.confidence_pct.toFixed(0)}%</strong></span>
                  <span>Data Quality: <strong className="text-emerald-400">{agent.input_data_quality}</strong></span>
                  <span>Status: <strong className="text-slate-300">{agent.status}</strong></span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      agent.confidence_pct >= 80
                        ? 'bg-emerald-500'
                        : agent.confidence_pct >= 60
                        ? 'bg-indigo-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, agent.confidence_pct))}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
