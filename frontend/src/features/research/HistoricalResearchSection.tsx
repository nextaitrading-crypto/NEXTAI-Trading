import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  ShieldCheck,
  AlertTriangle,
  BarChart3,
  Calendar,
  TrendingUp,
  Clock,
  Info,
} from 'lucide-react';
import { FinancialChart } from '../../components/charts/FinancialChart';
import { IndicatorResearchPanel } from './IndicatorResearchPanel';
import { VolatilityResearchPanel } from './VolatilityResearchPanel';
import { toCandles } from '../../lib/historicalBacktest';
import {
  analyzeHistoricalMarketResearch,
  filterBarsByDateRange,
} from '../../services/research/historicalMarketResearchService';
import { RESEARCH_DATASET_OPTIONS } from '../../services/research/researchDatasetService';
import type {
  ResearchDatasetBundle,
  ResearchDatasetPresetId,
  ResearchSectionId,
} from '../../services/research/types';

interface HistoricalResearchSectionProps {
  mode: Extract<ResearchSectionId, 'historical' | 'indicators' | 'volatility'>;
  bundle: ResearchDatasetBundle;
  errorMessage: string | null;
  onSelectPreset: (preset: ResearchDatasetPresetId) => void;
  onUploadCsv: (csvText: string, fileName: string) => void;
  onOversizedCsv: (fileName: string) => void;
}

export const HistoricalResearchSection: React.FC<HistoricalResearchSectionProps> = ({
  mode,
  bundle,
  errorMessage,
  onSelectPreset,
  onUploadCsv,
  onOversizedCsv,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [chartTimeframe, setChartTimeframe] = useState<string>(
    bundle.datasetId === 'NIFTY_15M_90' ? '15m' : '1d'
  );
  const [startDate, setStartDate] = useState<string>(bundle.dataset.quality.dateRangeStart || '');
  const [endDate, setEndDate] = useState<string>(bundle.dataset.quality.dateRangeEnd || '');

  useEffect(() => {
    setStartDate(bundle.dataset.quality.dateRangeStart || '');
    setEndDate(bundle.dataset.quality.dateRangeEnd || '');
  }, [bundle.datasetId, bundle.dataset.quality.dateRangeStart, bundle.dataset.quality.dateRangeEnd]);

  const filteredBars = useMemo(
    () => filterBarsByDateRange(bundle.bars, startDate, endDate),
    [bundle.bars, startDate, endDate]
  );

  const candles = useMemo(() => toCandles(filteredBars), [filteredBars]);
  const { qualityReport } = bundle;

  const marketResearch = useMemo(
    () =>
      analyzeHistoricalMarketResearch(
        filteredBars,
        qualityReport.provenance.datasetName,
        qualityReport.provenance.origin
      ),
    [filteredBars, qualityReport.provenance.datasetName, qualityReport.provenance.origin]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onOversizedCsv(file.name);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      onUploadCsv(text, file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Dataset Selector & Provenance Bar */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-white">
              {qualityReport.provenance.datasetName}
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono">
              {qualityReport.provenance.origin}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
              {qualityReport.provenance.version}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Selected Window: {marketResearch.dateRangeLabel} ({filteredBars.length}/{bundle.bars.length} bars) · Phase 57 Quality: {qualityReport.score}/100 ({qualityReport.grade})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {RESEARCH_DATASET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                if (opt.id !== 'CUSTOM_CSV') {
                  onSelectPreset(opt.id);
                  setChartTimeframe(opt.id === 'NIFTY_15M_90' ? '15m' : '1d');
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                bundle.datasetId === opt.id
                  ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/50'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {opt.timeframe} Illustrative
            </button>
          ))}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload CSV (≤2 MB)
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Phase 57 Data Quality Status Banner */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <span className="text-slate-400 text-[11px] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Data Quality Status
          </span>
          <p className="mt-0.5 font-mono font-semibold text-white">
            {qualityReport.validation.isValid ? 'VALIDATED' : 'VALIDATION_FAILED'} ({qualityReport.score}/100)
          </p>
        </div>
        <div>
          <span className="text-slate-400 text-[11px]">Duplicates / Invalid</span>
          <p className="mt-0.5 font-mono font-semibold text-white">
            {qualityReport.validation.duplicateCount} / {qualityReport.validation.invalidRowCount}
          </p>
        </div>
        <div>
          <span className="text-slate-400 text-[11px]">Flagged Anomalies</span>
          <p className="mt-0.5 font-mono font-semibold text-white">
            {qualityReport.anomalies.length} (CRIT: {qualityReport.severityDistribution.CRITICAL})
          </p>
        </div>
        <div>
          <span className="text-slate-400 text-[11px]">Chronological Order</span>
          <p className="mt-0.5 font-mono font-semibold text-white">
            {qualityReport.validation.chronologicalOrder ? 'ASCENDING_OK' : 'UNORDERED'}
          </p>
        </div>
      </div>

      {/* Mode 1: Historical Market Research (Phase 58.2) */}
      {mode === 'historical' && (
        <div className="space-y-4">
          {/* Date Range Filter & Chart */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Historical Price &amp; Volume Chart
                </h4>
                <p className="text-xs text-slate-400">
                  Interactive OHLCV visualization ({qualityReport.provenance.origin})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                <input
                  type="date"
                  aria-label="Research Start Date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="date"
                  aria-label="Research End Date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    setStartDate(bundle.dataset.quality.dateRangeStart || '');
                    setEndDate(bundle.dataset.quality.dateRangeEnd || '');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
                >
                  Reset Range
                </button>
              </div>
            </div>

            {candles.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                No valid historical bars fall within the selected date range. Adjust or reset the date filter.
              </div>
            ) : (
              <div className="w-full overflow-hidden rounded-lg">
                <FinancialChart
                  candles={candles}
                  symbol={qualityReport.provenance.datasetName}
                  timeframe={chartTimeframe}
                  onTimeframeChange={setChartTimeframe}
                  height={360}
                />
              </div>
            )}
          </div>

          {/* Price Behavior & Deterministic Trend Classification */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  Historical Price Behavior
                </h4>
                <span className="text-[11px] font-mono text-slate-400">
                  {marketResearch.priceBehavior.barCount} bars
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-slate-400 text-[11px]">Period Return</div>
                  <div
                    className={`mt-0.5 font-mono font-bold ${
                      marketResearch.priceBehavior.totalChangePct >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {marketResearch.priceBehavior.totalChangePct >= 0 ? '+' : ''}
                    {marketResearch.priceBehavior.totalChangePct.toFixed(2)}%
                  </div>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-slate-400 text-[11px]">Period High</div>
                  <div className="mt-0.5 font-mono font-bold text-white">
                    {marketResearch.priceBehavior.periodHigh.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {marketResearch.priceBehavior.periodHighTimestamp?.slice(0, 10) || '—'}
                  </div>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-slate-400 text-[11px]">Period Low</div>
                  <div className="mt-0.5 font-mono font-bold text-white">
                    {marketResearch.priceBehavior.periodLow.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {marketResearch.priceBehavior.periodLowTimestamp?.slice(0, 10) || '—'}
                  </div>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-slate-400 text-[11px]">High–Low Range</div>
                  <div className="mt-0.5 font-mono font-bold text-cyan-300">
                    {marketResearch.priceBehavior.priceRangePct.toFixed(2)}%
                  </div>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-slate-400 text-[11px]">Max Bar Gain / Drop</div>
                  <div className="mt-0.5 font-mono text-[11px] text-white">
                    <span className="text-emerald-400">
                      +{marketResearch.priceBehavior.maxSingleBarGainPct.toFixed(2)}%
                    </span>{' '}
                    /{' '}
                    <span className="text-rose-400">
                      {marketResearch.priceBehavior.maxSingleBarDropPct.toFixed(2)}%
                    </span>
                  </div>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-slate-400 text-[11px]">Up / Down / Flat</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">
                    {marketResearch.priceBehavior.upBars} / {marketResearch.priceBehavior.downBars} /{' '}
                    {marketResearch.priceBehavior.flatBars}
                  </div>
                </div>
              </div>
            </div>

            {/* Deterministic Trend Classification */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Deterministic Trend Classification
                </h4>
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/40">
                  {marketResearch.trendAnalysis.classification}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {marketResearch.trendAnalysis.methodology}
              </p>
              <ul className="space-y-1 text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg p-3 list-disc list-inside">
                {marketResearch.trendAnalysis.supportingObservations.map((obs, idx) => (
                  <li key={idx}>{obs}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Historical Volume Research */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-cyan-400" />
                  Historical Volume Research
                </h4>
                <p className="text-xs text-slate-400">
                  {marketResearch.volumeResearch.methodologyNote}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  Zero Vol: {marketResearch.volumeResearch.zeroVolumeBars}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                  Missing Vol: {marketResearch.volumeResearch.missingVolumeBars}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Mean Positive Vol</div>
                <div className="mt-0.5 font-mono font-bold text-white">
                  {marketResearch.volumeResearch.meanVolume !== null
                    ? Math.round(marketResearch.volumeResearch.meanVolume).toLocaleString()
                    : 'N/A'}
                </div>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Median Positive Vol</div>
                <div className="mt-0.5 font-mono font-bold text-cyan-300">
                  {marketResearch.volumeResearch.medianVolume !== null
                    ? Math.round(marketResearch.volumeResearch.medianVolume).toLocaleString()
                    : 'N/A'}
                </div>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Min Positive Vol</div>
                <div className="mt-0.5 font-mono font-bold text-white">
                  {marketResearch.volumeResearch.minPositiveVolume !== null
                    ? Math.round(marketResearch.volumeResearch.minPositiveVolume).toLocaleString()
                    : 'N/A'}
                </div>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Max Volume</div>
                <div className="mt-0.5 font-mono font-bold text-amber-300">
                  {marketResearch.volumeResearch.maxVolume !== null
                    ? Math.round(marketResearch.volumeResearch.maxVolume).toLocaleString()
                    : 'N/A'}
                </div>
              </div>
            </div>

            {marketResearch.volumeResearch.distributionBuckets.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {marketResearch.volumeResearch.distributionBuckets.map((b) => (
                  <div
                    key={b.label}
                    className="bg-slate-950/50 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between"
                  >
                    <span className="text-[11px] text-slate-400">{b.label}</span>
                    <span className="font-mono font-semibold text-white">{b.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical Event Timeline */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  Historical Event Timeline ({marketResearch.events.length})
                </h4>
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                  <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  Threshold-based observations only; no external news or causal claims are implied.
                </p>
              </div>
            </div>

            {marketResearch.events.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                No bars exceeded the single-bar price (&ge;2%), volume (&ge;2.5x median), or intrabar range thresholds in this date range.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {marketResearch.events.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                          {evt.type}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {evt.timestamp.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                      <p className="text-slate-200">{evt.summary}</p>
                      <p className="text-[11px] text-slate-500">Rule: {evt.thresholdRule}</p>
                    </div>
                    <span className="font-mono font-semibold text-cyan-300 shrink-0">
                      {evt.observedValue}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode 2: Technical Indicator Research (Phase 58.3) */}
      {mode === 'indicators' && (
        <div className="space-y-4">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-300 font-medium">
              Historical Date Range Filter ({filteredBars.length}/{bundle.bars.length} bars)
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <input
                type="date"
                aria-label="Indicator Start Date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                aria-label="Indicator End Date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  setStartDate(bundle.dataset.quality.dateRangeStart || '');
                  setEndDate(bundle.dataset.quality.dateRangeEnd || '');
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
              >
                Reset Range
              </button>
            </div>
          </div>

          <IndicatorResearchPanel
            bars={filteredBars}
            datasetName={qualityReport.provenance.datasetName}
            provenance={qualityReport.provenance.origin}
          />
        </div>
      )}

      {/* Mode 3: Volatility & Risk Analysis (Phase 58.4) */}
      {mode === 'volatility' && (
        <div className="space-y-4">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-300 font-medium">
              Historical Date Range Filter ({filteredBars.length}/{bundle.bars.length} bars)
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <input
                type="date"
                aria-label="Volatility Start Date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                aria-label="Volatility End Date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  setStartDate(bundle.dataset.quality.dateRangeStart || '');
                  setEndDate(bundle.dataset.quality.dateRangeEnd || '');
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
              >
                Reset Range
              </button>
            </div>
          </div>

          <VolatilityResearchPanel
            bars={filteredBars}
            datasetName={qualityReport.provenance.datasetName}
            provenance={qualityReport.provenance.origin}
          />
        </div>
      )}
    </div>
  );
};
