import React, { useMemo } from 'react';
import { Network, Search, RefreshCw, Download, ArrowRight, Info } from 'lucide-react';
import type {
  GraphFilterState,
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  KnowledgeGraphNodeType,
  KnowledgeGraphRelationType,
  ResearchKnowledgeGraph,
} from '../../services/researchIntelligence/types';

interface KnowledgeGraphSectionProps {
  graph: ResearchKnowledgeGraph;
  filters: GraphFilterState;
  onChangeFilters: (next: GraphFilterState) => void;
  onRebuildGraph: () => void;
  onExportMd: () => void;
  onExportNodesCsv: () => void;
  onExportEdgesCsv: () => void;
}

const NODE_COLORS: Record<KnowledgeGraphNodeType, string> = {
  DATASET: '#22d3ee',
  DATA_QUALITY: '#10b981',
  INDICATOR: '#38bdf8',
  VOLATILITY: '#f59e0b',
  PATTERN: '#fb923c',
  INSIGHT: '#818cf8',
  COMPARISON: '#a78bfa',
  REPORT: '#f472b6',
};

const NODE_TYPES: Array<'ALL' | KnowledgeGraphNodeType> = [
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

const REL_TYPES: Array<'ALL' | KnowledgeGraphRelationType> = [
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

const LAYER_ORDER: KnowledgeGraphNodeType[] = [
  'DATASET',
  'DATA_QUALITY',
  'INDICATOR',
  'VOLATILITY',
  'PATTERN',
  'INSIGHT',
  'COMPARISON',
  'REPORT',
];

export const KnowledgeGraphSection: React.FC<KnowledgeGraphSectionProps> = ({
  graph,
  filters,
  onChangeFilters,
  onRebuildGraph,
  onExportMd,
  onExportNodesCsv,
  onExportEdgesCsv,
}) => {
  const { searchQuery, nodeTypeFilter, relationshipFilter, selectedNodeId } = filters;

  const filteredEdges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return graph.edges.filter((e) => {
      const matchRel = relationshipFilter === 'ALL' || e.relationship === relationshipFilter;
      if (!matchRel) return false;
      if (!q) return true;
      return (
        e.relationship.toLowerCase().includes(q) ||
        e.evidenceRef.toLowerCase().includes(q) ||
        e.sourceId.toLowerCase().includes(q) ||
        e.targetId.toLowerCase().includes(q)
      );
    });
  }, [graph.edges, relationshipFilter, searchQuery]);

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const edgeNodeIds =
      relationshipFilter !== 'ALL'
        ? new Set(filteredEdges.flatMap((e) => [e.sourceId, e.targetId]))
        : null;

    return graph.nodes.filter((n) => {
      const matchType = nodeTypeFilter === 'ALL' || n.type === nodeTypeFilter;
      const matchRelEdge = !edgeNodeIds || edgeNodeIds.has(n.id);
      const matchQ =
        !q ||
        n.label.toLowerCase().includes(q) ||
        n.subtitle.toLowerCase().includes(q) ||
        n.datasetRef.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        (edgeNodeIds?.has(n.id) ?? false);
      return matchType && matchRelEdge && matchQ;
    });
  }, [graph.nodes, nodeTypeFilter, relationshipFilter, searchQuery, filteredEdges]);

  const visibleNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes]);

  const visibleEdges = useMemo(
    () =>
      filteredEdges.filter((e) => visibleNodeIds.has(e.sourceId) && visibleNodeIds.has(e.targetId)),
    [filteredEdges, visibleNodeIds]
  );

  const selectedNode: KnowledgeGraphNode | null = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) || null,
    [graph.nodes, selectedNodeId]
  );

  const effectiveSelectedNodeId = selectedNode ? selectedNode.id : null;

  // Connected-node highlighting when a valid node is selected
  const connectedNodeIds = useMemo(() => {
    if (!effectiveSelectedNodeId) return null;
    const set = new Set<string>([effectiveSelectedNodeId]);
    for (const e of graph.edges) {
      if (e.sourceId === effectiveSelectedNodeId) set.add(e.targetId);
      if (e.targetId === effectiveSelectedNodeId) set.add(e.sourceId);
    }
    return set;
  }, [effectiveSelectedNodeId, graph.edges]);

  const selectedConnections: Array<{ edge: KnowledgeGraphEdge; otherNode: KnowledgeGraphNode }> =
    useMemo(() => {
      if (!selectedNode) return [];
      const out: Array<{ edge: KnowledgeGraphEdge; otherNode: KnowledgeGraphNode }> = [];
      for (const e of graph.edges) {
        if (e.sourceId === selectedNode.id) {
          const other = graph.nodes.find((n) => n.id === e.targetId);
          if (other) out.push({ edge: e, otherNode: other });
        } else if (e.targetId === selectedNode.id) {
          const other = graph.nodes.find((n) => n.id === e.sourceId);
          if (other) out.push({ edge: e, otherNode: other });
        }
      }
      return out;
    }, [selectedNode, graph.edges, graph.nodes]);

  // Deterministic layered SVG coordinates
  const layout = useMemo(() => {
    const W = 760;
    const H = 340;
    const pos = new Map<string, { x: number; y: number }>();

    const activeLayers = LAYER_ORDER.filter((t) => filteredNodes.some((n) => n.type === t));
    const layerCount = Math.max(1, activeLayers.length);

    activeLayers.forEach((layerType, li) => {
      const nodesInLayer = filteredNodes.filter((n) => n.type === layerType);
      const x =
        layerCount === 1 ? W / 2 : 65 + (li / (layerCount - 1)) * (W - 130);
      nodesInLayer.forEach((n, ni) => {
        const y =
          nodesInLayer.length === 1
            ? H / 2
            : 40 + (ni / (nodesInLayer.length - 1)) * (H - 80);
        pos.set(n.id, { x, y });
      });
    });

    return { W, H, pos };
  }, [filteredNodes]);

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Network className="w-4 h-4 text-cyan-400" />
              Research Knowledge Graph &amp; Connected Intelligence
            </h3>
            <p className="text-xs text-slate-400">
              {graph.nodes.length} nodes · {graph.edges.length} evidence-backed relationships · Rebuilt from live sources ({graph.rebuiltAtIso.slice(11, 19)} UTC)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onRebuildGraph}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Rebuild Graph
            </button>
            <button
              type="button"
              onClick={onExportMd}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              .md
            </button>
            <button
              type="button"
              onClick={onExportNodesCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Nodes .csv
            </button>
            <button
              type="button"
              onClick={onExportEdgesCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Edges .csv
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeFilters({ ...filters, searchQuery: e.target.value })}
              placeholder="Search dataset, pattern, insight, relationship, report..."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600"
            />
          </div>
          <select
            aria-label="Graph Node Category Filter"
            value={nodeTypeFilter}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                nodeTypeFilter: e.target.value as 'ALL' | KnowledgeGraphNodeType,
              })
            }
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
          >
            {NODE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'ALL' ? 'All Node Categories' : t}
              </option>
            ))}
          </select>
          <select
            aria-label="Graph Relationship Filter"
            value={relationshipFilter}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                relationshipFilter: e.target.value as 'ALL' | KnowledgeGraphRelationType,
              })
            }
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
          >
            {REL_TYPES.map((r) => (
              <option key={r} value={r}>
                {r === 'ALL' ? 'All Relationships' : r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive SVG Graph + Connected Intelligence Explorer */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white">
              Interactive Graph ({filteredNodes.length} nodes · {visibleEdges.length} edges)
            </span>
            {selectedNodeId && (
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, selectedNodeId: null })}
                className="text-[11px] text-cyan-300 hover:text-cyan-200"
              >
                Clear selection
              </button>
            )}
          </div>

          {filteredNodes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              No graph nodes match your current search or category/relationship filters.
            </div>
          ) : (
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2 overflow-hidden">
              <svg viewBox={`0 0 ${layout.W} ${layout.H}`} className="w-full h-72 sm:h-80">
                {visibleEdges.map((e) => {
                  const p1 = layout.pos.get(e.sourceId);
                  const p2 = layout.pos.get(e.targetId);
                  if (!p1 || !p2) return null;
                  const isHighlighted =
                    !selectedNodeId ||
                    e.sourceId === selectedNodeId ||
                    e.targetId === selectedNodeId;
                  return (
                    <line
                      key={e.id}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={isHighlighted ? '#38bdf8' : '#334155'}
                      strokeOpacity={isHighlighted ? 0.65 : 0.2}
                      strokeWidth={isHighlighted && selectedNodeId ? 2 : 1.2}
                    />
                  );
                })}

                {filteredNodes.map((n) => {
                  const p = layout.pos.get(n.id);
                  if (!p) return null;
                  const isSelected = n.id === selectedNodeId;
                  const isDimmed = connectedNodeIds !== null && !connectedNodeIds.has(n.id);
                  return (
                    <g
                      key={n.id}
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          selectedNodeId: isSelected ? null : n.id,
                        })
                      }
                      className="cursor-pointer"
                      opacity={isDimmed ? 0.25 : 1}
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isSelected ? 12 : 9}
                        fill={NODE_COLORS[n.type]}
                        stroke={isSelected ? '#ffffff' : '#0f172a'}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                      />
                      <text
                        x={p.x}
                        y={p.y + 19}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="8.5"
                      >
                        {n.label.length > 16 ? `${n.label.slice(0, 15)}…` : n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Clickable Node Pills for Fast Selection */}
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {filteredNodes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onChangeFilters({ ...filters, selectedNodeId: n.id })}
                className={`px-2 py-1 rounded text-[10px] font-mono border transition-colors ${
                  selectedNodeId === n.id
                    ? 'bg-cyan-600/30 text-cyan-200 border-cyan-400'
                    : 'bg-slate-950/60 text-slate-300 border-slate-800 hover:bg-slate-800'
                }`}
              >
                [{n.type}] {n.label.slice(0, 26)}
              </button>
            ))}
          </div>
        </div>

        {/* Connected Intelligence Explorer & Evidence Inspector */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <h4 className="font-semibold text-white flex items-center gap-1.5">
            <Info className="w-4 h-4 text-cyan-400" />
            Connected Intelligence Explorer
          </h4>

          {!selectedNode ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-slate-400">
              Select any node in the graph or node list to inspect its evidence and navigate connected datasets, patterns, insights, and reports.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                    {selectedNode.type}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-950/50 text-cyan-300 border border-cyan-500/30 font-mono text-[10px]">
                    {selectedNode.provenance}
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{selectedNode.label}</p>
                <p className="text-[11px] text-slate-400">{selectedNode.subtitle}</p>
                <ul className="pt-1 space-y-0.5 text-[11px] text-slate-300 list-disc list-inside">
                  {selectedNode.metadata.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  Connected Nodes ({selectedConnections.length})
                </span>
                {selectedConnections.length === 0 ? (
                  <p className="text-slate-400">No connected edges for this node.</p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {selectedConnections.map(({ edge, otherNode }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() =>
                          onChangeFilters({ ...filters, selectedNodeId: otherNode.id })
                        }
                        className="w-full text-left rounded-lg border border-slate-800 bg-slate-950/60 hover:border-cyan-500/40 p-2.5 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] text-cyan-300">
                            {edge.relationship}
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        </div>
                        <p className="font-semibold text-white truncate">
                          [{otherNode.type}] {otherNode.label}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          Evidence: {edge.evidenceRef}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
