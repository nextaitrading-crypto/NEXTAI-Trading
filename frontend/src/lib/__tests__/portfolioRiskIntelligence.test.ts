// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPortfolioRiskReportMarkdown,
  computePortfolioIntelligence,
  computeRiskIntelligence,
  PRESET_SCENARIOS,
  runScenarioAnalysis,
} from '../portfolioRiskIntelligence.ts';

test('computePortfolioIntelligence calculates cash, margin, exposure, and attribution deterministically', () => {
  const summary = computePortfolioIntelligence({
    initialCapital: 1000000,
    currentValue: 1025000,
    availableCash: 825000,
    usedMargin: 200000,
    realizedPnl: 15000,
    unrealizedPnl: 10000,
    positions: [],
  });

  assert.equal(summary.totalValue, 1025000);
  assert.equal(summary.netPnl, 25000);
  assert.equal(summary.netReturnPct, 2.5);
  assert.equal(summary.exposures.length, 2);
  assert.equal(summary.attribution.length, 2);
});

test('runScenarioAnalysis compares baseline vs stressed scenario and flags daily limit breaches', () => {
  const mild = runScenarioAnalysis(1000000, 20, PRESET_SCENARIOS[0], 25000);
  const severe = runScenarioAnalysis(
    1000000,
    20,
    { name: 'Severe Drop', spotShockPct: -15, ivShockPct: 20, portfolioDeltaExposurePct: 30 },
    25000
  );

  assert.equal(mild.baselineValue, 1000000);
  assert.ok(mild.scenarioValue < mild.baselineValue);
  assert.equal(mild.sensitivityGrid.length, 7);
  assert.equal(severe.dailyLimitBreached, true);
  assert.ok(severe.impactInr < -25000);
});

test('computeRiskIntelligence produces causal volatility and methodology explanations', () => {
  const risk = computeRiskIntelligence({
    marginPct: 22,
    dailyDrawdownInr: 0,
    dailyLossLimitInr: 25000,
    maxDrawdownPct: 1.2,
  });

  assert.ok(risk.latestAnnualizedVolPct > 0);
  assert.equal(risk.concentration.length, 3);
  assert.equal(risk.riskContributions.length, 4);
  assert.equal(risk.explanations.length, 4);
  assert.ok(risk.explanations.some((e) => e.dataKind === 'CALCULATED'));
  assert.ok(risk.explanations.some((e) => e.dataKind === 'ILLUSTRATIVE_ASSUMPTION'));

  const portfolio = computePortfolioIntelligence({
    initialCapital: 1000000,
    currentValue: 1000000,
    availableCash: 1000000,
    usedMargin: 0,
    realizedPnl: 0,
    unrealizedPnl: 0,
    positions: [],
  });
  const scenario = runScenarioAnalysis(1000000, 0, PRESET_SCENARIOS[0], 25000);
  const md = buildPortfolioRiskReportMarkdown(portfolio, risk, scenario);
  assert.ok(md.includes('READ_ONLY_EDUCATIONAL'));
  assert.ok(md.includes('ILLUSTRATIVE_SAMPLE_DATA'));
});
