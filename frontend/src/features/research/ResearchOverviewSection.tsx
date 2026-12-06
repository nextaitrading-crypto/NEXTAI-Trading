import React from 'react';
import {
  Activity,
  Database,
  FileText,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type {
  ResearchDatasetBundle,
  ResearchDatasetPresetId,
  ResearchReport,
  ResearchSectionId,
} from '../../services/research/types';

interface ResearchOverviewSectionProps {
  bundle: ResearchDatasetBundle;
  reports: ResearchReport[];
  onSelectPreset: (preset: ResearchDatasetPresetId) => void;
  onNavigateSection: (section: ResearchSectionId) => void;
  onOpenReport: (report: ResearchReport) => void;
}

export const ResearchOverviewSection: React.FC<ResearchOverviewSectionProps> = ({
  bundle,
  reports,
  onSelectPreset,
  onNavigateSection,
  onOpenReport,
}) => {
  const { qualityReport, indicators, volatility } = bundle;

  return (
    <div className="space-y-4">
      {/* Executive Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Dataset</span>
            <Database className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-white truncate">
            {qualityReport.provenance.datasetName}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="px-2 py-0.5 rounded border border-cyan-500/30 bg-cyan-950/40 text-cyan-300 font-mono">
              {qualityReport.provenance.origin}
            </span>
            <span className="text-slate-400 font-mono">
              {qualityReport.validation.validRows} bars
            </span>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Phase 57 Quality Score</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">
            {qualityReport.score}/100{' '}
            <span className="text-xs font-semibold text-emerald-400">({qualityReport.grade})</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Anomalies: {qualityReport.anomalies.length} · Version {qualityReport.provenance.version}
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Volatility & Trend</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">
            {volatility.latestVolPct !== null ? `${volatility.latestVolPct.toFixed(2)}%` : 'N/A'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 truncate">
            {volatility.regime} · {indicators.trendBias}
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Saved Research Reports</span>
            <FileText className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-white font-mono">{reports.length}</p>
          <button
            type="button"
            onClick={() => onNavigateSection('reports')}
            className="mt-1 inline-flex items-center gap-1 text-[11px] text-indigo-300 hover:text-indigo-200 font-medium"
          >
            Generate new report <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Available Datasets & Historical Analysis Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Available Educational Datasets</h3>
              <p className="text-xs text-slate-400">
                All built-in series are labeled{' '}
                <span className="text-cyan-300 font-mono">ILLUSTRATIVE_SAMPLE_DATA</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('historical')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
            >
              Open Historical View
            </button>
          </div>

          <div className="space-y-2.5">
            {RESEARCH_DATASET_OPTIONS.map((opt) => {
              const isSelected = bundle.datasetId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`rounded-lg border p-3 transition-colors ${
                    isSelected
                      ? 'border-cyan-500/50 bg-cyan-950/20'
                      : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{opt.label}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/50 text-cyan-300 border border-cyan-500/30 font-mono">
                        {opt.provenance}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (opt.id !== 'CUSTOM_CSV') onSelectPreset(opt.id);
                        }}
                        className="text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                      >
                        {isSelected ? 'Active' : 'Select'}
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{opt.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Historical Analysis Summary & Recent Activity */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Historical Analysis Summary</h3>
              <p className="text-xs text-slate-400">
                Measured observations for {qualityReport.provenance.datasetName}
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[11px]">Period Return</div>
              <div
                className={`mt-0.5 font-mono font-semibold ${
                  indicators.periodReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {indicators.periodReturnPct >= 0 ? '+' : ''}
                {indicators.periodReturnPct.toFixed(2)}%
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[11px]">RSI-14 (Measured)</div>
              <div className="mt-0.5 font-mono font-semibold text-white">
                {indicators.rsi14 !== null ? indicators.rsi14.toFixed(2) : 'N/A'}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[11px]">EMA-20 / EMA-50</div>
              <div className="mt-0.5 font-mono font-semibold text-white">
                {indicators.ema20 !== null ? indicators.ema20.toFixed(1) : 'N/A'} /{' '}
                {indicators.ema50 !== null ? indicators.ema50.toFixed(1) : 'N/A'}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[11px]">Date Range</div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-200 truncate">
                {qualityReport.provenance.dateRange}
              </div>
            </div>
          </div>

          {/* Recent Research Reports */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-400" />
                Recent Research Activity
              </span>
              <button
                type="button"
                onClick={() => onNavigateSection('history')}
                className="text-[11px] text-indigo-300 hover:text-indigo-200"
              >
                View all ({reports.length})
              </button>
            </div>
            {reports.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-3 text-xs text-slate-400">
                No saved research reports yet. Open{' '}
                <button
                  type="button"
                  onClick={() => onNavigateSection('reports')}
                  className="text-indigo-300 underline"
                >
                  AI Research Reports
                </button>{' '}
                to generate and save one.
              </div>
            ) : (
              <div className="space-y-1.5">
                {reports.slice(0, 3).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => onOpenReport(rep)}
                    className="w-full text-left rounded-lg border border-slate-800 bg-slate-950/60 hover:border-indigo-500/40 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{rep.title}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {rep.datasetName} · {rep.provenance}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {rep.createdAtIso.slice(0, 10)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
