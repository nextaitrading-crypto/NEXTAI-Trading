// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PaperSimulationStore,
  parsePaperSimulationSafely,
} from '../paperSimulationService.ts';
import { buildNewsIntelligenceSnapshot } from '../newsIntelligence/newsIntelligenceService.ts';
import { parseNewsHistorySafely } from '../newsIntelligence/newsHistoryService.ts';
import { parseConversationsSafely } from '../researchAssistant/researchConversationService.ts';
import { buildResearchAssistantContext } from '../researchAssistant/researchContextService.ts';
import { askResearchAssistant } from '../researchAssistant/researchAssistantService.ts';

test('Phase 60.5 Paper Simulation: order fill, limit cancel, risk veto, reset, and corrupted storage recovery', () => {
  for (const bad of [null, '', '{broken', '[]', '{"initialCapital":"bad"}']) {
    const recovered = parsePaperSimulationSafely(bad);
    assert.equal(recovered.initialCapital, 25000);
    assert.equal(recovered.provenance, 'SIMULATED_EDUCATIONAL_ACTIVITY');
  }

  const store = new PaperSimulationStore(false);
  assert.equal(store.getState().availableCash, 25000);

  // Risk veto: quantity > 750
  const vetoOrder = store.submitOrder({
    symbol: 'NIFTY',
    side: 'BUY',
    orderType: 'MARKET',
    quantity: 1000,
    marketPrice: 24150,
  });
  assert.equal(vetoOrder.status, 'REJECTED');
  assert.ok(vetoOrder.rejectionReason.includes('MAX_ORDER_QUANTITY'));

  // Valid LIMIT order + cancellation
  const limitOrder = store.submitOrder({
    symbol: 'NIFTY',
    side: 'BUY',
    orderType: 'LIMIT',
    quantity: 75,
    limitPrice: 24000,
    marketPrice: 24150,
  });
  assert.equal(limitOrder.status, 'PENDING');
  assert.equal(store.cancelOrder(limitOrder.id), true);
  assert.equal(store.getState().orders.find((o) => o.id === limitOrder.id).status, 'CANCELLED');

  // Valid MARKET BUY + SELL close
  const buyFill = store.submitOrder({
    symbol: 'NIFTY',
    side: 'BUY',
    orderType: 'MARKET',
    quantity: 75,
    marketPrice: 24150,
  });
  assert.equal(buyFill.status, 'FILLED');
  assert.equal(store.getState().positions.length, 1);
  assert.ok(store.getState().usedMargin > 0);
  assert.ok(store.getState().availableCash < 25000);

  const sellClose = store.submitOrder({
    symbol: 'NIFTY',
    side: 'SELL',
    orderType: 'MARKET',
    quantity: 75,
    marketPrice: 24200,
  });
  assert.equal(sellClose.status, 'FILLED');
  assert.equal(store.getState().positions.length, 0);
  assert.equal(store.getState().usedMargin, 0);

  // Ledger event listener & resetHistory verification
  const events = [];
  const unsub = store.onLedgerEvent((tx) => events.push(tx.type));

  // Reset restores baseline and records resetHistory
  store.resetSimulation();
  assert.equal(store.getState().availableCash, 25000);
  assert.equal(store.getState().positions.length, 0);
  assert.equal(store.getState().transactions[0].type, 'SIMULATION_RESET');
  assert.equal(store.getState().resetHistory.length, 1);
  assert.deepEqual(events, ['SIMULATION_RESET']);
  unsub();

  // Remote backend snapshot sync mode
  store.applyRemoteSnapshot({ availableCash: 24500, usedMargin: 500, positions: [], orders: [], transactions: [] }, 'BACKEND_POSTGRESQL');
  assert.equal(store.getState().syncMode, 'BACKEND_POSTGRESQL');
  assert.equal(store.getState().availableCash, 24500);
});

test('Phase 60.5 Platform Integration: News, Research Assistant, and Corrupted Store Recovery', () => {
  const news = buildNewsIntelligenceSnapshot();
  assert.equal(news.sourceStatus.origin, 'ILLUSTRATIVE_SAMPLE_DATA');
  assert.ok(news.events.length >= 4);

  const ctx = buildResearchAssistantContext('NIFTY_1D_120');
  const res = askResearchAssistant('What global news and central bank policy events are tracked?', ctx);
  assert.equal(res.isSupported, true);
  assert.ok(res.topicsMatched.includes('NEWS_EVENTS'));
  assert.ok(res.evidenceLinks.some((l) => l.targetPage === 'news_intelligence'));

  assert.deepEqual(parseNewsHistorySafely('{corrupt'), []);
  assert.deepEqual(parseConversationsSafely('{corrupt'), []);
});
