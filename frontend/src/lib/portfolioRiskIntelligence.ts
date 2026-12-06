import { buildIllustrativeHistoricalDataset, computeRollingVolatility } from './historicalBacktest.ts';

export interface PortfolioInput {
  initialCapital: number;
  currentValue: number;
  availableCash: number;
  usedMargin: number;
  realizedPnl: number;
  unrealizedPnl: number;
  positions: Array<{
    symbol: string;
    quantity: number;
    currentPrice: number;
    unrealizedPnl: number;
  }>;
}

export interface ExposureSlice {
  label: string;
  notionalInr: number;
  sharePct: number;
  category: 'CASH' | 'MARGIN' | 'POSITION';
}

export interface AttributionItem {
  source: string;
  amountInr: number;
  sharePct: number;
  provenance: 'CALCULATED' | 'ILLUSTRATIVE_SAMPLE_DATA';
}

export interface PortfolioIntelligenceSummary {
  totalValue: number;
  availableCash: number;
  usedMargin: number;
  cashPct: number;
  marginPct: number;
  netPnl: number;
  netReturnPct: number;
  exposures: ExposureSlice[];
  attribution: AttributionItem[];
}

export interface ScenarioConfig {
  name: string;
  spotShockPct: number;
  ivShockPct: number;
  portfolioDeltaExposurePct: number;
}

export interface ScenarioComparisonResult {
  scenarioName: string;
  baselineValue: number;
  scenarioValue: number;
  impactInr: number;
  impactPct: number;
  baselineMarginPct: number;
  scenarioMarginPct: number;
  dailyLimitBreached: boolean;
  sensitivityGrid: Array<{
    shockPct: number;
    projectedValue: number;
    impactInr: number;
    impactPct: number;
  }>;
}

export interface RiskExplanationItem {
  metric: string;
  valueLabel: string;
  formula: string;
  dataKind: 'CALCULATED' | 'ILLUSTRATIVE_ASSUMPTION';
  provenance: string;
  explanation: string;
}

export interface RiskIntelligenceSummary {
  latestAnnualizedVolPct: number;
  maxHistoricalVolPct: number;
  dailyRiskUsedInr: number;
  dailyLossLimitInr: number;
  dailyRiskUsedPct: number;
  concentration: Array<{ label: string; currentPct: number; limitPct: number; status: 'OK' | 'WARNING' }>;
  riskContributions: Array<{ factor: string; sharePct: number; note: string }>;
  explanations: RiskExplanationItem[];
}

export const PRESET_SCENARIOS: ScenarioConfig[] = [
  { name: 'Mild Pullback (-5% Spot, +15% IV)', spotShockPct: -5, ivShockPct: 15, portfolioDeltaExposurePct: 25 },
  { name: 'Sharp Selloff (-10% Spot, +40% IV)', spotShockPct: -10, ivShockPct: 40, portfolioDeltaExposurePct: 25 },
  { name: 'Volatility Crush (+2% Spot, -25% IV)', spotShockPct: 2, ivShockPct: -25, portfolioDeltaExposurePct: 25 },
  { name: 'Bullish Rally (+5% Spot, -10% IV)', spotShockPct: 5, ivShockPct: -10, portfolioDeltaExposurePct: 25 },
];

export function computePortfolioIntelligence(input: PortfolioInput): PortfolioIntelligenceSummary {
  const totalValue = Math.max(0, input.currentValue || input.initialCapital || 1000000);
  const usedMargin = Math.max(0, input.usedMargin || 0);
  const availableCash = Math.max(0, input.availableCash ?? totalValue - usedMargin);
  const cashPct = totalValue > 0 ? Number(((availableCash / totalValue) * 100).toFixed(1)) : 100;
  const marginPct = totalValue > 0 ? Number(Math.min(100, (usedMargin / totalValue) * 100).toFixed(1)) : 0;
  const netPnl = Number(((input.realizedPnl || 0) + (input.unrealizedPnl || 0)).toFixed(2));
  const netReturnPct =
    input.initialCapital > 0 ? Number(((netPnl / input.initialCapital) * 100).toFixed(2)) : 0;

  const exposures: ExposureSlice[] = [];
  if (input.positions.length > 0) {
    input.positions.forEach((p) => {
      const notional = Math.abs((p.quantity || 0) * (p.currentPrice || 0));
      exposures.push({
        label: p.symbol,
        notionalInr: Number(notional.toFixed(2)),
        sharePct: totalValue > 0 ? Number(((notional / totalValue) * 100).toFixed(1)) : 0,
        category: 'POSITION',
      });
    });
  } else {
    exposures.push(
      { label: 'Virtual Cash Reserve', notionalInr: availableCash, sharePct: cashPct, category: 'CASH' },
      { label: 'Allocated Margin', notionalInr: usedMargin, sharePct: marginPct, category: 'MARGIN' }
    );
  }

  const absTotal = Math.abs(input.realizedPnl) + Math.abs(input.unrealizedPnl) || 1;
  const attribution: AttributionItem[] = [
    {
      source: 'Realized Simulated P&L',
      amountInr: Number((input.realizedPnl || 0).toFixed(2)),
      sharePct: Number(((Math.abs(input.realizedPnl || 0) / absTotal) * 100).toFixed(1)),
      provenance: 'CALCULATED',
    },
    {
      source: 'Unrealized Mark-to-Market',
      amountInr: Number((input.unrealizedPnl || 0).toFixed(2)),
      sharePct: Number(((Math.abs(input.unrealizedPnl || 0) / absTotal) * 100).toFixed(1)),
      provenance: 'CALCULATED',
    },
  ];

  return {
    totalValue,
    availableCash,
    usedMargin,
    cashPct,
    marginPct,
    netPnl,
    netReturnPct,
    exposures,
    attribution,
  };
}

export function runScenarioAnalysis(
  baselineValue: number,
  baselineMarginPct: number,
  scenario: ScenarioConfig,
  dailyLossLimitInr = 25000
): ScenarioComparisonResult {
  const base = Math.max(1000, baselineValue || 1000000);
  const exposureFrac = Math.max(0, Math.min(100, scenario.portfolioDeltaExposurePct)) / 100;

  // Deterministic educational linear-plus-vega sensitivity model
  const deltaImpact = base * exposureFrac * (scenario.spotShockPct / 100);
  const vegaImpact = base * exposureFrac * 0.04 * (scenario.ivShockPct / 100);
  const impactInr = Number((deltaImpact + vegaImpact).toFixed(2));
  const scenarioValue = Number(Math.max(0, base + impactInr).toFixed(2));
  const impactPct = Number(((impactInr / base) * 100).toFixed(2));

  const marginStressFactor = 1 + Math.max(0, scenario.ivShockPct) / 200;
  const scenarioMarginPct = Number(Math.min(100, baselineMarginPct * marginStressFactor).toFixed(1));
  const dailyLimitBreached = impactInr < -Math.abs(dailyLossLimitInr);

  const shocks = [-10, -5, -2, 0, 2, 5, 10];
  const sensitivityGrid = shocks.map((shockPct) => {
    const sDelta = base * exposureFrac * (shockPct / 100);
    const sImpact = Number((sDelta + vegaImpact).toFixed(2));
    return {
      shockPct,
      projectedValue: Number(Math.max(0, base + sImpact).toFixed(2)),
      impactInr: sImpact,
      impactPct: Number(((sImpact / base) * 100).toFixed(2)),
    };
  });

  return {
    scenarioName: scenario.name,
    baselineValue: base,
    scenarioValue,
    impactInr,
    impactPct,
    baselineMarginPct,
    scenarioMarginPct,
    dailyLimitBreached,
    sensitivityGrid,
  };
}

export function computeRiskIntelligence(params: {
  marginPct: number;
  dailyDrawdownInr: number;
  dailyLossLimitInr: number;
  maxDrawdownPct: number;
}): RiskIntelligenceSummary {
  const ds = buildIllustrativeHistoricalDataset('NIFTY_1D_120');
  const vols = computeRollingVolatility(ds.bars, 20).filter((v): v is number => v !== null);
  const latestAnnualizedVolPct = vols.length > 0 ? vols[vols.length - 1] : 0;
  const maxHistoricalVolPct = vols.length > 0 ? Math.max(...vols) : 0;

  const dailyRiskUsedPct =
    params.dailyLossLimitInr > 0
      ? Number(Math.min(100, (params.dailyDrawdownInr / params.dailyLossLimitInr) * 100).toFixed(1))
      : 0;

  return {
    latestAnnualizedVolPct,
    maxHistoricalVolPct,
    dailyRiskUsedInr: params.dailyDrawdownInr,
    dailyLossLimitInr: params.dailyLossLimitInr,
    dailyRiskUsedPct,
    concentration: [
      {
        label: 'Single-Strike Exposure',
        currentPct: Math.min(25, Number((params.marginPct * 0.5).toFixed(1))),
        limitPct: 25,
        status: params.marginPct * 0.5 > 20 ? 'WARNING' : 'OK',
      },
      {
        label: 'Single-Expiry Exposure',
        currentPct: Math.min(50, Number(params.marginPct.toFixed(1))),
        limitPct: 50,
        status: params.marginPct > 40 ? 'WARNING' : 'OK',
      },
      {
        label: 'Portfolio Margin Utilization',
        currentPct: Number(params.marginPct.toFixed(1)),
        limitPct: 80,
        status: params.marginPct > 65 ? 'WARNING' : 'OK',
      },
    ],
    riskContributions: [
      { factor: 'Directional Delta Risk', sharePct: 45, note: 'Illustrative sensitivity to NIFTY 50 spot move' },
      { factor: 'Implied Volatility (Vega)', sharePct: 30, note: 'Illustrative sensitivity to India VIX / IV shifts' },
      { factor: 'Liquidity & Spread Buffer', sharePct: 15, note: 'Pre-trade bid-ask (<5%) & slippage reserve' },
      { factor: 'Theta / Expiry Decay', sharePct: 10, note: 'Time-decay profile around ATM strike' },
    ],
    explanations: [
      {
        metric: 'Maximum Drawdown',
        valueLabel: `${params.maxDrawdownPct.toFixed(2)}%`,
        formula: '(Peak Equity - Trough Equity) / Peak Equity × 100',
        dataKind: 'CALCULATED',
        provenance: 'Portfolio Telemetry / Historical Simulation',
        explanation: 'Measures the largest peak-to-trough decline over the observed equity series.',
      },
      {
        metric: 'Historical Annualized Volatility',
        valueLabel: `${latestAnnualizedVolPct.toFixed(2)}%`,
        formula: 'stdev(ln(Close_t / Close_{t-1}), 20) × √252 × 100',
        dataKind: 'CALCULATED',
        provenance: 'ILLUSTRATIVE_SAMPLE_DATA (120-Bar NIFTY Daily)',
        explanation: 'Rolling 20-bar log-return dispersion scaled to an annual trading year (252 sessions).',
      },
      {
        metric: 'Daily Risk Utilization',
        valueLabel: `₹${params.dailyDrawdownInr.toLocaleString('en-IN')} / ₹${params.dailyLossLimitInr.toLocaleString('en-IN')}`,
        formula: 'Realized + Unrealized Daily Loss / ₹25,000 Circuit Limit',
        dataKind: 'CALCULATED',
        provenance: 'Phase 13 Deterministic Risk Engine',
        explanation: 'Tracks proximity to the non-bypassable daily loss circuit breaker.',
      },
      {
        metric: 'Scenario Sensitivity Impact',
        valueLabel: 'Configurable Shock Model',
        formula: 'Base × Exposure% × SpotShock% + Base × Exposure% × 0.04 × IVShock%',
        dataKind: 'ILLUSTRATIVE_ASSUMPTION',
        provenance: 'ILLUSTRATIVE_SAMPLE_DATA (Educational Stress Model)',
        explanation: 'Hypothetical stress estimate using user-selected spot, IV, and exposure assumptions.',
      },
    ],
  };
}

export function buildPortfolioRiskReportMarkdown(
  portfolio: PortfolioIntelligenceSummary,
  risk: RiskIntelligenceSummary,
  scenario: ScenarioComparisonResult
): string {
  return [
    '# NEXTRADE AI — EDUCATIONAL PORTFOLIO & RISK INTELLIGENCE REPORT',
    '',
    '- **Mode:** READ_ONLY_EDUCATIONAL',
    '- **Data Provenance:** ILLUSTRATIVE_SAMPLE_DATA',
    '',
    '## Portfolio Summary',
    `- Total Value: ₹${portfolio.totalValue.toLocaleString('en-IN')}`,
    `- Available Cash: ₹${portfolio.availableCash.toLocaleString('en-IN')} (${portfolio.cashPct}%)`,
    `- Used Margin: ₹${portfolio.usedMargin.toLocaleString('en-IN')} (${portfolio.marginPct}%)`,
    `- Net Simulated P&L: ₹${portfolio.netPnl.toLocaleString('en-IN')} (${portfolio.netReturnPct}%)`,
    '',
    '## Risk Intelligence',
    `- Latest 20-Bar Annualized Volatility: ${risk.latestAnnualizedVolPct.toFixed(2)}% (Max: ${risk.maxHistoricalVolPct.toFixed(2)}%)`,
    `- Daily Risk Used: ₹${risk.dailyRiskUsedInr.toLocaleString('en-IN')} / ₹${risk.dailyLossLimitInr.toLocaleString('en-IN')}`,
    '',
    `## Hypothetical Scenario Comparison (${scenario.scenarioName})`,
    `- Baseline Value: ₹${scenario.baselineValue.toLocaleString('en-IN')}`,
    `- Scenario Projected Value: ₹${scenario.scenarioValue.toLocaleString('en-IN')} (${scenario.impactPct >= 0 ? '+' : ''}${scenario.impactPct}%)`,
    `- Daily Limit Breached: ${scenario.dailyLimitBreached ? 'YES (RISK VETO TRIGGERED)' : 'NO'}`,
    '',
    '> Disclaimer: All scenario projections and illustrative datasets are strictly for educational analysis and do not constitute investment advice or live trading.',
  ].join('\n');
}
