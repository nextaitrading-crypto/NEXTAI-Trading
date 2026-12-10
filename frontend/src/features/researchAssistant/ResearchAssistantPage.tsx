import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Plus,
  Search,
  Trash2,
  Edit3,
  Check,
  X,
  Send,
  Download,
  Eraser,
  ExternalLink,
  AlertCircle,
  Loader2,
  Info,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type { ResearchDatasetPresetId } from '../../services/research/types';
import {
  askResearchAssistant,
  computeUpdatedConversationMemory,
  defaultResearchAssistantAdapter,
} from '../../services/researchAssistant/researchAssistantService';
import {
  buildConversationMarkdown,
  buildResponseMarkdown,
} from '../../services/researchAssistant/researchAssistantExportService';
import { buildResearchAssistantContext } from '../../services/researchAssistant/researchContextService';
import { api } from '../../services/api';
import { researchConversationService } from '../../services/researchAssistant/researchConversationService';
import {
  classifyResearchQuestionWithContext,
  createChatMessage,
  SUGGESTED_RESEARCH_QUESTIONS,
} from '../../services/researchAssistant/researchMessageService';
import type {
  AssistantEvidenceLink,
  ResearchConversation,
} from '../../services/researchAssistant/types';

interface ResearchAssistantPageProps {
  onNavigateEvidence: (link: AssistantEvidenceLink) => void;
}

function triggerMarkdownDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ResearchAssistantPage: React.FC<ResearchAssistantPageProps> = ({
  onNavigateEvidence,
}) => {
  const [conversations, setConversations] = useState<ResearchConversation[]>(() =>
    researchConversationService.getConversations()
  );
  const [activeId, setActiveId] = useState<string>(
    () => researchConversationService.getConversations()[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<Record<string, boolean>>({});
  const submittingRef = useRef(false);

  useEffect(() => {
    const unsub = researchConversationService.subscribe((list) => {
      setConversations(list);
      setActiveId((prev) => (list.some((c) => c.id === prev) ? prev : list[0]?.id || ''));
    });
    api.listAssistantConversations(25, 0).then((res) => {
      if (Array.isArray(res?.items) && res.items.length > 0) {
        researchConversationService.hydrateFromBackend(res.items);
      }
    }).catch(() => {});
    return unsub;
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || conversations[0],
    [conversations, activeId]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const context = useMemo(
    () => buildResearchAssistantContext(activeConversation?.datasetId || 'NIFTY_1D_120'),
    [activeConversation?.datasetId]
  );

  const handleSend = (questionText?: string) => {
    const text = (questionText ?? inputValue).trim();
    if (!text || !activeConversation || submittingRef.current) return;
    if (researchConversationService.isDuplicateRecentUserMessage(activeConversation.id, text)) {
      if (!questionText) setInputValue('');
      return;
    }

    submittingRef.current = true;
    setErrorMsg(null);
    setIsSending(true);
    try {
      const classification = classifyResearchQuestionWithContext(text, activeConversation.memory);
      const targetDatasetId = classification.explicitDatasetSwitch || activeConversation.datasetId;
      if (
        classification.explicitDatasetSwitch &&
        classification.explicitDatasetSwitch !== activeConversation.datasetId
      ) {
        researchConversationService.setConversationDataset(
          activeConversation.id,
          classification.explicitDatasetSwitch
        );
      }

      const activeCtx =
        targetDatasetId === context.datasetId
          ? context
          : buildResearchAssistantContext(targetDatasetId);

      const userMsg = createChatMessage('user', text);
      const structured = askResearchAssistant(
        text,
        activeCtx,
        defaultResearchAssistantAdapter,
        activeConversation
      );
      const assistantMsg = createChatMessage(
        'assistant',
        structured.directAnswer || structured.generatedExplanation,
        structured
      );
      const updatedMemory = computeUpdatedConversationMemory(
        activeConversation.memory,
        activeCtx,
        structured,
        text
      );
      researchConversationService.appendMessages(
        activeConversation.id,
        [userMsg, assistantMsg],
        updatedMemory
      );
      void api.createAssistantConversation({
        conversationId: activeConversation.id,
        title: activeConversation.title,
        topic: (activeConversation as any).topic || activeConversation.title,
      }).then(() =>
        Promise.all([
          api.appendAssistantMessage(activeConversation.id, {
            messageId: userMsg.id,
            role: 'user',
            content: userMsg.content,
            citations: [],
          }),
          api.appendAssistantMessage(activeConversation.id, {
            messageId: assistantMsg.id,
            role: 'assistant',
            content: assistantMsg.content,
            citations: [],
          }),
        ])
      ).catch(() => {});
      if (!questionText) setInputValue('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate research response.');
    } finally {
      setIsSending(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-cyan-400" />
              AI Research Assistant
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono">
              READ_ONLY_EDUCATIONAL
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
              DETERMINISTIC_LOCAL_ENGINE
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Evidence-based conversational interface backed by Phase 57 Data Quality, Phase 58 Research, and Phase 59 Intelligence services.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 shrink-0">
          <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>No external LLM · No trading advice</span>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Conversation History Sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-3 flex flex-col">
          <button
            type="button"
            onClick={() => {
              const created = researchConversationService.createConversation();
              setActiveId(created.id);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-2 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            New Conversation
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600"
            />
          </div>

          <div className="space-y-1.5 max-h-64 lg:max-h-[460px] overflow-y-auto pr-0.5">
            {filteredConversations.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-4">No matching conversations.</p>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversation?.id;
                const isRenaming = renamingId === conv.id;
                return (
                  <div
                    key={conv.id}
                    className={`rounded-lg border p-2.5 text-xs transition-colors ${
                      isActive
                        ? 'bg-cyan-950/30 border-cyan-500/50'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {isRenaming ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          className="flex-1 min-w-0 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs text-white"
                        />
                        <button
                          type="button"
                          aria-label="Confirm Rename"
                          onClick={() => {
                            researchConversationService.renameConversation(conv.id, renameText);
                            setRenamingId(null);
                          }}
                          className="p-1 text-emerald-400 hover:bg-slate-800 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel Rename"
                          onClick={() => setRenamingId(null)}
                          className="p-1 text-slate-400 hover:bg-slate-800 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveId(conv.id)}
                          className="text-left min-w-0 flex-1"
                        >
                          <p className="font-semibold text-white truncate">{conv.title}</p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {conv.messages.length} msgs · {conv.updatedAtIso.slice(0, 10)}
                          </p>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Rename ${conv.title}`}
                            onClick={() => {
                              setRenamingId(conv.id);
                              setRenameText(conv.title);
                            }}
                            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${conv.title}`}
                            onClick={() => researchConversationService.deleteConversation(conv.id)}
                            className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Chat Conversation Panel */}
        <section className="lg:col-span-8 xl:col-span-9 bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex flex-col space-y-3 min-h-[540px]">
          {/* Chat Toolbar */}
          {activeConversation && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white truncate">
                  {activeConversation.title}
                </h3>
                <p className="text-[11px] text-slate-400 font-mono truncate">
                  Context: {context.datasetRef} ({context.provenance})
                  {activeConversation.memory?.lastTopic
                    ? ` · Topic: ${activeConversation.memory.lastTopic}`
                    : ''}
                  {activeConversation.memory?.referencedIndicators.length
                    ? ` · Indicators: ${activeConversation.memory.referencedIndicators.join(', ')}`
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Assistant Context Dataset"
                  value={activeConversation.datasetId}
                  onChange={(e) =>
                    researchConversationService.setConversationDataset(
                      activeConversation.id,
                      e.target.value as ResearchDatasetPresetId
                    )
                  }
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
                >
                  {RESEARCH_DATASET_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    researchConversationService.clearConversationMessages(activeConversation.id)
                  }
                  disabled={activeConversation.messages.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerMarkdownDownload(
                      buildConversationMarkdown(activeConversation),
                      `nextrade_assistant_${activeConversation.id}.md`
                    )
                  }
                  disabled={activeConversation.messages.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export (.md)
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Messages or Suggested Questions Empty State */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 max-h-[460px]">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="py-6 space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-white">
                    Ask an Educational Research Question
                  </p>
                  <p className="text-xs text-slate-400">
                    Select a suggested prompt below or ask about price behavior, indicators, volatility, drawdowns, patterns, comparisons, data quality, reports, or the knowledge graph.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SUGGESTED_RESEARCH_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="text-left rounded-lg border border-slate-800 bg-slate-950/70 hover:border-cyan-500/50 hover:bg-cyan-950/20 p-3 text-xs text-slate-200 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-xl bg-cyan-600/20 border border-cyan-500/40 px-3.5 py-2.5 text-xs text-white space-y-1">
                      <p>{msg.content}</p>
                      <p className="text-[10px] text-cyan-300/70 font-mono text-right">
                        {msg.createdAtIso.slice(11, 19)} UTC
                      </p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full rounded-xl bg-slate-950/80 border border-slate-800 p-4 text-xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(msg.structured?.topicsMatched || [msg.structured?.topic || 'RESPONSE']).map(
                            (t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]"
                              >
                                {t}
                              </span>
                            )
                          )}
                          {msg.structured?.isFollowUp && (
                            <span className="px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/30 font-mono text-[10px]">
                              FOLLOW_UP_CONTEXT
                            </span>
                          )}
                          {msg.structured?.answerStructureType && (
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 font-mono text-[10px]">
                              {msg.structured.answerStructureType}
                            </span>
                          )}
                          {msg.structured?.evidenceSufficiencySummary && (
                            <span
                              title={msg.structured.evidenceSufficiencySummary.rationale}
                              className="px-2 py-0.5 rounded bg-slate-900 text-cyan-200 border border-cyan-500/20 font-mono text-[10px]"
                            >
                              SUFFICIENCY: {msg.structured.evidenceSufficiencySummary.overallLevel}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded border font-mono text-[10px] ${
                              msg.structured?.isSupported
                                ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-950/50 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {msg.structured?.isSupported ? 'EVIDENCE_SUPPORTED' : 'LIMITATION_DISCLOSED'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            triggerMarkdownDownload(
                              buildResponseMarkdown(msg),
                              `nextrade_assistant_response_${msg.id}.md`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px]"
                        >
                          <Download className="w-3 h-3" />
                          Export (.md)
                        </button>
                      </div>

                      {msg.structured ? (
                        <>
                          {msg.structured.resolvedContextSummary && (
                            <div className="text-[11px] font-mono text-indigo-300 bg-indigo-950/20 border border-indigo-500/20 rounded-md px-2.5 py-1.5">
                              {msg.structured.resolvedContextSummary}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                            <span className="uppercase font-semibold text-slate-500">Jump to:</span>
                            <a href={`#ans-${msg.id}`} className="hover:text-cyan-300 underline">
                              Direct Answer
                            </a>
                            <a href={`#obs-${msg.id}`} className="hover:text-cyan-300 underline">
                              Observations & Calculations
                            </a>
                            {(msg.structured.methodologyNotes?.length ?? 0) > 0 && (
                              <a href={`#meth-${msg.id}`} className="hover:text-cyan-300 underline">
                                Methodology
                              </a>
                            )}
                            {(msg.structured.rankedEvidence?.length ?? 0) > 0 && (
                              <a href={`#ev-${msg.id}`} className="hover:text-cyan-300 underline">
                                Evidence ({msg.structured.rankedEvidence.length})
                              </a>
                            )}
                          </div>

                          <div
                            id={`ans-${msg.id}`}
                            className="bg-slate-900/90 border border-cyan-500/25 rounded-lg p-2.5 space-y-1"
                          >
                            <span className="text-[10px] font-semibold uppercase text-cyan-300">
                              Direct Answer
                            </span>
                            <p className="text-slate-100 leading-relaxed">
                              {msg.structured.directAnswer || msg.structured.generatedExplanation}
                            </p>
                            {msg.structured.evidenceSufficiencySummary && (
                              <p className="text-[10px] text-slate-400 pt-1">
                                {msg.structured.evidenceSufficiencySummary.rationale}
                              </p>
                            )}
                          </div>

                          <div id={`obs-${msg.id}`} className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                              <span className="text-[10px] font-semibold uppercase text-emerald-400">
                                Measured Historical Observations
                              </span>
                              <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                                {msg.structured.measuredObservations.map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                              <span className="text-[10px] font-semibold uppercase text-cyan-400">
                                Calculation-Based Findings
                              </span>
                              <ul className="list-disc list-inside space-y-0.5 text-slate-200">
                                {msg.structured.calculationFindings.map((c, i) => (
                                  <li key={i}>{c}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-lg p-2.5 space-y-1">
                            <span className="text-[10px] font-semibold uppercase text-indigo-300">
                              Generated Educational Explanation (Not Verified Fact)
                            </span>
                            <p className="text-slate-200">{msg.structured.generatedExplanation}</p>
                          </div>

                          {(msg.structured.methodologyNotes?.length ?? 0) > 0 && (
                            <div
                              id={`meth-${msg.id}`}
                              className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 space-y-1"
                            >
                              <span className="text-[10px] font-semibold uppercase text-slate-300">
                                Calculation Methodology & Causation Guardrails
                              </span>
                              <ul className="list-disc list-inside space-y-0.5 text-slate-300">
                                {(msg.structured.methodologyNotes || []).map((note, i) => (
                                  <li key={i}>{note}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {(msg.structured.conflictingEvidence?.length ?? 0) > 0 && (
                            <div className="bg-amber-950/20 border border-amber-500/35 rounded-lg p-2.5 space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase text-amber-300">
                                Conflicting Observations Across Sources ({msg.structured.conflictingEvidence.length})
                              </span>
                              <div className="space-y-1.5">
                                {(msg.structured.conflictingEvidence || []).map((cf) => (
                                  <div
                                    key={cf.id}
                                    className="rounded border border-amber-500/20 bg-slate-950/60 p-2 space-y-0.5"
                                  >
                                    <p className="font-semibold text-amber-200">{cf.title}</p>
                                    <p className="text-slate-300">A: {cf.observationA}</p>
                                    <p className="text-slate-300">B: {cf.observationB}</p>
                                    <p className="text-[11px] text-amber-200/80">{cf.explanation}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {(msg.structured.missingOrInsufficientEvidence?.length ?? 0) > 0 && (
                            <div className="bg-amber-950/25 border border-amber-500/30 rounded-lg p-2.5 space-y-1">
                              <span className="text-[10px] font-semibold uppercase text-amber-300">
                                Missing or Insufficient Evidence
                              </span>
                              <ul className="list-disc list-inside space-y-0.5 text-amber-200/90">
                                {(msg.structured.missingOrInsufficientEvidence || []).map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {(msg.structured.rankedEvidence?.length ?? 0) > 0 && (
                            <div
                              id={`ev-${msg.id}`}
                              className="border border-slate-800 rounded-lg bg-slate-900/50"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedEvidenceIds((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className="w-full flex items-center justify-between px-3 py-2 text-[11px] text-slate-300 hover:text-white"
                              >
                                <span className="inline-flex items-center gap-1.5 font-semibold">
                                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                                  Inspect Evidence Used ({msg.structured.rankedEvidence?.length ?? 0})
                                </span>
                                {expandedEvidenceIds[msg.id] ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                              {expandedEvidenceIds[msg.id] && (
                                <div className="px-3 pb-3 space-y-2 border-t border-slate-800 pt-2">
                                  {(msg.structured.rankedEvidence || []).map((ev) => (
                                    <div
                                      key={ev.id}
                                      className="rounded border border-slate-800 bg-slate-950/70 p-2 space-y-0.5"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span
                                            className={`px-1.5 py-0.5 rounded font-mono text-[9px] border ${
                                              ev.evidenceTier === 'PRIMARY'
                                                ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40'
                                                : 'bg-slate-900 text-slate-300 border-slate-700'
                                            }`}
                                          >
                                            {ev.evidenceTier || 'SUPPORTING'}
                                          </span>
                                          <span className="font-semibold text-slate-200">
                                            {ev.title}
                                          </span>
                                        </div>
                                        <span className="text-[10px] font-mono text-cyan-300">
                                          Score {ev.relevanceScore}/100 · {ev.evidenceSufficiency}
                                        </span>
                                      </div>
                                      <p className="text-slate-300">{ev.summary}</p>
                                      {ev.selectionReason && (
                                        <p className="text-[10px] text-cyan-200/80">
                                          Why selected: {ev.selectionReason}
                                        </p>
                                      )}
                                      <p className="text-[10px] font-mono text-slate-500">
                                        {ev.sourceType} · {ev.timeRangeOrSampleSize || 'Sample'} · {ev.calculationRef}
                                      </p>
                                      {ev.limitations && (
                                        <p className="text-[10px] text-slate-500">
                                          Limitation: {ev.limitations}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {(msg.structured.followUpSuggestions?.length ?? 0) > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase text-slate-400">
                                Suggested Educational Follow-Up Questions
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {(msg.structured.followUpSuggestions || []).map((sug) => (
                                  <button
                                    key={sug}
                                    type="button"
                                    onClick={() => handleSend(sug)}
                                    className="text-left px-2.5 py-1 rounded-md bg-slate-900 hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/40 text-[11px] text-slate-200 transition-colors"
                                  >
                                    {sug}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="font-mono">
                              Datasets: {msg.structured.datasetReferences.join(' · ')} | Calc:{' '}
                              {msg.structured.calculationReferences.join(', ')}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.structured.evidenceLinks.map((lnk) => (
                                <button
                                  key={lnk.label}
                                  type="button"
                                  onClick={() => onNavigateEvidence(lnk)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/30 text-[11px]"
                                >
                                  {lnk.label}
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              ))}
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-500">
                            <strong>Limitations:</strong>{' '}
                            {msg.structured.limitationsAndUncertainty.join(' ')}
                          </p>
                        </>
                      ) : (
                        <p className="text-slate-200">{msg.content}</p>
                      )}
                    </div>
                  </div>
                )
              )
            )}
          </div>

          {/* Message Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 pt-2 border-t border-slate-800"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask an educational question about price behavior, indicators, volatility, patterns, or quality..."
              className="flex-1 min-w-0 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={isSending || !inputValue.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white px-4 py-2 text-xs font-semibold shrink-0"
            >
              {isSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
