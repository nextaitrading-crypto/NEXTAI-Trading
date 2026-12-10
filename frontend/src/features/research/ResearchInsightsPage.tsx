import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  LineChart,
  Sliders,
  Activity,
  FileText,
  History,
  Info,
} from 'lucide-react';
import { api } from '../../services/api';
import { dataQualityMonitorService } from '../../services/dataQualityMonitorService';
import { notificationCenterService } from '../../services/notificationCenterService';
import {
  buildResearchDatasetBundle,
  parseResearchCsvUpload,
} from '../../services/research/researchDatasetService';
import {
  buildResearchHistoryCsv,
  buildResearchReportCsv,
  buildResearchReportMarkdown,
} from '../../services/research/researchExportService';
import { researchHistoryService } from '../../services/research/researchHistoryService';
import { generateResearchReport } from '../../services/research/researchReportService';
import { researchWorkspaceService } from '../../services/research/researchWorkspaceService';
import type {
  ResearchDatasetBundle,
  ResearchDatasetPresetId,
  ResearchMethodologyId,
  ResearchReport,
  ResearchSectionId,
  ResearchWorkspaceState,
} from '../../services/research/types';
import { ResearchOverviewSection } from './ResearchOverviewSection';
import { HistoricalResearchSection } from './HistoricalResearchSection';
import { ResearchReportSection } from './ResearchReportSection';
import { ResearchHistorySection } from './ResearchHistorySection';
import { RelevantNewsContextStrip } from '../../components/common/RelevantNewsContextStrip';
import type { PageId } from '../../components/layout/Sidebar';

const SUB_SECTIONS: Array<{
  id: ResearchSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Research Overview', icon: LayoutGrid },
  { id: 'historical', label: 'Historical Market Research', icon: LineChart },
  { id: 'indicators', label: 'Technical Indicator Research', icon: Sliders },
  { id: 'volatility', label: 'Volatility Analysis', icon: Activity },
  { id: 'reports', label: 'AI Research Reports', icon: FileText },
  { id: 'history', label: 'Research History', icon: History },
];

function triggerDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface ResearchInsightsPageProps {
  onNavigate?: (page: PageId) => void;
}

export const ResearchInsightsPage: React.FC<ResearchInsightsPageProps> = ({ onNavigate }) => {
  const [workspace, setWorkspace] = useState<ResearchWorkspaceState>(() =>
    researchWorkspaceService.getState()
  );
  const [savedReports, setSavedReports] = useState<ResearchReport[]>(() =>
    researchHistoryService.getReports()
  );
  const [customBundle, setCustomBundle] = useState<ResearchDatasetBundle | null>(null);
  const [activeReport, setActiveReport] = useState<ResearchReport | null>(null);

  useEffect(() => researchWorkspaceService.subscribe(setWorkspace), []);
  useEffect(() => researchHistoryService.subscribe(setSavedReports), []);

  const activeBundle = useMemo<ResearchDatasetBundle>(() => {
    if (customBundle) return customBundle;
    return buildResearchDatasetBundle(workspace.selectedPreset);
  }, [customBundle, workspace.selectedPreset]);

  useEffect(() => {
    dataQualityMonitorService.recordReport(activeBundle.qualityReport);
  }, [activeBundle.qualityReport]);

  const handleSelectPreset = (preset: ResearchDatasetPresetId) => {
    setCustomBundle(null);
    researchWorkspaceService.setSelectedPreset(preset);
  };

  const handleUploadCsv = (csvText: string, fileName: string) => {
    const nextBundle = parseResearchCsvUpload(csvText, fileName);
    setCustomBundle(nextBundle);
    if (!nextBundle.qualityReport.validation.isValid) {
      researchWorkspaceService.setError(
        nextBundle.dataset.quality.errors[0] || `Validation failed for ${fileName}.`
      );
    } else {
      researchWorkspaceService.setError(null);
    }
    void api.saveResearchDataQuality({
      datasetId: nextBundle.datasetId,
      datasetName: nextBundle.qualityReport.provenance.datasetName,
      overallScore: nextBundle.qualityReport.score,
      grade: nextBundle.qualityReport.grade,
      rowCount: nextBundle.qualityReport.validation.validRows,
      anomalyCount: nextBundle.qualityReport.anomalies.length,
      anomalies: nextBundle.qualityReport.anomalies.slice(0, 20).map((a) => ({
        id: a.id,
        type: a.type,
        severity: a.severity,
        timestamp: a.timestamp,
      })),
      provenance: nextBundle.qualityReport.provenance.origin,
      idempotencyKey: `dq-${nextBundle.datasetId}-${nextBundle.qualityReport.provenance.version}`,
    }).catch(() => {});
  };

  const handleOversizedCsv = (fileName: string) => {
    researchWorkspaceService.setError(
      `${fileName} exceeds the maximum 2 MB educational sandbox limit.`
    );
  };

  const handleGenerateReport = (options: {
    customTitle: string;
    methodologyId: ResearchMethodologyId;
    startDate: string;
    endDate: string;
    includedSections: import('../../services/research/types').ResearchReportSectionKey[];
  }) => {
    const rep = generateResearchReport(activeBundle, options);
    setActiveReport(rep);
  };

  const handleSaveReport = (report: ResearchReport) => {
    const saved = researchHistoryService.saveReport(report);
    setActiveReport(saved);
    researchWorkspaceService.setSelectedReportId(saved.id);
    notificationCenterService.addNotification({
      category: 'HISTORICAL_ANALYSIS',
      severity: 'INFO',
      title: 'Research Report Saved',
      message: `${saved.title} v${saved.reportVersion} (${saved.provenance}) archived to local Research History.`,
      dedupeKey: `research-save-${saved.id}`,
      cooldownMs: 3000,
    });
    void api.saveResearchReport({
      reportId: saved.id,
      datasetId: saved.datasetId,
      title: saved.title,
      reportType: 'RESEARCH_REPORT',
      category: saved.methodologyId || 'GENERAL_RESEARCH',
      summary: saved.observedResults.map((r) => `${r.label}: ${r.value}`).join(' | ') || saved.title,
      findings: {
        reportVersion: saved.reportVersion,
        methodologyLabel: saved.methodologyLabel,
        qualityScore: saved.qualityScore,
        qualityGrade: saved.qualityGrade,
        sectionsCount: saved.sections.length,
      },
      provenance: saved.provenance,
      idempotencyKey: `rep-${saved.id}-v${saved.reportVersion}`,
    }).catch(() => {});
  };

  const handleViewReport = (report: ResearchReport) => {
    setActiveReport(report);
    researchWorkspaceService.setSelectedReportId(report.id);
    researchWorkspaceService.setActiveSection('reports');
  };

  const isSaved = Boolean(activeReport && savedReports.some((r) => r.id === activeReport.id));

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              AI Research &amp; Insights Workspace
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono">
              READ_ONLY_EDUCATIONAL
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Modular historical market research, indicator &amp; volatility analytics, Phase 57 Data Quality checks, and educational AI research reports.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 shrink-0">
          <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>Built-in samples: ILLUSTRATIVE_SAMPLE_DATA</span>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        {SUB_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const active = workspace.activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => researchWorkspaceService.setActiveSection(sec.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/50'
                  : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Section */}
      {workspace.activeSection === 'overview' && (
        <ResearchOverviewSection
          bundle={activeBundle}
          reports={savedReports}
          onSelectPreset={handleSelectPreset}
          onNavigateSection={(sec) => researchWorkspaceService.setActiveSection(sec)}
          onOpenReport={handleViewReport}
        />
      )}

      {(workspace.activeSection === 'historical' ||
        workspace.activeSection === 'indicators' ||
        workspace.activeSection === 'volatility') && (
        <HistoricalResearchSection
          mode={workspace.activeSection}
          bundle={activeBundle}
          errorMessage={workspace.errorMessage}
          onSelectPreset={handleSelectPreset}
          onUploadCsv={handleUploadCsv}
          onOversizedCsv={handleOversizedCsv}
        />
      )}

      {workspace.activeSection === 'reports' && (
        <ResearchReportSection
          bundle={activeBundle}
          activeReport={activeReport}
          onSelectPreset={handleSelectPreset}
          onGenerateReport={handleGenerateReport}
          onSaveReport={handleSaveReport}
          onExportMarkdown={(rep) =>
            triggerDownload(
              buildResearchReportMarkdown(rep),
              `nextrade_research_report_${rep.datasetVersion}_v${rep.reportVersion || 1}.md`,
              'text/markdown;charset=utf-8'
            )
          }
          onExportCsv={(rep) =>
            triggerDownload(
              buildResearchReportCsv(rep),
              `nextrade_research_report_${rep.datasetVersion}_v${rep.reportVersion || 1}.csv`,
              'text/csv;charset=utf-8'
            )
          }
          isSaved={isSaved}
        />
      )}

      {workspace.activeSection === 'history' && (
        <ResearchHistorySection
          reports={savedReports}
          onViewReport={handleViewReport}
          onDeleteReport={(id) => researchHistoryService.deleteReport(id)}
          onExportReportMd={(rep) =>
            triggerDownload(
              buildResearchReportMarkdown(rep),
              `nextrade_research_report_${rep.datasetVersion}_v${rep.reportVersion || 1}.md`,
              'text/markdown;charset=utf-8'
            )
          }
          onExportReportCsv={(rep) =>
            triggerDownload(
              buildResearchReportCsv(rep),
              `nextrade_research_report_${rep.datasetVersion}_v${rep.reportVersion || 1}.csv`,
              'text/csv;charset=utf-8'
            )
          }
          onExportHistoryCsv={(reps) =>
            triggerDownload(
              buildResearchHistoryCsv(reps),
              `nextrade_research_history_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      <RelevantNewsContextStrip
        contextLabel={activeBundle.qualityReport.provenance.datasetName}
        onNavigate={onNavigate}
      />
    </div>
  );
};
