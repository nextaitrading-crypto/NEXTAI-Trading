import type { ResearchChatMessage, ResearchConversation } from './types.ts';

function sanitizeMarkdownText(text: string): string {
  return String(text || '').replace(/\r\n/g, '\n');
}

export function buildResponseMarkdown(message: ResearchChatMessage): string {
  const s = message.structured;
  if (!s) {
    return [`### ${message.role.toUpperCase()} (${message.createdAtIso})`, '', sanitizeMarkdownText(message.content)].join('\n');
  }

  return [
    `### ASSISTANT RESPONSE — ${s.topic} (${message.createdAtIso})`,
    `- **Mode:** READ_ONLY_EDUCATIONAL (${s.providerMode})`,
    `- **Structure:** ${s.answerStructureType || 'SINGLE_TOPIC_SUMMARY'}`,
    `- **Evidence Sufficiency:** ${s.evidenceSufficiencySummary?.overallLevel || (s.isSupported ? 'SUFFICIENT' : 'INSUFFICIENT')} — ${s.evidenceSufficiencySummary?.rationale || 'Historical evidence check only.'}`,
    `- **Matched Topics:** ${(s.topicsMatched || [s.topic]).join(', ')}`,
    `- **Dataset References:** ${(s.datasetReferences || []).join('; ')}`,
    `- **Calculation References:** ${(s.calculationReferences || []).join('; ')}`,
    ...(s.resolvedContextSummary ? [`- **Context Continuity:** ${s.resolvedContextSummary}`] : []),
    '',
    '#### Direct Answer',
    sanitizeMarkdownText(s.directAnswer || s.generatedExplanation),
    '',
    '#### Measured Historical Observations',
    ...(s.measuredObservations || []).map((m) => `- ${sanitizeMarkdownText(m)}`),
    '',
    '#### Calculation-Based Findings',
    ...(s.calculationFindings || []).map((c) => `- ${sanitizeMarkdownText(c)}`),
    '',
    ...((s.methodologyNotes || []).length > 0
      ? [
          '#### Calculation Methodology & Causation Guardrails',
          ...(s.methodologyNotes || []).map((n) => `- ${sanitizeMarkdownText(n)}`),
          '',
        ]
      : []),
    '#### Generated Educational Explanation',
    sanitizeMarkdownText(s.generatedExplanation),
    '',
    ...((s.conflictingEvidence || []).length > 0
      ? [
          '#### Conflicting Observations Across Sources',
          ...(s.conflictingEvidence || []).map(
            (cf) =>
              `- **${cf.title}**: ${sanitizeMarkdownText(cf.observationA)} vs ${sanitizeMarkdownText(cf.observationB)} — _${sanitizeMarkdownText(cf.explanation)}_`
          ),
          '',
        ]
      : []),
    ...((s.missingOrInsufficientEvidence || []).length > 0
      ? [
          '#### Missing or Insufficient Evidence',
          ...(s.missingOrInsufficientEvidence || []).map((m) => `- ${sanitizeMarkdownText(m)}`),
          '',
        ]
      : []),
    ...((s.rankedEvidence || []).length > 0
      ? [
          '#### Ranked Evidence Sources',
          ...(s.rankedEvidence || []).map(
            (ev) =>
              `- [${ev.evidenceTier || 'SUPPORTING'} | ${ev.relevanceScore}/100] **${ev.title}** (${ev.sourceType}, ${ev.timeRangeOrSampleSize || 'N/A'}) — ${sanitizeMarkdownText(ev.summary)} _(${ev.selectionReason || ev.relevanceReason})_`
          ),
          '',
        ]
      : []),
    ...((s.followUpSuggestions || []).length > 0
      ? [
          '#### Suggested Educational Follow-Up Questions',
          ...(s.followUpSuggestions || []).map((f) => `- ${sanitizeMarkdownText(f)}`),
          '',
        ]
      : []),
    '#### Limitations & Uncertainty',
    ...(s.limitationsAndUncertainty || []).map((l) => `- ${sanitizeMarkdownText(l)}`),
  ].join('\n');
}

export function buildConversationMarkdown(conversation: ResearchConversation): string {
  return [
    `# ${sanitizeMarkdownText(conversation.title)}`,
    '',
    `- **Mode:** READ_ONLY_EDUCATIONAL`,
    `- **Conversation ID:** ${conversation.id}`,
    `- **Active Dataset Preset:** ${conversation.datasetId}`,
    ...(conversation.memory?.lastTopic
      ? [`- **Last Active Topic:** ${conversation.memory.lastTopic}`]
      : []),
    `- **Created At:** ${conversation.createdAtIso}`,
    `- **Updated At:** ${conversation.updatedAtIso}`,
    `- **Total Messages:** ${conversation.messages.length}`,
    '',
    ...conversation.messages.flatMap((m) => [
      m.role === 'user'
        ? `## User (${m.createdAtIso})\n${sanitizeMarkdownText(m.content)}`
        : buildResponseMarkdown(m),
      '',
      '---',
      '',
    ]),
  ].join('\n');
}
