import type { ResearchDatasetBundle, ResearchReport } from '../research/types.ts';
import type {
  DatasetComparisonReport,
  ExplainableResearchInsight,
  GraphFilterState,
  HistoricalPattern,
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  KnowledgeGraphNodeType,
  KnowledgeGraphRelationType,
  ResearchKnowledgeGraph,
} from './types.ts';

const STORAGE_KEY = 'nextrade_phase59_graph_filters_v1';

const DEFAULT_FILTER_STATE: GraphFilterState = {
  searchQuery: '',
  nodeTypeFilter: 'ALL',
  relationshipFilter: 'ALL',
  selectedNodeId: null,
};

const VALID_NODE_TYPES: Array<'ALL' | KnowledgeGraphNodeType> = [
  'ALL',
  'DATASET',
  'DATA_QUALITY',
  'INDICATOR',
  'VOLATILITY',
  'PATTERN',
  'INSIGHT',
  'COMPARISON',
  'REPORT',
];

const VALID_REL_TYPES: Array<'ALL' | KnowledgeGraphRelationType> = [
  'ALL',
  'HAS_QUALITY_ASSESSMENT',
  'CONTAINS_PATTERN',
  'OBSERVED_IN_DATASET',
  'SUPPORTED_BY_DATASET',
  'REFERENCES_INDICATOR',
  'REFERENCES_VOLATILITY',
  'COMPARES_DATASETS',
  'INCLUDES_INSIGHT',
];

export function parseGraphFilterStateSafely(raw: string | null): GraphFilterState {
  try {
    if (!raw) return { ...DEFAULT_FILTER_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_FILTER_STATE };
    }
    return {
      searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      nodeTypeFilter: VALID_NODE_TYPES.includes(parsed.nodeTypeFilter)
        ? parsed.nodeTypeFilter
        : 'ALL',
      relationshipFilter: VALID_REL_TYPES.includes(parsed.relationshipFilter)
        ? parsed.relationshipFilter
        : 'ALL',
      selectedNodeId: typeof parsed.selectedNodeId === 'string' ? parsed.selectedNodeId : null,
    };
  } catch {
    return { ...DEFAULT_FILTER_STATE };
  }
}

export function saveGraphFilterStateSafely(state: GraphFilterState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function loadGraphFilterStateSafely(): GraphFilterState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_FILTER_STATE };
    return parseGraphFilterStateSafely(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return { ...DEFAULT_FILTER_STATE };
  }
}

export function buildResearchKnowledgeGraph(inputs: {
  bundles: ResearchDatasetBundle[];
  comparisons: DatasetComparisonReport[];
  patterns: HistoricalPattern[];
  insights: ExplainableResearchInsight[];
  reports: ResearchReport[];
  rebuiltAtIso?: string;
}): ResearchKnowledgeGraph {
  const nodeMap = new Map<string, KnowledgeGraphNode>();
  const edgeMap = new Map<string, KnowledgeGraphEdge>();
  const datasetRefToId = new Map<string, string>();
  const datasetRefToIndId = new Map<string, string>();
  const datasetRefToVolId = new Map<string, string>();

  const addNode = (node: KnowledgeGraphNode) => {
    if (!nodeMap.has(node.id)) {
      nodeMap.set(node.id, node);
    }
  };

  const addEdge = (edge: KnowledgeGraphEdge) => {
    // Missing-reference guard: only add edges between existing nodes
    if (!nodeMap.has(edge.sourceId) || !nodeMap.has(edge.targetId)) return;
    if (!edgeMap.has(edge.id)) {
      edgeMap.set(edge.id, edge);
    }
  };

  // 1. Datasets, Phase 57 Data Quality, Indicators, Volatility
  for (const b of inputs.bundles) {
    const q = b.qualityReport;
    const dsRef = `${q.provenance.datasetName} (${q.provenance.version})`;
    const dsId = `ds-${q.provenance.version}`;
    const dqId = `dq-${q.provenance.version}`;
    const indId = `ind-${q.provenance.version}`;
    const volId = `vol-${q.provenance.version}`;

    datasetRefToId.set(dsRef, dsId);
    datasetRefToIndId.set(dsRef, indId);
    datasetRefToVolId.set(dsRef, volId);

    addNode({
      id: dsId,
      type: 'DATASET',
      label: q.provenance.datasetName,
      subtitle: `${b.bars.length} bars · ${q.provenance.dateRange}`,
      datasetRef: dsRef,
      provenance: q.provenance.origin,
      category: 'DATASET',
      metadata: [
        `Version: ${q.provenance.version}`,
        `Origin: ${q.provenance.origin}`,
        `Date Range: ${q.provenance.dateRange}`,
      ],
    });

    addNode({
      id: dqId,
      type: 'DATA_QUALITY',
      label: `Quality ${q.score}/100 (${q.grade})`,
      subtitle: `${q.validation.validRows}/${q.validation.totalRows} valid · ${q.anomalies.length} anomalies`,
      datasetRef: dsRef,
      provenance: q.provenance.origin,
      category: 'DATA_QUALITY',
      metadata: [
        `Score: ${q.score}/100 (${q.grade})`,
        `Anomalies: ${q.anomalies.length}`,
      ],
    });

    addNode({
      id: indId,
      type: 'INDICATOR',
      label: `Indicators (${q.provenance.datasetName.split(' ')[0]})`,
      subtitle: `RSI14: ${b.indicators.rsi14?.toFixed(1) ?? 'N/A'} · ${b.indicators.trendBias}`,
      datasetRef: dsRef,
      provenance: q.provenance.origin,
      category: 'TECHNICAL_INDICATOR',
      metadata: [
        `EMA-20: ${b.indicators.ema20?.toFixed(2) ?? 'N/A'}`,
        `EMA-50: ${b.indicators.ema50?.toFixed(2) ?? 'N/A'}`,
        `RSI-14: ${b.indicators.rsi14?.toFixed(2) ?? 'N/A'}`,
      ],
    });

    addNode({
      id: volId,
      type: 'VOLATILITY',
      label: `Volatility (${b.volatility.regime})`,
      subtitle: `R20: ${b.volatility.latestVolPct?.toFixed(2) ?? 'N/A'}%`,
      datasetRef: dsRef,
      provenance: q.provenance.origin,
      category: 'VOLATILITY',
      metadata: [
        `Regime: ${b.volatility.regime}`,
        `Latest 20-Bar Vol: ${b.volatility.latestVolPct?.toFixed(2) ?? 'N/A'}%`,
      ],
    });

    addEdge({
      id: `edge-${dsId}-dq`,
      sourceId: dsId,
      targetId: dqId,
      relationship: 'HAS_QUALITY_ASSESSMENT',
      evidenceRef: `analyzeDatasetQuality (${q.provenance.version})`,
      provenance: q.provenance.origin,
      note: 'Observed Phase 57 validation & anomaly assessment.',
    });
  }

  // 2. Historical Patterns
  for (const pat of inputs.patterns) {
    const patId = `pat-${pat.id}`;
    addNode({
      id: patId,
      type: 'PATTERN',
      label: pat.category,
      subtitle: pat.title,
      datasetRef: pat.datasetRef,
      provenance: pat.provenance,
      category: pat.category,
      metadata: [
        `Sufficiency: ${pat.evidenceSufficiency}`,
        `Records: ${pat.supportingRecordCount}`,
        `Window: ${pat.dateRange}`,
      ],
    });

    const dsId = datasetRefToId.get(pat.datasetRef);
    if (dsId) {
      addEdge({
        id: `edge-${dsId}-${patId}`,
        sourceId: dsId,
        targetId: patId,
        relationship: 'CONTAINS_PATTERN',
        evidenceRef: pat.thresholdsUsed,
        provenance: pat.provenance,
        note: `Pattern observed across ${pat.supportingRecordCount} historical records.`,
      });
      addEdge({
        id: `edge-${patId}-${dsId}`,
        sourceId: patId,
        targetId: dsId,
        relationship: 'OBSERVED_IN_DATASET',
        evidenceRef: pat.methodology,
        provenance: pat.provenance,
        note: 'Non-causal historical pattern observation.',
      });
    }
  }

  // 3. Explainable Insights
  for (const ins of inputs.insights) {
    const insId = `ins-${ins.id}`;
    addNode({
      id: insId,
      type: 'INSIGHT',
      label: ins.category,
      subtitle: ins.title,
      datasetRef: ins.datasetRef,
      provenance: ins.provenance,
      category: ins.category,
      metadata: [
        `Sufficiency: ${ins.evidenceSufficiency}`,
        `Calculation: ${ins.calculationRef}`,
      ],
    });

    const dsId = datasetRefToId.get(ins.datasetRef);
    if (dsId) {
      addEdge({
        id: `edge-${insId}-${dsId}`,
        sourceId: insId,
        targetId: dsId,
        relationship: 'SUPPORTED_BY_DATASET',
        evidenceRef: ins.evidenceReferences.join(' | '),
        provenance: ins.provenance,
        note: 'Evidence-linked dataset reference.',
      });
    } else if (ins.category === 'CROSS_DATASET_DIFFERENCES' && ins.datasetRef.includes(' vs ')) {
      const [refA, refB] = ins.datasetRef.split(' vs ');
      const idA = datasetRefToId.get(refA);
      const idB = datasetRefToId.get(refB);
      if (idA) {
        addEdge({
          id: `edge-${insId}-${idA}`,
          sourceId: insId,
          targetId: idA,
          relationship: 'SUPPORTED_BY_DATASET',
          evidenceRef: ins.evidenceReferences.join(' | '),
          provenance: ins.provenance,
          note: 'Cross-dataset insight linked to Dataset A.',
        });
      }
      if (idB) {
        addEdge({
          id: `edge-${insId}-${idB}`,
          sourceId: insId,
          targetId: idB,
          relationship: 'SUPPORTED_BY_DATASET',
          evidenceRef: ins.evidenceReferences.join(' | '),
          provenance: ins.provenance,
          note: 'Cross-dataset insight linked to Dataset B.',
        });
      }
    }

    const indId = datasetRefToIndId.get(ins.datasetRef);
    if (indId && (ins.category === 'TECHNICAL_INDICATOR_BEHAVIOR' || ins.calculationRef.includes('Indicator'))) {
      addEdge({
        id: `edge-${insId}-${indId}`,
        sourceId: insId,
        targetId: indId,
        relationship: 'REFERENCES_INDICATOR',
        evidenceRef: ins.calculationRef,
        provenance: ins.provenance,
        note: 'References measured technical indicator series.',
      });
    }

    const volId = datasetRefToVolId.get(ins.datasetRef);
    if (volId && (ins.category === 'VOLATILITY_AND_RISK' || ins.calculationRef.includes('Volatility'))) {
      addEdge({
        id: `edge-${insId}-${volId}`,
        sourceId: insId,
        targetId: volId,
        relationship: 'REFERENCES_VOLATILITY',
        evidenceRef: ins.calculationRef,
        provenance: ins.provenance,
        note: 'References measured volatility & drawdown observations.',
      });
    }
  }

  // 4. Cross-Dataset Comparisons
  for (const cmp of inputs.comparisons) {
    const cmpId = `cmp-${cmp.id}`;
    addNode({
      id: cmpId,
      type: 'COMPARISON',
      label: `Comparison (${cmp.compatibilityStatus})`,
      subtitle: `${cmp.datasetARef} vs ${cmp.datasetBRef}`,
      datasetRef: `${cmp.datasetARef} vs ${cmp.datasetBRef}`,
      provenance: cmp.provenanceA,
      category: cmp.compatibilityStatus,
      metadata: [`Compatibility: ${cmp.compatibilityStatus}`, cmp.summary],
    });

    const dsA = datasetRefToId.get(cmp.datasetARef);
    const dsB = datasetRefToId.get(cmp.datasetBRef);
    if (dsA) {
      addEdge({
        id: `edge-${cmpId}-A-${dsA}`,
        sourceId: cmpId,
        targetId: dsA,
        relationship: 'COMPARES_DATASETS',
        evidenceRef: cmp.methodology,
        provenance: cmp.provenanceA,
        note: 'Dataset A in side-by-side comparison.',
      });
    }
    if (dsB) {
      addEdge({
        id: `edge-${cmpId}-B-${dsB}`,
        sourceId: cmpId,
        targetId: dsB,
        relationship: 'COMPARES_DATASETS',
        evidenceRef: cmp.methodology,
        provenance: cmp.provenanceB,
        note: 'Dataset B in side-by-side comparison.',
      });
    }
  }

  // 5. Research Reports
  for (const rep of inputs.reports) {
    const repId = `rep-${rep.id}`;
    const dsRef = `${rep.datasetName} (${rep.datasetVersion})`;
    addNode({
      id: repId,
      type: 'REPORT',
      label: rep.title,
      subtitle: `v${rep.reportVersion || 1} · ${rep.methodologyId}`,
      datasetRef: dsRef,
      provenance: rep.provenance,
      category: rep.methodologyId,
      metadata: [
        `Report Version: v${rep.reportVersion || 1}`,
        `Quality: ${rep.qualityScore}/100 (${rep.qualityGrade})`,
        `Date Range: ${rep.dateRange}`,
      ],
    });

    const dsId = datasetRefToId.get(dsRef);
    if (dsId) {
      addEdge({
        id: `edge-${repId}-${dsId}`,
        sourceId: repId,
        targetId: dsId,
        relationship: 'SUPPORTED_BY_DATASET',
        evidenceRef: rep.methodologyLabel,
        provenance: rep.provenance,
        note: 'Report generated from validated dataset.',
      });
    }

    for (const ins of inputs.insights) {
      if (ins.datasetRef === dsRef) {
        addEdge({
          id: `edge-${repId}-ins-${ins.id}`,
          sourceId: repId,
          targetId: `ins-${ins.id}`,
          relationship: 'INCLUDES_INSIGHT',
          evidenceRef: ins.calculationRef,
          provenance: rep.provenance,
          note: 'Report incorporates dataset-linked explainable insight.',
        });
      }
    }
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
    rebuiltAtIso: inputs.rebuiltAtIso || new Date().toISOString(),
  };
}
