import type { ResearchDatasetPresetId } from '../research/types.ts';
import type {
  AssistantQuestionTopic,
  ConversationMemoryContext,
  QuestionClassificationResult,
  ResearchAssistantContext,
  ResearchChatMessage,
  AssistantStructuredResponse,
} from './types.ts';

export const SUGGESTED_RESEARCH_QUESTIONS: string[] = [
  'What is the historical price behavior and trend structure of this dataset?',
  'Summarize the technical indicators (SMA, EMA, RSI, MACD, Bollinger, ATR).',
  'Compare historical volatility and Bollinger Bandwidth for this dataset.',
  'Explain the maximum historical drawdown using existing indicator observations.',
  'Which historical patterns were discovered and how sufficient is the evidence?',
  'Why do the two datasets have different quality scores or compatibility warnings?',
  'What relationships are shown in the Research Knowledge Graph?',
  'What global news, policy events, or public social discussions are tracked?',
];

export function createChatMessage(
  role: 'user' | 'assistant',
  content: string,
  structured?: AssistantStructuredResponse,
  createdAtIso = new Date().toISOString()
): ResearchChatMessage {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    role,
    content,
    structured,
    createdAtIso,
  };
}

const SPELLING_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bvolatitl?ity\b/g, 'volatility'],
  [/\bdrawdwon\b/g, 'drawdown'],
  [/\bdrowdown\b/g, 'drawdown'],
  [/\bpattr?n(s)?\b/g, 'pattern$1'],
  [/\bcompair\b/g, 'compare'],
  [/\bcomparision\b/g, 'comparison'],
  [/\bqualty\b/g, 'quality'],
  [/\banomly\b/g, 'anomaly'],
  [/\banomlies\b/g, 'anomalies'],
  [/\bindcator(s)?\b/g, 'indicator$1'],
  [/\bbolinger\b/g, 'bollinger'],
  [/\bbandwith\b/g, 'bandwidth'],
  [/\bknowlege\b/g, 'knowledge'],
  [/\bgraf\b/g, 'graph'],
  [/\bsummry\b/g, 'summary'],
  [/\bhistori(cal)?\b/g, 'historical'],
  [/\bbehavor\b/g, 'behavior'],
];

export function normalizeResearchQuery(question: string): string {
  let q = question.trim().toLowerCase();
  for (const [pattern, replacement] of SPELLING_REPLACEMENTS) {
    q = q.replace(pattern, replacement);
  }
  return q;
}

export function detectExplicitDatasetSwitch(
  normalizedQuery: string
): ResearchDatasetPresetId | undefined {
  if (
    /\b(switch|change|use|select|load)\b.*\b(15m|15-min|15 min|15 minute|intraday)\b/.test(
      normalizedQuery
    )
  ) {
    return 'NIFTY_15M_90';
  }
  if (
    /\b(switch|change|use|select|load)\b.*\b(1d|daily|120 bars|120-bar|daily dataset)\b/.test(
      normalizedQuery
    )
  ) {
    return 'NIFTY_1D_120';
  }
  return undefined;
}

function detectIndicators(q: string): string[] {
  const found: string[] = [];
  if (/\bsma\b/.test(q)) found.push('SMA');
  if (/\bema\b/.test(q)) found.push('EMA');
  if (/\brsi\b/.test(q)) found.push('RSI');
  if (/\bmacd\b/.test(q)) found.push('MACD');
  if (/\b(bollinger|bandwidth|bb)\b/.test(q)) found.push('BOLLINGER');
  if (/\batr\b/.test(q)) found.push('ATR');
  return found;
}

function matchTopicsInClause(clause: string): AssistantQuestionTopic[] {
  const matched: AssistantQuestionTopic[] = [];
  if (/\b(knowledge graph|graph|nodes?|edges?|relationships?|connected|lineage)\b/.test(clause)) {
    matched.push('KNOWLEDGE_GRAPH');
  }
  if (/\b(compares?|comparison|versus|vs|differences?|differ|compatibility|two datasets|15m|15-min)\b/.test(clause)) {
    matched.push('COMPARISON');
  }
  if (/\b(quality|anomaly|anomalies|duplicates?|missing|completeness|schema|score|scores)\b/.test(clause)) {
    matched.push('DATA_QUALITY');
  }
  if (/\b(patterns?|discover|discovery|discovered|clusters?|persistence|expansion|compression)\b/.test(clause)) {
    matched.push('PATTERNS');
  }
  if (/\b(drawdowns?|recovery|trough|peak|risk)\b/.test(clause)) {
    matched.push('DRAWDOWN');
  }
  if (/\b(volatility|parkinson|dispersion|std|regime|percentile|bandwidth)\b/.test(clause)) {
    matched.push('VOLATILITY');
  }
  if (/\b(indicators?|sma|ema|rsi|macd|bollinger|atr|momentum|oscillator)\b/.test(clause)) {
    matched.push('TECHNICAL_INDICATORS');
  }
  if (/\b(reports?|summary|export|history)\b/.test(clause)) {
    matched.push('RESEARCH_REPORTS');
  }
  if (/\b(news|global events?|policy|geopolitical|macro|central bank|social media|headlines?|articles?|rumor|unverified claim|corridor)\b/.test(clause)) {
    matched.push('NEWS_EVENTS');
  }
  if (/\b(price|trend|return|range|high|low|volume|market|behavior|behaviour|observation)\b/.test(clause)) {
    matched.push('PRICE_BEHAVIOR');
  }
  return matched;
}

const FOLLOW_UP_REGEX =
  /\b(why|elaborate|explain more|tell me more|what about|how does that|which indicators|supporting patterns|that|those|previous|above|same dataset|follow[- ]?up|clarify|and its|differ)\b/;

const AMBIGUOUS_GENERIC_REGEX =
  /^(compare|check|show|explain|analyze|analyse|what is|how is|tell me about)\s+(the\s+)?(dataset|datasets|data|metric|metrics|it|this|that|performance|numbers|results)\??$/i;

export function classifyResearchQuestionWithContext(
  question: string,
  memory?: ConversationMemoryContext
): QuestionClassificationResult {
  const normalizedQuery = normalizeResearchQuery(question);
  const detectedIndicators = detectIndicators(normalizedQuery);
  const explicitDatasetSwitch = detectExplicitDatasetSwitch(normalizedQuery);

  if (!normalizedQuery) {
    return {
      primaryTopic: 'UNSUPPORTED',
      matchedTopics: ['UNSUPPORTED'],
      isFollowUp: false,
      isAmbiguous: false,
      explicitDatasetSwitch,
      detectedIndicators,
      normalizedQuery,
    };
  }

  // Strict READ_ONLY_EDUCATIONAL guardrail
  if (
    /\b(buy|sell|short|long|predict|forecast|target price|live price|broker|execute|order|invest|trade now|tomorrow)\b/.test(
      normalizedQuery
    )
  ) {
    return {
      primaryTopic: 'UNSUPPORTED',
      matchedTopics: ['UNSUPPORTED'],
      isFollowUp: false,
      isAmbiguous: false,
      explicitDatasetSwitch,
      detectedIndicators,
      normalizedQuery,
    };
  }

  // Split complex multi-part queries across clauses and aggregate matched topics
  const clauses = normalizedQuery.split(/\b(?:and|also|plus)\b|[;?]/).map((c) => c.trim()).filter(Boolean);
  const matched: AssistantQuestionTopic[] = [];
  for (const clause of clauses) {
    for (const topic of matchTopicsInClause(clause)) {
      if (!matched.includes(topic)) matched.push(topic);
    }
  }
  // Fallback full-string match in case a phrase spans a conjunction
  if (matched.length === 0) {
    for (const topic of matchTopicsInClause(normalizedQuery)) {
      if (!matched.includes(topic)) matched.push(topic);
    }
  }

  const hasFollowUpCue = FOLLOW_UP_REGEX.test(normalizedQuery);
  const canResolveFromMemory = Boolean(memory && memory.lastTopic && memory.lastTopic !== 'UNSUPPORTED');
  const isFollowUp = Boolean(canResolveFromMemory && (hasFollowUpCue || matched.length === 0));

  // Ambiguity detection: generic phrasing without specific topic/metric or prior context,
  // or asking to switch to an unspecified dataset ("switch dataset")
  const asksUnspecifiedDatasetSwitch =
    /\b(switch|change|use|load)\b.*\bdataset\b/.test(normalizedQuery) && !explicitDatasetSwitch;

  if (asksUnspecifiedDatasetSwitch) {
    return {
      primaryTopic: memory?.lastTopic || 'DATA_QUALITY',
      matchedTopics: [memory?.lastTopic || 'DATA_QUALITY'],
      isFollowUp: false,
      isAmbiguous: true,
      ambiguityReason:
        'Dataset switch request is ambiguous: specify whether you want the Daily (NIFTY_1D_120) or 15-Minute (NIFTY_15M_90) preset, or use the dataset selector above. Active dataset was not changed.',
      explicitDatasetSwitch: undefined,
      detectedIndicators,
      normalizedQuery,
    };
  }

  if (AMBIGUOUS_GENERIC_REGEX.test(normalizedQuery) && !canResolveFromMemory) {
    return {
      primaryTopic: 'PRICE_BEHAVIOR',
      matchedTopics: ['PRICE_BEHAVIOR'],
      isFollowUp: false,
      isAmbiguous: true,
      ambiguityReason:
        'Your question refers to a dataset or metric without specifying which aspect to analyze (e.g., price trend, RSI/MACD/Bollinger indicators, volatility/drawdown, data quality, patterns, or dataset comparison).',
      explicitDatasetSwitch,
      detectedIndicators,
      normalizedQuery,
    };
  }

  if (matched.length === 0 && canResolveFromMemory && memory?.lastTopic) {
    matched.push(memory.lastTopic);
  } else if (isFollowUp && memory?.lastTopic && !matched.includes(memory.lastTopic)) {
    matched.push(memory.lastTopic);
  }

  if (matched.length === 0 && explicitDatasetSwitch) {
    matched.push(memory?.lastTopic && memory.lastTopic !== 'UNSUPPORTED' ? memory.lastTopic : 'PRICE_BEHAVIOR');
  }

  if (
    isFollowUp &&
    memory &&
    memory.referencedIndicators.length > 0 &&
    /\b(them|those|indicators?|that)\b/.test(normalizedQuery) &&
    !matched.includes('TECHNICAL_INDICATORS')
  ) {
    matched.push('TECHNICAL_INDICATORS');
  }

  if (matched.length === 0) {
    return {
      primaryTopic: 'UNSUPPORTED',
      matchedTopics: ['UNSUPPORTED'],
      isFollowUp: false,
      isAmbiguous: false,
      explicitDatasetSwitch,
      detectedIndicators,
      normalizedQuery,
    };
  }

  return {
    primaryTopic: matched[0],
    matchedTopics: Array.from(new Set(matched)),
    isFollowUp,
    isAmbiguous: false,
    explicitDatasetSwitch,
    detectedIndicators:
      detectedIndicators.length > 0
        ? detectedIndicators
        : isFollowUp && memory
          ? memory.referencedIndicators
          : [],
    normalizedQuery,
  };
}

export function classifyResearchQuestion(question: string): AssistantQuestionTopic {
  return classifyResearchQuestionWithContext(question).primaryTopic;
}

export function generateFollowUpSuggestions(
  matchedTopics: AssistantQuestionTopic[],
  context: ResearchAssistantContext,
  isSupported: boolean
): string[] {
  if (!isSupported) {
    return [
      'What is the historical price behavior and trend structure of this dataset?',
      'What is the Phase 57 data quality score and anomaly status?',
    ];
  }

  const primary = matchedTopics[0];
  const suggestions: string[] = [];

  if (primary === 'PRICE_BEHAVIOR') {
    suggestions.push('Which historical patterns support this price trend observation?');
    suggestions.push('How does historical volatility compare with Bollinger Bandwidth?');
  } else if (primary === 'TECHNICAL_INDICATORS') {
    suggestions.push('Explain the maximum historical drawdown using existing indicator observations.');
    suggestions.push('What is the historical volatility regime for this dataset?');
  } else if (primary === 'VOLATILITY' || primary === 'DRAWDOWN') {
    suggestions.push('Compare historical volatility and Bollinger Bandwidth for this dataset.');
    suggestions.push('Which historical patterns were discovered around volatility or drawdowns?');
  } else if (primary === 'PATTERNS') {
    suggestions.push('What relationships connect these patterns in the Research Knowledge Graph?');
    suggestions.push('How does this dataset compare with the 15-minute illustrative dataset?');
  } else if (primary === 'COMPARISON' || primary === 'DATA_QUALITY') {
    suggestions.push('Why do the two datasets have different quality scores or compatibility warnings?');
    suggestions.push('What is the historical price behavior of the 15-minute dataset?');
  } else {
    suggestions.push('Summarize the technical indicators (SMA, EMA, RSI, MACD, Bollinger, ATR).');
    suggestions.push('What is the Phase 57 data quality score and anomaly status?');
  }

  if (context.patterns.some((p) => p.evidenceSufficiency !== 'SUFFICIENT')) {
    suggestions.push('Which patterns have insufficient or partial evidence in this dataset?');
  }

  return Array.from(new Set(suggestions)).slice(0, 3);
}
