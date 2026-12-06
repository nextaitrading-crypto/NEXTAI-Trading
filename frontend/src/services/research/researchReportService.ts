import { buildDatasetHealthSummary } from '../dataQualityIntelligenceService.ts';
import { dataQualityMonitorService } from '../dataQualityMonitorService.ts';
import {
  analyzeHistoricalMarketResearch,
  filterBarsByDateRange,
} from './historicalMarketResearchService.ts';
import { computeIndicatorSnapshot } from './researchDatasetService.ts';
import { analyzeTechnicalIndicatorResearch } from './technicalIndicatorResearchService.ts';
import { analyzeVolatilityResearch } from './volatilityResearchService.ts';
import { generateExplainableInsights } from '../researchIntelligence/researchInsightService.ts';
import type {
  ResearchDatasetBundle,
  ResearchMethodologyId,
  ResearchObservedResult,
  ResearchReport,
  ResearchReportSectionBlock,
  ResearchReportSectionKey,
} from './types.ts';

export const RESEARCH_METHODOLOGIES: Array<{
  id: ResearchMethodologyId;
  label: string;
  summary: string;
}> = [
  {
    id: 'HISTORICAL_MARKET_RESEARCH',
    label: 'Historical Market Research (Price, Trend, Volume & Events)',
    summary:
      'Analyzes historical highs/lows, range %, deterministic trend classification, statistical volume distribution, and notable price/volume events.',
  },
  {
    id: 'TECHNICAL_INDICATOR_RESEARCH',
    label: 'Technical Indicator Research (SMA, EMA, RSI, MACD, BB, ATR)',
    summary:
      'Evaluates historical SMA(20,50), EMA(20,50), RSI(14), MACD(12,26,9), Bollinger Bands(20,2), and ATR(14) with missing-data & limitation notes.',
  },
  {
    id: 'TREND_AND_MOMENTUM',
    label: 'Trend & Momentum Structure (EMA20 / EMA50 / RSI14)',
    summary:
      'Evaluates directional moving-average alignment, period return, and 14-period RSI momentum strictly from historical OHLCV bars.',
  },
  {
    id: 'VOLATILITY_REGIME',
    label: 'Historical Volatility & Dispersion Analysis (20/30/60-Bar)',
    summary:
      'Measures close-to-close, Parkinson range, and 20/30/60-bar rolling annualized volatility, drawdown episodes, and dataset-relative regime.',
  },
  {
    id: 'DATA_QUALITY_AND_STRUCTURE',
    label: 'Data Integrity, Completeness & Anomaly Audit (Phase 57)',
    summary:
      'Assesses dataset validation status, completeness, duplicate/missing-interval counts, and anomaly severity distribution using Phase 57 Data Quality metrics.',
  },
];

export const ALL_REPORT_SECTIONS: Array<{
  key: ResearchReportSectionKey;
  label: string;
}> = [
  { key: 'EXECUTIVE_SUMMARY', label: 'Executive Summary' },
  { key: 'DATASET_PROVENANCE', label: 'Dataset Information & Provenance' },
  { key: 'PRICE_BEHAVIOR', label: 'Historical Price Behavior' },
  { key: 'TREND_AND_RANGE', label: 'Trend & Range Analysis' },
  { key: 'TECHNICAL_INDICATORS', label: 'Technical Indicator Observations' },
  { key: 'HISTORICAL_VOLATILITY', label: 'Historical Volatility Analysis' },
  { key: 'DRAWDOWN_AND_RISK', label: 'Drawdown & Risk Observations' },
  { key: 'DATA_QUALITY', label: 'Data Quality Assessment' },
  { key: 'METHODOLOGY', label: 'Research Methodology' },
  { key: 'EDUCATIONAL_INTERPRETATION', label: 'Educational Interpretation' },
  { key: 'LIMITATIONS', label: 'Limitations' },
];

function fmt(val: number | null, suffix = '', digits = 2, minBars?: number): string {
  if (val === null || !Number.isFinite(val)) {
    return minBars
      ? `Unavailable (Insufficient history: requires >= ${minBars} bars)`
      : 'Unavailable (Insufficient data)';
  }
  return `${val.toFixed(digits)}${suffix}`;
}

export function generateResearchReport(
  bundle: ResearchDatasetBundle,
  options?: {
    customTitle?: string;
    methodologyId?: ResearchMethodologyId;
    startDate?: string;
    endDate?: string;
    includedSections?: ResearchReportSectionKey[];
    reportVersion?: number;
    createdAtIso?: string;
  }
): ResearchReport {
  const methodologyId = options?.methodologyId || 'HISTORICAL_MARKET_RESEARCH';
  const meth =
    RESEARCH_METHODOLOGIES.find((m) => m.id === methodologyId) || RESEARCH_METHODOLOGIES[0];
  const createdAtIso = options?.createdAtIso || new Date().toISOString();
  const reportVersion = options?.reportVersion ?? 1;

  const includedSections: ResearchReportSectionKey[] =
    options?.includedSections && options.includedSections.length > 0
      ? options.includedSections
      : ALL_REPORT_SECTIONS.map((s) => s.key);

  const { qualityReport } = bundle;
  const datasetRef = `${qualityReport.provenance.datasetName} (${qualityReport.provenance.version})`;
  const filteredBars = filterBarsByDateRange(bundle.bars, options?.startDate, options?.endDate);

  const marketResearch = analyzeHistoricalMarketResearch(
    filteredBars,
    qualityReport.provenance.datasetName,
    qualityReport.provenance.origin
  );
  const indicatorResearch = analyzeTechnicalIndicatorResearch(
    filteredBars,
    qualityReport.provenance.datasetName,
    qualityReport.provenance.origin
  );
  const volResearch = analyzeVolatilityResearch(
    filteredBars,
    qualityReport.provenance.datasetName,
    qualityReport.provenance.origin
  );
  const indicators = computeIndicatorSnapshot(filteredBars);
  const healthSummary = buildDatasetHealthSummary(
    qualityReport,
    dataQualityMonitorService.getSnapshots(),
    []
  );

  const provenance = qualityReport.provenance.origin;
  const defaultTitle = `${qualityReport.provenance.datasetName} — ${meth.label.split(' (')[0]}`;
  const title = (options?.customTitle || '').trim() || defaultTitle;
  const dateRange =
    filteredBars.length > 0 ? marketResearch.dateRangeLabel : qualityReport.provenance.dateRange;

  const lastInd =
    indicatorResearch.series.length > 0
      ? indicatorResearch.series[indicatorResearch.series.length - 1]
      : null;

  const observedResults: ResearchObservedResult[] = [
    {
      label: 'Valid / Total Bars',
      value: `${qualityReport.validation.validRows} / ${qualityReport.validation.totalRows} (Window: ${filteredBars.length} bars)`,
      source: 'PHASE_57_DATA_QUALITY',
      datasetRef,
      calculationRef: 'analyzeDatasetQuality + filterBarsByDateRange',
    },
    {
      label: 'Phase 57 Quality Score',
      value: `${qualityReport.score}/100 (${qualityReport.grade}) · Health: ${healthSummary.overallHealth}`,
      source: 'PHASE_57_DATA_QUALITY',
      datasetRef,
      calculationRef: 'analyzeDatasetQuality + buildDatasetHealthSummary',
    },
    {
      label: 'Flagged Anomalies',
      value: `${qualityReport.anomalies.length} (CRIT: ${qualityReport.severityDistribution.CRITICAL}, HIGH: ${qualityReport.severityDistribution.HIGH})`,
      source: 'PHASE_57_DATA_QUALITY',
      datasetRef,
      calculationRef: 'analyzeDatasetQuality',
    },
    {
      label: 'Latest Close & Period Return',
      value:
        filteredBars.length > 0
          ? `${indicators.latestClose.toFixed(2)} (${indicators.periodReturnPct >= 0 ? '+' : ''}${indicators.periodReturnPct.toFixed(2)}%)`
          : 'Unavailable (0 valid bars in window)',
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'computeIndicatorSnapshot',
    },
    {
      label: 'EMA-20 / EMA-50 / RSI-14',
      value: `${fmt(lastInd?.ema20 ?? null, '', 2, 20)} / ${fmt(lastInd?.ema50 ?? null, '', 2, 50)} / ${fmt(lastInd?.rsi14 ?? null, '', 2, 15)}`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeTechnicalIndicatorResearch',
    },
    {
      label: 'MACD(12,26,9) & Bollinger(20,2)',
      value: `${indicatorResearch.indicators.MACD.latestSummary} | ${indicatorResearch.indicators.BOLLINGER.latestSummary}`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeTechnicalIndicatorResearch',
    },
    {
      label: 'ATR(14) & SMA(20,50)',
      value: `${indicatorResearch.indicators.ATR.latestSummary} | ${indicatorResearch.indicators.SMA.latestSummary}`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeTechnicalIndicatorResearch',
    },
    {
      label: 'Historical Trend & Range',
      value: `${marketResearch.trendAnalysis.classification} | Range: ${marketResearch.priceBehavior.priceRangePct.toFixed(2)}% (H: ${marketResearch.priceBehavior.periodHigh.toFixed(2)}, L: ${marketResearch.priceBehavior.periodLow.toFixed(2)})`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeHistoricalMarketResearch',
    },
    {
      label: 'Historical Volume & Events',
      value: `Med Vol: ${marketResearch.volumeResearch.medianVolume !== null ? Math.round(marketResearch.volumeResearch.medianVolume).toLocaleString() : 'Unavailable'} | Zero: ${marketResearch.volumeResearch.zeroVolumeBars} | Missing: ${marketResearch.volumeResearch.missingVolumeBars} | Events: ${marketResearch.events.length}`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeHistoricalMarketResearch',
    },
    {
      label: '20-Bar Rolling Annualized Vol',
      value: `${fmt(volResearch.latestRolling20Pct, '%', 2, 21)} (Regime: ${volResearch.regime})`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeVolatilityResearch',
    },
    {
      label: 'Close-to-Close & Parkinson Vol (Ann.)',
      value: `C2C: ${fmt(volResearch.closeToCloseAnnualizedPct, '%')} | Parkinson: ${fmt(volResearch.parkinsonAnnualizedPct, '%')} | Percentile: ${fmt(volResearch.volatilityPercentile, '%', 1, 21)}`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeVolatilityResearch',
    },
    {
      label: 'Max Historical Drawdown & Rolling 30/60',
      value: `Max DD: ${volResearch.maxDrawdownPct.toFixed(2)}% | R30: ${fmt(volResearch.latestRolling30Pct, '%', 2, 31)} | R60: ${fmt(volResearch.latestRolling60Pct, '%', 2, 61)}`,
      source: 'MEASURED_DATASET',
      datasetRef,
      calculationRef: 'analyzeVolatilityResearch',
    },
  ];

  // Evidence consistency & conflict/insufficiency detection
  const evidenceNotes: string[] = [];
  if (filteredBars.length < 61) {
    evidenceNotes.push(
      `Insufficient history in selected window (${filteredBars.length} bars): long-horizon metrics (60-bar rolling vol requires >= 61 bars; SMA-50/EMA-50 require >= 50 bars; MACD requires >= 34 bars) are marked Unavailable rather than extrapolated.`
    );
  }
  if (
    marketResearch.trendAnalysis.classification === 'UPTREND_STRUCTURE' &&
    lastInd?.rsi14 !== null &&
    lastInd !== null &&
    lastInd.rsi14 > 70
  ) {
    evidenceNotes.push(
      `Conflicting/tension indicator note: Trend structure is UPTREND_STRUCTURE while RSI-14 (${lastInd.rsi14.toFixed(2)}) sits above 70; in historical research this indicates concentrated recent gains alongside elevated momentum rather than an automated signal.`
    );
  }
  if (
    marketResearch.trendAnalysis.classification === 'DOWNTREND_STRUCTURE' &&
    lastInd?.rsi14 !== null &&
    lastInd !== null &&
    lastInd.rsi14 < 30
  ) {
    evidenceNotes.push(
      `Conflicting/tension indicator note: Trend structure is DOWNTREND_STRUCTURE while RSI-14 (${lastInd.rsi14.toFixed(2)}) sits below 30; reflects sustained downside pressure in the sample.`
    );
  }
  if (qualityReport.score < 85 || !qualityReport.validation.isValid) {
    evidenceNotes.push(
      `Data quality caveat: Phase 57 Quality Score is ${qualityReport.score}/100 (${qualityReport.grade}); anomalies or invalid rows may affect downstream indicator and volatility calculations.`
    );
  }
  if (evidenceNotes.length === 0) {
    evidenceNotes.push(
      `All ${filteredBars.length} bars in the selected window satisfied validation and warmup requirements across Historical, Indicator, Volatility, and Data Quality modules.`
    );
  }

  const educationalInterpretation: string[] = [];
  if (filteredBars.length === 0 || !qualityReport.validation.isValid) {
    educationalInterpretation.push(
      '[Generated Educational Commentary — Not a Verified Market Fact] Dataset validation failed or selected date window contains zero valid bars; quantitative interpretation is withheld until schema and OHLCV integrity are restored.'
    );
  } else {
    if (methodologyId === 'HISTORICAL_MARKET_RESEARCH') {
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Historical trend structure is classified as ${marketResearch.trendAnalysis.classification} with a ${marketResearch.priceBehavior.priceRangePct.toFixed(2)}% high-low range and ${marketResearch.events.length} threshold-flagged historical event(s).`
      );
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Volume analysis distinguishes ${marketResearch.volumeResearch.zeroVolumeBars} zero-volume bar(s) from ${marketResearch.volumeResearch.missingVolumeBars} missing-volume record(s); flagged events reflect statistical thresholds only.`
      );
    } else if (methodologyId === 'TECHNICAL_INDICATOR_RESEARCH') {
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] ${indicatorResearch.indicators.EMA.educationalInterpretation}`
      );
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] ${indicatorResearch.indicators.MACD.educationalInterpretation} ${indicatorResearch.indicators.BOLLINGER.educationalInterpretation}`
      );
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] ${indicatorResearch.indicators.RSI.educationalInterpretation} ${indicatorResearch.indicators.ATR.educationalInterpretation}`
      );
    } else if (methodologyId === 'VOLATILITY_REGIME') {
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Dataset-relative volatility regime is ${volResearch.regime} (${volResearch.regimeThresholdNote}). Close-to-close annualized vol is ${fmt(volResearch.closeToCloseAnnualizedPct, '%')} and Parkinson range vol is ${fmt(volResearch.parkinsonAnnualizedPct, '%')}.`
      );
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Maximum historical drawdown in this sample reached ${volResearch.maxDrawdownPct.toFixed(2)}%; ${volResearch.rangeExpansionNote} Historical dispersion does not forecast future volatility.`
      );
    } else if (methodologyId === 'TREND_AND_MOMENTUM') {
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Observed moving-average alignment is ${indicators.trendBias} with EMA-20 vs EMA-50 spread of ${fmt(indicators.emaSpreadPct, '%', 2, 50)} and RSI-14 at ${fmt(indicators.rsi14, '', 2, 15)}.`
      );
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Sustained alignment above/below medium-term EMAs illustrates historical trend persistence without predicting future returns.`
      );
    } else {
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Phase 57 Data Quality scored this dataset at ${qualityReport.score}/100 (${qualityReport.grade}) with ${qualityReport.anomalies.length} flagged anomaly observation(s).`
      );
      educationalInterpretation.push(
        `[Generated Educational Commentary — Not a Verified Market Fact] Resolving CRITICAL/HIGH anomalies and missing intervals prior to research helps maintain clean indicator and volatility estimates.`
      );
    }
    const unifiedInsights = generateExplainableInsights(bundle, undefined, createdAtIso);
    const rels = unifiedInsights.flatMap((u) => u.observedRelationships).slice(0, 2);
    if (rels.length > 0) {
      educationalInterpretation.push(...rels);
    }
  }

  const limitations: string[] = [
    'Strict READ_ONLY_EDUCATIONAL mode: no live market feeds, broker connections, or order execution.',
    provenance === 'ILLUSTRATIVE_SAMPLE_DATA'
      ? 'Data provenance is ILLUSTRATIVE_SAMPLE_DATA (synthetic educational series, not live exchange ticks).'
      : 'Data provenance is USER_UPLOADED_CSV; results depend entirely on user-supplied historical records.',
    'Generated educational interpretations are analytical commentary only and must not be treated as verified market facts or investment advice.',
    'Historical indicator, volatility, and drawdown measurements are backward-looking and exclude live liquidity, tax, and market-impact constraints.',
  ];

  const allSectionBlocks: Record<ResearchReportSectionKey, ResearchReportSectionBlock> = {
    EXECUTIVE_SUMMARY: {
      key: 'EXECUTIVE_SUMMARY',
      title: '1. Executive Summary',
      kind: 'MEASURED',
      items: [
        `Report Title: ${title} (Report Version v${reportVersion})`,
        `Dataset & Window: ${datasetRef} | Window: ${dateRange} (${filteredBars.length} bars)`,
        `Trend: ${marketResearch.trendAnalysis.classification} | Volatility Regime: ${volResearch.regime} | Data Quality: ${qualityReport.score}/100 (${qualityReport.grade})`,
        ...evidenceNotes,
      ],
    },
    DATASET_PROVENANCE: {
      key: 'DATASET_PROVENANCE',
      title: '2. Dataset Information & Provenance',
      kind: 'MEASURED',
      items: [
        `Dataset Name: ${qualityReport.provenance.datasetName}`,
        `Dataset Version: ${qualityReport.provenance.version}`,
        `Provenance Origin: ${provenance} (${qualityReport.provenance.source})`,
        `Selected Date Range: ${dateRange} (${filteredBars.length}/${qualityReport.validation.validRows} valid bars)`,
      ],
    },
    PRICE_BEHAVIOR: {
      key: 'PRICE_BEHAVIOR',
      title: '3. Historical Price Behavior',
      kind: 'MEASURED',
      items: [
        `Period Return: ${marketResearch.priceBehavior.totalChangePct >= 0 ? '+' : ''}${marketResearch.priceBehavior.totalChangePct.toFixed(2)}% (Start Close: ${marketResearch.priceBehavior.startClose.toFixed(2)} -> End Close: ${marketResearch.priceBehavior.endClose.toFixed(2)}) [Ref: ${datasetRef}, analyzeHistoricalMarketResearch]`,
        `Period High: ${marketResearch.priceBehavior.periodHigh.toFixed(2)} (${marketResearch.priceBehavior.periodHighTimestamp?.slice(0, 10) || 'N/A'}) | Period Low: ${marketResearch.priceBehavior.periodLow.toFixed(2)} (${marketResearch.priceBehavior.periodLowTimestamp?.slice(0, 10) || 'N/A'})`,
        `Up / Down / Flat Bars: ${marketResearch.priceBehavior.upBars} / ${marketResearch.priceBehavior.downBars} / ${marketResearch.priceBehavior.flatBars} | Max Bar Gain: +${marketResearch.priceBehavior.maxSingleBarGainPct.toFixed(2)}% | Max Bar Drop: ${marketResearch.priceBehavior.maxSingleBarDropPct.toFixed(2)}%`,
      ],
    },
    TREND_AND_RANGE: {
      key: 'TREND_AND_RANGE',
      title: '4. Trend & Range Analysis',
      kind: 'MEASURED',
      items: [
        `Deterministic Trend Classification: ${marketResearch.trendAnalysis.classification} [Ref: ${datasetRef}, analyzeHistoricalMarketResearch]`,
        `High-Low Range: ${marketResearch.priceBehavior.priceRangePct.toFixed(2)}% (Abs: ${marketResearch.priceBehavior.priceRangeAbs.toFixed(2)})`,
        ...marketResearch.trendAnalysis.supportingObservations,
      ],
    },
    TECHNICAL_INDICATORS: {
      key: 'TECHNICAL_INDICATORS',
      title: '5. Technical Indicator Observations',
      kind: 'MEASURED',
      items: [
        `SMA (20, 50): ${indicatorResearch.indicators.SMA.latestSummary} [Ref: ${datasetRef}, analyzeTechnicalIndicatorResearch]`,
        `EMA (20, 50): ${indicatorResearch.indicators.EMA.latestSummary}`,
        `RSI (14): ${indicatorResearch.indicators.RSI.latestSummary}`,
        `MACD (12, 26, 9): ${indicatorResearch.indicators.MACD.latestSummary}`,
        `Bollinger Bands (20, 2): ${indicatorResearch.indicators.BOLLINGER.latestSummary}`,
        `ATR (14): ${indicatorResearch.indicators.ATR.latestSummary}`,
      ],
    },
    HISTORICAL_VOLATILITY: {
      key: 'HISTORICAL_VOLATILITY',
      title: '6. Historical Volatility Analysis',
      kind: 'MEASURED',
      items: [
        `Close-to-Close Annualized Vol: ${fmt(volResearch.closeToCloseAnnualizedPct, '%')} | Parkinson Range Vol: ${fmt(volResearch.parkinsonAnnualizedPct, '%')} [Ref: ${datasetRef}, analyzeVolatilityResearch]`,
        `Rolling 20 / 30 / 60-Bar Vol: ${fmt(volResearch.latestRolling20Pct, '%', 2, 21)} / ${fmt(volResearch.latestRolling30Pct, '%', 2, 31)} / ${fmt(volResearch.latestRolling60Pct, '%', 2, 61)}`,
        `Dataset-Relative Regime: ${volResearch.regime} (${volResearch.regimeThresholdNote})`,
      ],
    },
    DRAWDOWN_AND_RISK: {
      key: 'DRAWDOWN_AND_RISK',
      title: '7. Drawdown & Risk Observations',
      kind: 'MEASURED',
      items: [
        `Max Historical Drawdown: ${volResearch.maxDrawdownPct.toFixed(2)}% (Peak: ${volResearch.maxDrawdownPeakTimestamp?.slice(0, 10) || 'N/A'} -> Trough: ${volResearch.maxDrawdownTroughTimestamp?.slice(0, 10) || 'N/A'}) [Ref: ${datasetRef}, analyzeVolatilityResearch]`,
        `Drawdown Episodes (<= -0.5%): ${volResearch.drawdownEpisodes.length} | Range Expansion Note: ${volResearch.rangeExpansionNote}`,
        `Volume Profile: Med ${marketResearch.volumeResearch.medianVolume !== null ? Math.round(marketResearch.volumeResearch.medianVolume).toLocaleString() : 'Unavailable'} | Zero Vol: ${marketResearch.volumeResearch.zeroVolumeBars} | Missing Vol: ${marketResearch.volumeResearch.missingVolumeBars} | Risk Events: ${volResearch.riskEvents.length}`,
      ],
    },
    DATA_QUALITY: {
      key: 'DATA_QUALITY',
      title: '8. Data Quality Assessment (Phase 57)',
      kind: 'MEASURED',
      items: [
        `Overall Score: ${qualityReport.score}/100 (${qualityReport.grade}) | Health: ${healthSummary.overallHealth} [Ref: ${datasetRef}, analyzeDatasetQuality]`,
        `Validation: ${qualityReport.validation.isValid ? 'VALIDATED' : 'FAILED'} (${qualityReport.validation.validRows}/${qualityReport.validation.totalRows} rows, ${qualityReport.validation.duplicateCount} duplicates, ${qualityReport.validation.invalidRowCount} invalid)`,
        `Anomalies: ${qualityReport.anomalies.length} (CRIT: ${qualityReport.severityDistribution.CRITICAL}, HIGH: ${qualityReport.severityDistribution.HIGH}, MED: ${qualityReport.severityDistribution.MEDIUM}, LOW: ${qualityReport.severityDistribution.LOW})`,
      ],
    },
    METHODOLOGY: {
      key: 'METHODOLOGY',
      title: '9. Research Methodology',
      kind: 'DISCLOSURE',
      items: [
        `Primary Focus: ${meth.label} — ${meth.summary}`,
        ...volResearch.formulasAndAssumptions,
      ],
    },
    EDUCATIONAL_INTERPRETATION: {
      key: 'EDUCATIONAL_INTERPRETATION',
      title: '10. Educational Interpretation (Generated Commentary)',
      kind: 'GENERATED_COMMENTARY',
      items: educationalInterpretation,
    },
    LIMITATIONS: {
      key: 'LIMITATIONS',
      title: '11. Limitations & Disclosures',
      kind: 'DISCLOSURE',
      items: limitations,
    },
  };

  const sections = includedSections.map((key) => allSectionBlocks[key]);

  return {
    id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    reportVersion,
    title,
    methodologyId,
    methodologyLabel: meth.label,
    datasetId: bundle.datasetId,
    datasetName: qualityReport.provenance.datasetName,
    datasetVersion: qualityReport.provenance.version,
    provenance,
    dateRange,
    qualityScore: qualityReport.score,
    qualityGrade: qualityReport.grade,
    includedSections,
    sections,
    evidenceNotes,
    observedResults,
    educationalInterpretation,
    limitations,
    createdAtIso,
  };
}
