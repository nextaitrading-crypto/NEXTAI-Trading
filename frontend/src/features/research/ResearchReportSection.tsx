import React, { useEffect, useState } from 'react';
import {
  FileText,
  Sparkles,
  Save,
  Download,
  AlertCircle,
  CheckCircle2,
  Printer,
  Calendar,
  X,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import {
  ALL_REPORT_SECTIONS,
  RESEARCH_METHODOLOGIES,
} from '../../services/research/researchReportService';
import type {
  ResearchDatasetBundle,
  ResearchDatasetPresetId,
  ResearchMethodologyId,
  ResearchReport,
  ResearchReportSectionKey,
} from '../../services/research/types';

interface ResearchReportSectionProps {
  bundle: ResearchDatasetBundle;
  activeReport: ResearchReport | null;
  onSelectPreset: (preset: ResearchDatasetPresetId) => void;
  onGenerateReport: (options: {
    customTitle: string;
    methodologyId: ResearchMethodologyId;
    startDate: string;
    endDate: string;
    includedSections: ResearchReportSectionKey[];
  }) => void;
  onSaveReport: (report: ResearchReport) => void;
  onExportMarkdown: (report: ResearchReport) => void;
  onExportCsv: (report: ResearchReport) => void;
  isSaved: boolean;
}

export const ResearchReportSection: React.FC<ResearchReportSectionProps> = ({
  bundle,
  activeReport,
  onSelectPreset,
  onGenerateReport,
  onSaveReport,
  onExportMarkdown,
  onExportCsv,
  isSaved,
}) => {
  const [customTitle, setCustomTitle] = useState('');
  const [methodologyId, setMethodologyId] =
    useState<ResearchMethodologyId>('HISTORICAL_MARKET_RESEARCH');
  const [startDate, setStartDate] = useState<string>(bundle.dataset.quality.dateRangeStart || '');
  const [endDate, setEndDate] = useState<string>(bundle.dataset.quality.dateRangeEnd || '');
  const [includedSections, setIncludedSections] = useState<ResearchReportSectionKey[]>(() =>
    ALL_REPORT_SECTIONS.map((s) => s.key)
  );
  const [isPrintView, setIsPrintView] = useState(false);

  useEffect(() => {
    setStartDate(bundle.dataset.quality.dateRangeStart || '');
    setEndDate(bundle.dataset.quality.dateRangeEnd || '');
  }, [bundle.datasetId, bundle.dataset.quality.dateRangeStart, bundle.dataset.quality.dateRangeEnd]);

  const toggleSection = (key: ResearchReportSectionKey) => {
    setIncludedSections((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  return (
    <div className="space-y-4">
      {/* Report Customization & Generator Controls */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              AI Research Report Intelligence (Unified Engine)
            </h3>
            <p className="text-xs text-slate-400">
              Combines Historical Market, Technical Indicator, Volatility, and Phase 57 Data Quality findings.
            </p>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/50 text-cyan-300 border border-cyan-500/30 font-mono">
            {bundle.qualityReport.provenance.origin}
          </span>
        </div>

        {/* Dataset, Date Range, Title & Methodology */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Dataset</label>
            <select
              aria-label="Report Dataset"
              value={
                bundle.datasetId === 'NIFTY_1D_120' || bundle.datasetId === 'NIFTY_15M_90'
                  ? bundle.datasetId
                  : 'CUSTOM'
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'NIFTY_1D_120' || val === 'NIFTY_15M_90') {
                  onSelectPreset(val);
                }
              }}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              {RESEARCH_DATASET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
              {bundle.datasetId !== 'NIFTY_1D_120' && bundle.datasetId !== 'NIFTY_15M_90' && (
                <option value="CUSTOM">{bundle.qualityReport.provenance.datasetName}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Research Methodology</label>
            <select
              aria-label="Report Methodology"
              value={methodologyId}
              onChange={(e) => setMethodologyId(e.target.value as ResearchMethodologyId)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              {RESEARCH_METHODOLOGIES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Research Title (Optional)</label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={`${bundle.qualityReport.provenance.datasetName} Study`}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-cyan-400" />
              Date Range
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="Report Start Date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-[11px] text-white"
              />
              <input
                type="date"
                aria-label="Report End Date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-[11px] text-white"
              />
            </div>
          </div>
        </div>

        {/* Section Customization */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-400 font-medium">
              Report Sections ({includedSections.length} / {ALL_REPORT_SECTIONS.length} selected)
            </span>
            <button
              type="button"
              onClick={() => setIncludedSections(ALL_REPORT_SECTIONS.map((s) => s.key))}
              className="text-indigo-300 hover:text-indigo-200"
            >
              Select All
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_REPORT_SECTIONS.map((sec) => {
              const checked = includedSections.includes(sec.key);
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors ${
                    checked
                      ? 'bg-indigo-600/20 text-indigo-200 border-indigo-500/50'
                      : 'bg-slate-950/60 text-slate-500 border-slate-800 hover:text-slate-300'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {sec.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() =>
              onGenerateReport({
                customTitle,
                methodologyId,
                startDate,
                endDate,
                includedSections,
              })
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            Generate Research Report Preview
          </button>
        </div>
      </div>

      {/* Print-Friendly View */}
      {activeReport && isPrintView && (
        <div className="bg-white text-slate-900 rounded-xl p-6 space-y-4 border border-slate-300 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-3">
            <div>
              <h4 className="text-lg font-bold">{activeReport.title}</h4>
              <p className="text-xs text-slate-600">
                READ_ONLY_EDUCATIONAL · Version v{activeReport.reportVersion} · Provenance:{' '}
                {activeReport.provenance} · Dataset: {activeReport.datasetName} (
                {activeReport.datasetVersion}) · Range: {activeReport.dateRange}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setIsPrintView(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 text-xs font-medium"
              >
                <X className="w-3.5 h-3.5" />
                Close Print View
              </button>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            {activeReport.sections.map((sec) => (
              <div key={sec.key} className="space-y-1">
                <h5 className="font-bold text-slate-900 uppercase tracking-wide">{sec.title}</h5>
                <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                  {sec.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report Viewer */}
      {!activeReport ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-xs text-slate-400">
          Customize dataset, date range, and sections above, then click{' '}
          <span className="text-indigo-300 font-semibold">Generate Research Report Preview</span> to
          inspect the unified report before saving.
        </div>
      ) : (
        !isPrintView && (
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-white">{activeReport.title}</h4>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/40 font-mono">
                    v{activeReport.reportVersion}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span>Dataset: {activeReport.datasetName}</span>
                  <span className="font-mono">({activeReport.datasetVersion})</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-950/50 text-cyan-300 border border-cyan-500/30 font-mono">
                    {activeReport.provenance}
                  </span>
                  <span>Range: {activeReport.dateRange}</span>
                </div>
                <p className="text-xs text-indigo-300">{activeReport.methodologyLabel}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSaveReport(activeReport)}
                  disabled={isSaved}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    isSaved
                      ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/40 cursor-default'
                      : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/40'
                  }`}
                >
                  {isSaved ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  {isSaved ? 'Saved' : 'Save to History'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintView(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print View
                </button>
                <button
                  type="button"
                  onClick={() => onExportMarkdown(activeReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export (.md)
                </button>
                <button
                  type="button"
                  onClick={() => onExportCsv(activeReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export (.csv)
                </button>
              </div>
            </div>

            {/* Structured Report Sections */}
            {activeReport.sections && activeReport.sections.length > 0 && (
              <div className="space-y-3">
                {activeReport.sections.map((sec) => (
                  <div
                    key={sec.key}
                    className={`rounded-lg border p-3 space-y-1.5 text-xs ${
                      sec.kind === 'GENERATED_COMMENTARY'
                        ? 'bg-indigo-950/20 border-indigo-500/30 text-slate-200'
                        : sec.kind === 'DISCLOSURE'
                        ? 'bg-slate-950/60 border-slate-800 text-slate-400'
                        : 'bg-slate-950/70 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h5 className="font-semibold text-white">{sec.title}</h5>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-cyan-300 border border-slate-700">
                        {sec.kind}
                      </span>
                    </div>
                    <ul className="space-y-1 list-disc list-inside">
                      {sec.items.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Observed Results with Evidence References */}
            <div className="space-y-2">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Evidence-Referenced Measured Metrics ({activeReport.observedResults.length})
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {activeReport.observedResults.map((obs) => (
                  <div
                    key={obs.label}
                    className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span>{obs.label}</span>
                      <span className="font-mono text-emerald-400">{obs.source}</span>
                    </div>
                    <p className="text-xs font-mono font-semibold text-white">{obs.value}</p>
                    {(obs.datasetRef || obs.calculationRef) && (
                      <p className="text-[10px] text-slate-500 font-mono truncate">
                        {obs.datasetRef} · {obs.calculationRef}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {activeReport.evidenceNotes && activeReport.evidenceNotes.length > 0 && (
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 flex items-start gap-2 text-xs text-slate-300">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-semibold text-amber-300">
                    Evidence Consistency &amp; Sufficiency Notes
                  </span>
                  {activeReport.evidenceNotes.map((n, i) => (
                    <p key={i} className="text-slate-400">
                      {n}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};
