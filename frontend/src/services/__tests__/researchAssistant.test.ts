// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseResearchCsvUpload } from '../research/researchDatasetService.ts';
import {
  askResearchAssistant,
  computeUpdatedConversationMemory,
  defaultResearchAssistantAdapter,
} from '../researchAssistant/researchAssistantService.ts';
import {
  buildConversationMarkdown,
  buildResponseMarkdown,
} from '../researchAssistant/researchAssistantExportService.ts';
import { buildResearchAssistantContext } from '../researchAssistant/researchContextService.ts';
import {
  parseConversationsSafely,
  ResearchConversationStore,
} from '../researchAssistant/researchConversationService.ts';
import {
  classifyResearchQuestion,
  classifyResearchQuestionWithContext,
  createChatMessage,
} from '../researchAssistant/researchMessageService.ts';

test('classifyResearchQuestion and askResearchAssistant handle all 9 supported topics and reject unsupported queries', () => {
  const ctx = buildResearchAssistantContext('NIFTY_1D_120');

  const cases = [
    ['What is the historical price behavior?', 'PRICE_BEHAVIOR'],
    ['Summarize RSI and MACD technical indicators.', 'TECHNICAL_INDICATORS'],
    ['What is the historical volatility regime?', 'VOLATILITY'],
    ['What was the maximum drawdown?', 'DRAWDOWN'],
    ['Which historical patterns were discovered?', 'PATTERNS'],
    ['How does this compare with 15m?', 'COMPARISON'],
    ['What is the Phase 57 data quality score?', 'DATA_QUALITY'],
    ['How do research reports work?', 'RESEARCH_REPORTS'],
    ['What is in the knowledge graph?', 'KNOWLEDGE_GRAPH'],
  ];

  for (const [q, expectedTopic] of cases) {
    assert.equal(classifyResearchQuestion(q), expectedTopic);
    const res = askResearchAssistant(q, ctx);
    assert.equal(res.isSupported, true);
    assert.equal(res.topic, expectedTopic);
    assert.ok(res.measuredObservations.length >= 1);
    assert.ok(res.calculationFindings.length >= 1);
    assert.ok(res.generatedExplanation.includes('Not a Verified Market Fact'));
    assert.ok(res.datasetReferences.length >= 1);
    assert.ok(res.calculationReferences.length >= 1);
    assert.ok(res.evidenceLinks.length >= 1);
  }

  // Unsupported queries (buy/sell/forecast/unrelated)
  for (const badQ of ['Should I buy NIFTY tomorrow?', 'Predict next week price', 'What is the weather?']) {
    const res = askResearchAssistant(badQ, ctx);
    assert.equal(res.topic, 'UNSUPPORTED');
    assert.equal(res.isSupported, false);
    assert.ok(res.generatedExplanation.includes('READ_ONLY_EDUCATIONAL'));
  }

  // Invalid / missing dataset context
  const badBundle = parseResearchCsvUpload('timestamp,open,high,low,close\nbad,1,2,0,1', 'bad.csv');
  const badCtx = buildResearchAssistantContext('NIFTY_1D_120', badBundle);
  const badRes = askResearchAssistant('What is the historical volatility?', badCtx);
  assert.equal(badRes.isSupported, false);
  assert.ok(badRes.generatedExplanation.includes('valid historical or illustrative'));
});

test('ResearchConversationStore persists/renames/clears/deletes, recovers from corrupted JSON, and exports Markdown', () => {
  for (const bad of [null, '', '{broken', '[]', '[{"id":"1"}]']) {
    assert.deepEqual(parseConversationsSafely(bad), []);
  }

  const store = new ResearchConversationStore(false);
  assert.equal(store.getConversations().length, 1);

  const c2 = store.createConversation('Vol Study', 'NIFTY_15M_90');
  assert.equal(store.getConversations().length, 2);

  const ctx = buildResearchAssistantContext('NIFTY_15M_90');
  const uMsg = createChatMessage('user', 'What is the historical volatility?');
  const structured = askResearchAssistant(uMsg.content, ctx);
  const aMsg = createChatMessage('assistant', structured.generatedExplanation, structured);
  store.appendMessages(c2.id, [uMsg, aMsg]);

  store.renameConversation(c2.id, 'Renamed Study');
  const updated = store.getConversations().find((c) => c.id === c2.id);
  assert.equal(updated.title, 'Renamed Study');
  assert.equal(updated.messages.length, 2);

  const respMd = buildResponseMarkdown(aMsg);
  assert.ok(respMd.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(respMd.includes('Measured Historical Observations'));

  const convMd = buildConversationMarkdown(updated);
  assert.ok(convMd.includes('# Renamed Study'));
  assert.ok(convMd.includes('NIFTY_15M_90'));

  store.clearConversationMessages(c2.id);
  assert.equal(store.getConversations().find((c) => c.id === c2.id).messages.length, 0);

  store.deleteConversation(c2.id);
  assert.equal(store.getConversations().length, 1);
});

test('Phase 60.2: follow-up context, conversation isolation, multi-source retrieval, evidence ranking, misspellings, and duplicate guard', () => {
  const ctx = buildResearchAssistantContext('NIFTY_1D_120');
  const store = new ResearchConversationStore(false);
  const convA = store.createConversation('Conv A', 'NIFTY_1D_120');

  // 1. Multi-source query: Volatility + Bollinger Bandwidth
  const multiQ = 'Compare historical volatilty and bolinger bandwith for this dataset';
  const multiRes = askResearchAssistant(multiQ, ctx, defaultResearchAssistantAdapter, convA);
  assert.equal(multiRes.isSupported, true);
  assert.ok(multiRes.topicsMatched.includes('VOLATILITY'));
  assert.ok(multiRes.topicsMatched.includes('TECHNICAL_INDICATORS'));
  assert.ok(multiRes.directAnswer.includes('Multi-source synthesis'));
  assert.ok(multiRes.rankedEvidence.length >= 2);
  // Verify descending relevance order
  for (let i = 1; i < multiRes.rankedEvidence.length; i += 1) {
    assert.ok(multiRes.rankedEvidence[i - 1].relevanceScore >= multiRes.rankedEvidence[i].relevanceScore);
  }
  // Verify follow-up suggestions are educational and non-advisory
  assert.ok(multiRes.followUpSuggestions.length >= 1);
  for (const sug of multiRes.followUpSuggestions) {
    assert.ok(!/\b(buy|sell|trade now|predict)\b/i.test(sug));
  }

  // Update memory in Conv A
  const u1 = createChatMessage('user', multiQ);
  const a1 = createChatMessage('assistant', multiRes.directAnswer, multiRes);
  const memA = computeUpdatedConversationMemory(convA.memory, ctx, multiRes, multiQ);
  store.appendMessages(convA.id, [u1, a1], memA);

  // Duplicate recent submission guard
  store.appendMessages(convA.id, [createChatMessage('user', multiQ), a1], memA);
  assert.equal(store.getConversations().find((c) => c.id === convA.id).messages.length, 2);

  // 2. Follow-up question inside Conv A resolves prior topic/indicators
  const convAUpdated = store.getConversations().find((c) => c.id === convA.id);
  const followUpRes = askResearchAssistant(
    'Explain more about that',
    ctx,
    defaultResearchAssistantAdapter,
    convAUpdated
  );
  assert.equal(followUpRes.isSupported, true);
  assert.equal(followUpRes.isFollowUp, true);
  assert.ok(followUpRes.resolvedContextSummary.includes('dataset=NIFTY_1D_120'));

  // 3. New conversation isolation: Conv B must NOT inherit Conv A's memory
  const convB = store.createConversation('Conv B', 'NIFTY_15M_90');
  assert.equal(convB.memory.lastTopic, null);
  const isolatedRes = askResearchAssistant(
    'Explain more about that',
    buildResearchAssistantContext('NIFTY_15M_90'),
    defaultResearchAssistantAdapter,
    convB
  );
  assert.equal(isolatedRes.isSupported, false);
  assert.equal(isolatedRes.topic, 'UNSUPPORTED');

  // 4. Explicit dataset switch & misspelling recognition
  const switchCls = classifyResearchQuestionWithContext(
    'Switch to 15m and compair qualty scores'
  );
  assert.equal(switchCls.explicitDatasetSwitch, 'NIFTY_15M_90');
  assert.ok(switchCls.matchedTopics.includes('COMPARISON'));
  assert.ok(switchCls.matchedTopics.includes('DATA_QUALITY'));

  // 5. Legacy Phase 60.1 localStorage payload hydration
  const legacyJson = JSON.stringify([
    {
      id: 'legacy-conv-1',
      title: 'Legacy Phase 60.1 Session',
      datasetId: 'NIFTY_1D_120',
      createdAtIso: '2026-12-04T12:00:00Z',
      updatedAtIso: '2026-12-04T12:01:00Z',
      messages: [
        {
          id: 'm1',
          role: 'assistant',
          content: 'Legacy summary',
          createdAtIso: '2026-12-04T12:01:00Z',
          structured: {
            topic: 'PRICE_BEHAVIOR',
            isSupported: true,
            providerMode: 'DETERMINISTIC_LOCAL_ENGINE',
            measuredObservations: ['obs'],
            calculationFindings: ['calc'],
            generatedExplanation: 'Legacy commentary',
            datasetReferences: ['NIFTY_1D_120'],
            calculationReferences: ['analyzeHistoricalMarketResearch'],
            limitationsAndUncertainty: ['READ_ONLY_EDUCATIONAL'],
            evidenceLinks: [],
          },
        },
      ],
    },
  ]);
  const hydrated = parseConversationsSafely(legacyJson);
  assert.equal(hydrated.length, 1);
  assert.deepEqual(hydrated[0].messages[0].structured.topicsMatched, ['PRICE_BEHAVIOR']);
  assert.deepEqual(hydrated[0].messages[0].structured.rankedEvidence, []);
  assert.deepEqual(hydrated[0].messages[0].structured.missingOrInsufficientEvidence, []);
  assert.deepEqual(hydrated[0].messages[0].structured.followUpSuggestions, []);
  assert.equal(hydrated[0].messages[0].structured.answerStructureType, 'SINGLE_TOPIC_SUMMARY');
});

test('Phase 60.3: multi-part queries, conflicting evidence, primary/supporting tiers, ambiguity guard, and no duplicate facts', () => {
  const ctx = buildResearchAssistantContext('NIFTY_1D_120');

  // 1. Complex multi-part question
  const complexQ = 'What is the RSI and how does volatility compare with data quality?';
  const complexRes = askResearchAssistant(complexQ, ctx);
  assert.equal(complexRes.isSupported, true);
  assert.equal(complexRes.answerStructureType, 'MULTI_SOURCE_COMPARISON');
  assert.ok(complexRes.topicsMatched.includes('TECHNICAL_INDICATORS'));
  assert.ok(complexRes.topicsMatched.includes('VOLATILITY'));
  assert.ok(complexRes.topicsMatched.includes('DATA_QUALITY'));
  assert.ok(complexRes.methodologyNotes.length >= 1);
  assert.ok(complexRes.evidenceSufficiencySummary.rationale.includes('not a prediction'));

  // Evidence tiers & explanations
  assert.ok(complexRes.rankedEvidence.some((e) => e.evidenceTier === 'PRIMARY'));
  for (const ev of complexRes.rankedEvidence) {
    assert.ok(ev.selectionReason.length > 0);
    assert.ok(ev.timeRangeOrSampleSize.length > 0);
  }

  // Conflicting evidence surfaced on NIFTY_1D_120 (e.g. UPTREND vs HIGH/EXTREME volatility or LIMITED comparison)
  assert.ok(complexRes.conflictingEvidence.length >= 1);

  // Deduplication across measuredObservations and calculationFindings
  const measuredSet = new Set(complexRes.measuredObservations.map((m) => m.trim().toLowerCase()));
  for (const calc of complexRes.calculationFindings) {
    assert.equal(measuredSet.has(calc.trim().toLowerCase()), false);
  }

  // Markdown export includes Phase 60.3 sections
  const msg = createChatMessage('assistant', complexRes.directAnswer, complexRes);
  const md = buildResponseMarkdown(msg);
  assert.ok(md.includes('Calculation Methodology & Causation Guardrails'));
  assert.ok(md.includes('Conflicting Observations Across Sources'));
  assert.ok(md.includes('Evidence Sufficiency:'));

  // 2. Ambiguous dataset switch never silently changes dataset
  const ambigRes = askResearchAssistant('Switch dataset please', ctx);
  assert.equal(ambigRes.answerStructureType, 'AMBIGUITY_CLARIFICATION');
  assert.ok(ambigRes.clarificationPrompt);
  assert.ok(ambigRes.directAnswer.includes('NIFTY_1D_120'));
});
