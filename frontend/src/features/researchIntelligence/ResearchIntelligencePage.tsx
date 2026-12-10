import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  GitCompare,
  FileSearch,
  Sparkles,
  BookMarked,
  History,
  Info,
  Network,
} from 'lucide-react';
import { api } from '../../services/api';
import { buildResearchDatasetBundle } from '../../services/research/researchDatasetService';
import { dataQualityMonitorService } from '../../services/dataQualityMonitorService';
import { researchHistoryService } from '../../services/research/researchHistoryService';
import type { ResearchDatasetPresetId } from '../../services/research/types';
import { compareResearchDatasets } from '../../services/researchIntelligence/datasetComparisonService';
import { comparisonHistoryService } from '../../services/researchIntelligence/comparisonHistoryService';
import { patternHistoryService } from '../../services/researchIntelligence/patternHistoryService';
import { insightHistoryService } from '../../services/researchIntelligence/insightHistoryService';
import {
  buildComparisonCsv,
  buildComparisonMarkdown,
  buildInsightsCsv,
  buildInsightsMarkdown,
  buildIntelligenceHistoryCsv,
  buildKnowledgeBaseCsv,
  buildPatternHistoryCsv,
  buildPatternsCsv,
  buildPatternsMarkdown,
  buildKnowledgeGraphMarkdown,
  buildKnowledgeGraphNodesCsv,
  buildKnowledgeGraphEdgesCsv,
} from '../../services/researchIntelligence/intelligenceExportService';
import {
  buildResearchKnowledgeGraph,
  loadGraphFilterStateSafely,
  saveGraphFilterStateSafely,
} from '../../services/researchIntelligence/knowledgeGraphService';
import { intelligenceHistoryService } from '../../services/researchIntelligence/intelligenceHistoryService';
import { intelligenceWorkspaceService } from '../../services/researchIntelligence/intelligenceWorkspaceService';
import { knowledgeBaseService } from '../../services/researchIntelligence/knowledgeBaseService';
import {
  compareDiscoveredPatterns,
  discoverHistoricalPatterns,
} from '../../services/researchIntelligence/patternDiscoveryService';
import { generateExplainableInsights } from '../../services/researchIntelligence/researchInsightService';
import type {
  ExplainableResearchInsight,
  HistoricalPattern,
  IntelligenceHistoryEntry,
  IntelligenceSectionId,
  IntelligenceWorkspaceState,
  KnowledgeBaseEntry,
} from '../../services/researchIntelligence/types';
import { IntelligenceOverviewSection } from './IntelligenceOverviewSection';
import { CrossDatasetComparisonSection } from './CrossDatasetComparisonSection';
import { PatternDiscoverySection } from './PatternDiscoverySection';
import { ExplainableInsightsSection } from './ExplainableInsightsSection';
import { KnowledgeBaseSection } from './KnowledgeBaseSection';
import { KnowledgeGraphSection } from './KnowledgeGraphSection';
import { IntelligenceHistorySection } from './IntelligenceHistorySection';
import { RelevantNewsContextStrip } from '../../components/common/RelevantNewsContextStrip';
import type { PageId } from '../../components/layout/Sidebar';

const SUB_SECTIONS: Array<{
  id: IntelligenceSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Intelligence Overview', icon: LayoutGrid },
  { id: 'comparison', label: 'Cross-Dataset Comparison', icon: GitCompare },
  { id: 'patterns', label: 'Historical Pattern Discovery', icon: FileSearch },
  { id: 'insights', label: 'Explainable Research Insights', icon: Sparkles },
  { id: 'knowledge', label: 'Research Knowledge Base', icon: BookMarked },
  { id: 'graph', label: 'Knowledge Graph', icon: Network },
  { id: 'history', label: 'Intelligence History', icon: History },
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

interface ResearchIntelligencePageProps {
  onNavigate?: (page: PageId) => void;
}

export const ResearchIntelligencePage: React.FC<ResearchIntelligencePageProps> = ({
  onNavigate,
}) => {
  const [workspace, setWorkspace] = useState<IntelligenceWorkspaceState>(() =>
    intelligenceWorkspaceService.getState()
  );
  const [knowledgeEntries, setKnowledgeEntries] = useState<KnowledgeBaseEntry[]>(() =>
    knowledgeBaseService.getEntries()
  );
  const [historyEntries, setHistoryEntries] = useState<IntelligenceHistoryEntry[]>(() =>
    intelligenceHistoryService.getEntries()
  );
  const [savedResearchReportsCount, setSavedResearchReportsCount] = useState<number>(
    () => researchHistoryService.getReports().length
  );
  const [comparisonHistory, setComparisonHistory] = useState(() =>
    comparisonHistoryService.getReports()
  );
  const [viewedComparison, setViewedComparison] = useState<
    import('../../services/researchIntelligence/types').DatasetComparisonReport | null
  >(null);
  const [patternHistory, setPatternHistory] = useState(() => patternHistoryService.getRuns());
  const [viewedPatternRun, setViewedPatternRun] = useState<
    import('../../services/researchIntelligence/types').PatternDiscoveryRun | null
  >(null);
  const [patternCompareId, setPatternCompareId] =
    useState<ResearchDatasetPresetId>('NIFTY_15M_90');
  const [patternStartDate, setPatternStartDate] = useState<string>('');
  const [patternEndDate, setPatternEndDate] = useState<string>('');
  const [insightHistory, setInsightHistory] = useState<ExplainableResearchInsight[]>(() =>
    insightHistoryService.getInsights()
  );
  const [viewedInsight, setViewedInsight] = useState<ExplainableResearchInsight | null>(null);
  const [graphFilters, setGraphFilters] = useState(() => loadGraphFilterStateSafely());
  const [graphRebuildTick, setGraphRebuildTick] = useState(0);

  useEffect(() => intelligenceWorkspaceService.subscribe(setWorkspace), []);
  useEffect(() => knowledgeBaseService.subscribe(setKnowledgeEntries), []);
  useEffect(() => intelligenceHistoryService.subscribe(setHistoryEntries), []);
  useEffect(() => comparisonHistoryService.subscribe(setComparisonHistory), []);
  useEffect(() => patternHistoryService.subscribe(setPatternHistory), []);
  useEffect(() => insightHistoryService.subscribe(setInsightHistory), []);
  useEffect(
    () => researchHistoryService.subscribe((reps) => setSavedResearchReportsCount(reps.length)),
    []
  );

  const bundle1D = useMemo(() => buildResearchDatasetBundle('NIFTY_1D_120'), []);
  const bundle15m = useMemo(() => buildResearchDatasetBundle('NIFTY_15M_90'), []);

  useEffect(() => {
    dataQualityMonitorService.recordReport(bundle1D.qualityReport);
    dataQualityMonitorService.recordReport(bundle15m.qualityReport);
  }, [bundle1D.qualityReport, bundle15m.qualityReport]);
  const getBundle = (id: ResearchDatasetPresetId) =>
    id === 'NIFTY_15M_90' ? bundle15m : bundle1D;

  const comparisonReport = useMemo(
    () => compareResearchDatasets(getBundle(workspace.datasetAId), getBundle(workspace.datasetBId)),
    [workspace.datasetAId, workspace.datasetBId, bundle1D, bundle15m]
  );

  const activePatternBundle = getBundle(workspace.patternDatasetId);
  const defaultPatStart = activePatternBundle.dataset.quality.dateRangeStart || '';
  const defaultPatEnd = activePatternBundle.dataset.quality.dateRangeEnd || '';

  useEffect(() => {
    setPatternStartDate(defaultPatStart);
    setPatternEndDate(defaultPatEnd);
    setViewedPatternRun(null);
  }, [workspace.patternDatasetId, defaultPatStart, defaultPatEnd]);

  const discoveredPatterns = useMemo(
    () =>
      viewedPatternRun
        ? viewedPatternRun.patterns
        : discoverHistoricalPatterns(activePatternBundle, {
            startDate: patternStartDate,
            endDate: patternEndDate,
          }),
    [viewedPatternRun, activePatternBundle, patternStartDate, patternEndDate]
  );

  const patternSimilarity = useMemo(
    () => compareDiscoveredPatterns(activePatternBundle, getBundle(patternCompareId)),
    [activePatternBundle, patternCompareId, bundle1D, bundle15m]
  );

  const generatedInsights = useMemo(() => {
    if (viewedInsight) return [viewedInsight];
    const primary = getBundle(workspace.insightDatasetId);
    const secondary = workspace.insightDatasetId === 'NIFTY_1D_120' ? bundle15m : bundle1D;
    return generateExplainableInsights(primary, secondary);
  }, [viewedInsight, workspace.insightDatasetId, bundle1D, bundle15m]);

  const knowledgeGraph = useMemo(
    () =>
      buildResearchKnowledgeGraph({
        bundles: [bundle1D, bundle15m],
        comparisons: comparisonHistory.length > 0 ? comparisonHistory : [comparisonReport],
        patterns: discoveredPatterns,
        insights: generatedInsights,
        reports: researchHistoryService.getReports(),
      }),
    [
      bundle1D,
      bundle15m,
      comparisonHistory,
      comparisonReport,
      discoveredPatterns,
      generatedInsights,
      savedResearchReportsCount,
      graphRebuildTick,
    ]
  );

  const activeComparison = viewedComparison || comparisonReport;

  const handleRunComparison = () => {
    comparisonHistoryService.saveComparison(comparisonReport);
    setViewedComparison(comparisonReport);
    intelligenceHistoryService.recordEvent(
      'DATASET_COMPARISON',
      comparisonReport.compatibilityStatus === 'COMPATIBLE' ? 'SUCCESS' : 'WARNING',
      `${comparisonReport.datasetARef} vs ${comparisonReport.datasetBRef}`,
      `${comparisonReport.provenanceA} | ${comparisonReport.provenanceB}`,
      comparisonReport.summary
    );
  };

  const handleSaveComparisonToKb = () => {
    const entry: KnowledgeBaseEntry = {
      id: `kb-cmp-${Date.now()}`,
      title: `Comparison: ${comparisonReport.datasetARef} vs ${comparisonReport.datasetBRef}`,
      category: 'COMPARISON',
      tags: ['comparison', comparisonReport.provenanceA],
      summary: `${comparisonReport.rows.length} metrics compared; ${comparisonReport.compatibilityWarnings.length} compatibility warning(s).`,
      details: comparisonReport.rows.map(
        (r) => `${r.metric}: A=${r.valueA} | B=${r.valueB} (${r.differenceNote})`
      ),
      datasetRef: `${comparisonReport.datasetARef} vs ${comparisonReport.datasetBRef}`,
      provenance:
        comparisonReport.provenanceA === 'USER_UPLOADED_CSV'
          ? 'USER_UPLOADED_CSV'
          : 'ILLUSTRATIVE_SAMPLE_DATA',
      calculationRef: 'compareResearchDatasets',
      createdAtIso: new Date().toISOString(),
    };
    knowledgeBaseService.saveEntry(entry);
    intelligenceHistoryService.recordEvent(
      'KNOWLEDGE_SAVED',
      'SUCCESS',
      entry.datasetRef,
      entry.provenance,
      `Saved comparison to Knowledge Base: ${entry.title}`
    );
  };

  const handleRunPatternScan = () => {
    const b = getBundle(workspace.patternDatasetId);
    const ref = `${b.qualityReport.provenance.datasetName} (${b.qualityReport.provenance.version})`;
    const run = {
      id: `pat-run-${Date.now()}`,
      datasetRef: ref,
      provenance: b.qualityReport.provenance.origin,
      dateRange: `${patternStartDate || defaultPatStart} → ${patternEndDate || defaultPatEnd}`,
      patternCount: discoveredPatterns.length,
      patterns: discoveredPatterns,
      summary: `Discovered ${discoveredPatterns.length} historical pattern(s) on ${ref}.`,
      createdAtIso: new Date().toISOString(),
    };
    patternHistoryService.saveRun(run);
    intelligenceHistoryService.recordEvent(
      'PATTERN_DISCOVERY',
      discoveredPatterns.some((p) => p.evidenceSufficiency === 'INSUFFICIENT')
        ? 'INSUFFICIENT'
        : 'SUCCESS',
      ref,
      b.qualityReport.provenance.origin,
      run.summary
    );
  };

  const handleSavePattern = (pat: HistoricalPattern) => {
    const entry: KnowledgeBaseEntry = {
      id: `kb-pat-${pat.id}-${Date.now()}`,
      title: pat.title,
      category: 'PATTERN',
      tags: [pat.category.toLowerCase(), pat.evidenceSufficiency.toLowerCase()],
      summary: pat.supportingObservations[0] || pat.title,
      details: [...pat.supportingObservations, `Methodology: ${pat.methodology}`],
      datasetRef: pat.datasetRef,
      provenance: pat.provenance,
      calculationRef: 'discoverHistoricalPatterns',
      createdAtIso: new Date().toISOString(),
    };
    knowledgeBaseService.saveEntry(entry);
    intelligenceHistoryService.recordEvent(
      'KNOWLEDGE_SAVED',
      'SUCCESS',
      pat.datasetRef,
      pat.provenance,
      `Saved pattern to Knowledge Base: ${pat.title}`
    );
  };

  const handleGenerateInsights = () => {
    setViewedInsight(null);
    const primary = getBundle(workspace.insightDatasetId);
    const secondary = workspace.insightDatasetId === 'NIFTY_1D_120' ? bundle15m : bundle1D;
    const fresh = generateExplainableInsights(primary, secondary);
    insightHistoryService.saveInsights(fresh);
    const ref = `${primary.qualityReport.provenance.datasetName} (${primary.qualityReport.provenance.version})`;
    intelligenceHistoryService.recordEvent(
      'INSIGHT_GENERATION',
      'SUCCESS',
      ref,
      primary.qualityReport.provenance.origin,
      `Generated & archived ${fresh.length} explainable research insight(s) for ${ref}.`
    );
    void api.saveResearchDataQuality({
      datasetId: primary.datasetId,
      datasetName: primary.qualityReport.provenance.datasetName,
      overallScore: primary.qualityReport.score,
      grade: primary.qualityReport.grade,
      rowCount: primary.qualityReport.validation.validRows,
      anomalyCount: primary.qualityReport.anomalies.length,
      anomalies: primary.qualityReport.anomalies.slice(0, 20).map((a) => ({
        id: a.id,
        type: a.type,
        severity: a.severity,
        timestamp: a.timestamp,
      })),
      provenance: primary.qualityReport.provenance.origin,
      idempotencyKey: `dq-${primary.datasetId}-${primary.qualityReport.provenance.version}`,
    }).catch(() => {});
    void api.saveResearchReport({
      datasetId: primary.datasetId,
      title: `Explainable Insights: ${ref}`,
      reportType: 'EXPLAINABLE_INSIGHTS',
      category: 'RESEARCH_INTELLIGENCE',
      summary: `Generated ${fresh.length} explainable research insight(s) for ${ref}.`,
      findings: {
        count: fresh.length,
        titles: fresh.map((i) => i.title),
      },
      provenance: primary.qualityReport.provenance.origin,
    }).catch(() => {});
  };

  const handleSaveInsight = (ins: ExplainableResearchInsight) => {
    const entry: KnowledgeBaseEntry = {
      id: `kb-ins-${Date.now()}`,
      title: ins.title,
      category: 'INSIGHT',
      tags: ['explainable-insight', ins.provenance.toLowerCase()],
      summary: ins.calculationFindings[0] || ins.title,
      details: [
        ...ins.measuredObservations,
        ...ins.calculationFindings,
        ins.generatedExplanation,
      ],
      datasetRef: ins.datasetRef,
      provenance: ins.provenance,
      calculationRef: ins.calculationRef,
      createdAtIso: new Date().toISOString(),
    };
    knowledgeBaseService.saveEntry(entry);
    intelligenceHistoryService.recordEvent(
      'KNOWLEDGE_SAVED',
      'SUCCESS',
      ins.datasetRef,
      ins.provenance,
      `Saved insight to Knowledge Base: ${ins.title}`
    );
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Research Intelligence &amp; Knowledge Engine
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono">
              READ_ONLY_EDUCATIONAL
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Cross-dataset comparison, historical pattern discovery, explainable evidence-backed insights, and local research knowledge base.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 shrink-0">
          <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>No trading signals or predictions</span>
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
              onClick={() => intelligenceWorkspaceService.setActiveSection(sec.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/50'
                  : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {workspace.activeSection === 'overview' && (
        <IntelligenceOverviewSection
          bundles={[bundle1D, bundle15m]}
          completedResearchCount={savedResearchReportsCount}
          discoveredPatternCount={discoveredPatterns.length}
          availableInsightCount={generatedInsights.length}
          knowledgeCount={knowledgeEntries.length}
          history={historyEntries}
          onNavigate={(s) => intelligenceWorkspaceService.setActiveSection(s)}
        />
      )}

      {workspace.activeSection === 'comparison' && (
        <CrossDatasetComparisonSection
          datasetAId={workspace.datasetAId}
          datasetBId={workspace.datasetBId}
          report={activeComparison}
          comparisonHistory={comparisonHistory}
          onSelectPair={(a, b) => {
            setViewedComparison(null);
            intelligenceWorkspaceService.setDatasetPair(a, b);
          }}
          onRunComparison={handleRunComparison}
          onSaveToKnowledge={handleSaveComparisonToKb}
          onViewHistoryReport={(rep) => setViewedComparison(rep)}
          onDeleteHistoryReport={(id) => {
            if (viewedComparison?.id === id) setViewedComparison(null);
            comparisonHistoryService.deleteComparison(id);
          }}
          onExportMd={() =>
            triggerDownload(
              buildComparisonMarkdown(activeComparison),
              `nextrade_dataset_comparison_${new Date().toISOString().slice(0, 10)}.md`,
              'text/markdown;charset=utf-8'
            )
          }
          onExportCsv={() =>
            triggerDownload(
              buildComparisonCsv(activeComparison),
              `nextrade_dataset_comparison_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      {workspace.activeSection === 'patterns' && (
        <PatternDiscoverySection
          datasetId={workspace.patternDatasetId}
          compareDatasetId={patternCompareId}
          startDate={patternStartDate}
          endDate={patternEndDate}
          defaultStartDate={defaultPatStart}
          defaultEndDate={defaultPatEnd}
          patterns={discoveredPatterns}
          similarity={patternSimilarity}
          patternHistory={patternHistory}
          onSelectDataset={(id) => intelligenceWorkspaceService.setPatternDatasetId(id)}
          onSelectCompareDataset={setPatternCompareId}
          onChangeDateRange={(s, e) => {
            setViewedPatternRun(null);
            setPatternStartDate(s);
            setPatternEndDate(e);
          }}
          onRunDiscovery={handleRunPatternScan}
          onSavePattern={handleSavePattern}
          onViewHistoryRun={(run) => setViewedPatternRun(run)}
          onDeleteHistoryRun={(id) => {
            if (viewedPatternRun?.id === id) setViewedPatternRun(null);
            patternHistoryService.deleteRun(id);
          }}
          onExportMd={() =>
            triggerDownload(
              buildPatternsMarkdown(discoveredPatterns, patternSimilarity),
              `nextrade_patterns_${new Date().toISOString().slice(0, 10)}.md`,
              'text/markdown;charset=utf-8'
            )
          }
          onExportCsv={() =>
            triggerDownload(
              buildPatternsCsv(discoveredPatterns),
              `nextrade_patterns_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
          onExportHistoryCsv={(runs) =>
            triggerDownload(
              buildPatternHistoryCsv(runs),
              `nextrade_pattern_history_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      {workspace.activeSection === 'insights' && (
        <ExplainableInsightsSection
          datasetId={workspace.insightDatasetId}
          insights={generatedInsights}
          insightHistory={insightHistory}
          onSelectDataset={(id) => {
            setViewedInsight(null);
            intelligenceWorkspaceService.setInsightDatasetId(id);
          }}
          onGenerateInsights={handleGenerateInsights}
          onSaveInsight={handleSaveInsight}
          onViewHistoryInsight={(ins) => setViewedInsight(ins)}
          onDeleteHistoryInsight={(id) => {
            if (viewedInsight?.id === id) setViewedInsight(null);
            insightHistoryService.deleteInsight(id);
          }}
          onExportMd={() =>
            triggerDownload(
              buildInsightsMarkdown(generatedInsights),
              `nextrade_explainable_insights_${new Date().toISOString().slice(0, 10)}.md`,
              'text/markdown;charset=utf-8'
            )
          }
          onExportCsv={() =>
            triggerDownload(
              buildInsightsCsv(generatedInsights),
              `nextrade_explainable_insights_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
          onExportHistoryCsv={(items) =>
            triggerDownload(
              buildInsightsCsv(items),
              `nextrade_insight_history_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      {workspace.activeSection === 'knowledge' && (
        <KnowledgeBaseSection
          entries={knowledgeEntries}
          onDelete={(id) => knowledgeBaseService.deleteEntry(id)}
          onExportCsv={(entries) =>
            triggerDownload(
              buildKnowledgeBaseCsv(entries),
              `nextrade_knowledge_base_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      {workspace.activeSection === 'graph' && (
        <KnowledgeGraphSection
          graph={knowledgeGraph}
          filters={graphFilters}
          onChangeFilters={(next) => {
            setGraphFilters(next);
            saveGraphFilterStateSafely(next);
          }}
          onRebuildGraph={() => setGraphRebuildTick((t) => t + 1)}
          onExportMd={() =>
            triggerDownload(
              buildKnowledgeGraphMarkdown(knowledgeGraph),
              `nextrade_knowledge_graph_${new Date().toISOString().slice(0, 10)}.md`,
              'text/markdown;charset=utf-8'
            )
          }
          onExportNodesCsv={() =>
            triggerDownload(
              buildKnowledgeGraphNodesCsv(knowledgeGraph),
              `nextrade_knowledge_graph_nodes_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
          onExportEdgesCsv={() =>
            triggerDownload(
              buildKnowledgeGraphEdgesCsv(knowledgeGraph),
              `nextrade_knowledge_graph_edges_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      {workspace.activeSection === 'history' && (
        <IntelligenceHistorySection
          entries={historyEntries}
          onExportCsv={(entries) =>
            triggerDownload(
              buildIntelligenceHistoryCsv(entries),
              `nextrade_intelligence_history_${new Date().toISOString().slice(0, 10)}.csv`,
              'text/csv;charset=utf-8'
            )
          }
        />
      )}

      <RelevantNewsContextStrip
        contextLabel="Cross-Dataset & Pattern Intelligence"
        onNavigate={onNavigate}
      />
    </div>
  );
};
