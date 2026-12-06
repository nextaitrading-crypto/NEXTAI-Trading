import type { DataQualityReport } from '../../lib/dataQualityEngine.ts';
import type { HistoricalBar, ParsedHistoricalDataset } from '../../lib/historicalBacktest.ts';

export type ResearchSectionId =
  | 'overview'
  | 'historical'
  | 'indicators'
  | 'volatility'
  | 'reports'
  | 'history';

export type ResearchDatasetPresetId = 'NIFTY_1D_120' | 'NIFTY_15M_90';

export type ResearchMethodologyId =
  | 'HISTORICAL_MARKET_RESEARCH'
  | 'TECHNICAL_INDICATOR_RESEARCH'
  | 'TREND_AND_MOMENTUM'
  | 'VOLATILITY_REGIME'
  | 'DATA_QUALITY_AND_STRUCTURE';

export interface ResearchDatasetOption {
  id: ResearchDatasetPresetId | 'CUSTOM_CSV';
  label: string;
  timeframe: string;
  barCount: number;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  description: string;
}

export interface IndicatorSnapshot {
  latestClose: number;
  periodReturnPct: number;
  periodHigh: number;
  periodLow: number;
  sma20: number | null;
  ema20: number | null;
  ema50: number | null;
  rsi14: number | null;
  emaSpreadPct: number | null;
  trendBias: 'BULLISH_ALIGNMENT' | 'BEARISH_ALIGNMENT' | 'NEUTRAL_CONSOLIDATION';
}

export interface VolatilityPoint {
  timestamp: string;
  annualizedVolPct: number | null;
}

export interface VolatilityAnalysisSummary {
  latestVolPct: number | null;
  meanVolPct: number | null;
  minVolPct: number | null;
  maxVolPct: number | null;
  regime: 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME' | 'INSUFFICIENT_DATA';
  series: VolatilityPoint[];
}

export interface ResearchDatasetBundle {
  datasetId: string;
  dataset: ParsedHistoricalDataset;
  bars: HistoricalBar[];
  qualityReport: DataQualityReport;
  indicators: IndicatorSnapshot;
  volatility: VolatilityAnalysisSummary;
}

export type ResearchReportSectionKey =
  | 'EXECUTIVE_SUMMARY'
  | 'DATASET_PROVENANCE'
  | 'PRICE_BEHAVIOR'
  | 'TREND_AND_RANGE'
  | 'TECHNICAL_INDICATORS'
  | 'HISTORICAL_VOLATILITY'
  | 'DRAWDOWN_AND_RISK'
  | 'DATA_QUALITY'
  | 'METHODOLOGY'
  | 'EDUCATIONAL_INTERPRETATION'
  | 'LIMITATIONS';

export interface ResearchObservedResult {
  label: string;
  value: string;
  source: 'MEASURED_DATASET' | 'PHASE_57_DATA_QUALITY';
  datasetRef?: string;
  calculationRef?: string;
}

export interface ResearchReportSectionBlock {
  key: ResearchReportSectionKey;
  title: string;
  kind: 'MEASURED' | 'GENERATED_COMMENTARY' | 'DISCLOSURE';
  items: string[];
}

export interface ResearchReport {
  id: string;
  reportVersion: number;
  title: string;
  methodologyId: ResearchMethodologyId;
  methodologyLabel: string;
  datasetId: string;
  datasetName: string;
  datasetVersion: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
  dateRange: string;
  qualityScore: number;
  qualityGrade: DataQualityReport['grade'];
  includedSections: ResearchReportSectionKey[];
  sections: ResearchReportSectionBlock[];
  evidenceNotes: string[];
  observedResults: ResearchObservedResult[];
  educationalInterpretation: string[];
  limitations: string[];
  createdAtIso: string;
}

export interface ResearchWorkspaceState {
  activeSection: ResearchSectionId;
  selectedPreset: ResearchDatasetPresetId;
  selectedReportId: string | null;
  isLoading: boolean;
  errorMessage: string | null;
}
