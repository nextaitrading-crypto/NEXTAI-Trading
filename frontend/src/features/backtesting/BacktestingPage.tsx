import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  History, Play, Upload, Download, AlertTriangle, CheckCircle2,
  FileSpreadsheet, Activity, Info
} from 'lucide-react';
import { BacktestResult } from '../../types';
import { EquityCurve } from '../../components/charts/EquityCurve';
import { FinancialChart } from '../../components/charts/FinancialChart';
import { DataQualityDashboard } from '../../components/charts/DataQualityDashboard';
import { DataQualityMonitoringPanel } from '../../components/charts/DataQualityMonitoringPanel';
import { DataQualityIntelligencePanel } from '../../components/charts/DataQualityIntelligencePanel';
import { DataQualityWorkflowPanel } from '../../components/charts/DataQualityWorkflowPanel';
import { api } from '../../services/api';
import {
  buildEducationalReportMarkdown,
  buildIllustrativeHistoricalDataset,
  computeRollingVolatility,
  EducationalStrategyId,
  parseAndValidateHistoricalCsv,
  ParsedHistoricalDataset,
  runEducationalBacktest,
  toCandles,
} from '../../lib/historicalBacktest';
import {
  analyzeDatasetQuality,
  compareWithBaselineDataset,
} from '../../lib/dataQualityEngine';
import { notificationCenterService } from '../../services/notificationCenterService';
import { dataQualityMonitorService } from '../../services/dataQualityMonitorService';

interface BacktestingPageProps {
  initialResult: BacktestResult | null;
}

export const BacktestingPage: React.FC<BacktestingPageProps> = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedPreset, setSelectedPreset] = useState<'NIFTY_1D_120' | 'NIFTY_15M_90'>('NIFTY_1D_120');
  const [dataset, setDataset] = useState<ParsedHistoricalDataset>(() =>
    buildIllustrativeHistoricalDataset('NIFTY_1D_120')
  );

  const [startDate, setStartDate] = useState<string>(dataset.quality.dateRangeStart || '');
  const [endDate, setEndDate] = useState<string>(dataset.quality.dateRangeEnd || '');

  const [strategy, setStrategy] = useState<EducationalStrategyId>('EMA_CROSSOVER');
  const [capital, setCapital] = useState<number>(1000000);
  const [stopLossPct, setStopLossPct] = useState<number>(1.5);
  const [targetPct, setTargetPct] = useState<number>(3.0);
  const [transactionCostBps, setTransactionCostBps] = useState<number>(5);
  const [slippageBps, setSlippageBps] = useState<number>(5);
  const [chartTimeframe, setChartTimeframe] = useState<string>('1d');
  const [volHoverIdx, setVolHoverIdx] = useState<number | null>(null);

  const handleSelectPreset = (preset: 'NIFTY_1D_120' | 'NIFTY_15M_90') => {
    setSelectedPreset(preset);
    const next = buildIllustrativeHistoricalDataset(preset);
    setDataset(next);
    setStartDate(next.quality.dateRangeStart || '');
    setEndDate(next.quality.dateRangeEnd || '');
    setChartTimeframe(preset === 'NIFTY_1D_120' ? '1d' : '15m');
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setDataset({
        bars: [],
        quality: {
          datasetName: file.name,
          provenance: 'USER_UPLOADED_CSV',
          isValid: false,
          totalRows: 0,
          validRows: 0,
          duplicateCount: 0,
          invalidRowCount: 0,
          missingValueCount: 0,
          dateRangeStart: null,
          dateRangeEnd: null,
          errors: ['CSV exceeds maximum 2 MB educational sandbox limit.'],
          warnings: [],
        },
      });
      notificationCenterService.addNotification({
        category: 'HISTORICAL_ANALYSIS',
        severity: 'WARNING',
        title: `Oversized CSV Rejected: ${file.name}`,
        message: 'CSV exceeds maximum 2 MB educational sandbox limit.',
        dedupeKey: `csv-oversized-${file.name}`,
        cooldownMs: 5000,
      });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseAndValidateHistoricalCsv(text, file.name);
      setDataset(parsed);
      if (parsed.quality.dateRangeStart) setStartDate(parsed.quality.dateRangeStart);
      if (parsed.quality.dateRangeEnd) setEndDate(parsed.quality.dateRangeEnd);
      if (parsed.quality.isValid && parsed.quality.validRows > 0) {
        void api.createResearchDataset({
          name: file.name,
          symbol: 'NIFTY',
          timeframe: '1D',
          rowCount: parsed.quality.validRows,
          provenance: parsed.quality.provenance || 'USER_UPLOADED_CSV',
          metadata: {
            totalRows: parsed.quality.totalRows,
            duplicateCount: parsed.quality.duplicateCount,
            dateRangeStart: parsed.quality.dateRangeStart,
            dateRangeEnd: parsed.quality.dateRangeEnd,
          },
          previewBars: parsed.bars.slice(0, 50),
        }).catch(() => {});
      }
      notificationCenterService.addNotification({
        category: 'HISTORICAL_ANALYSIS',
        severity: parsed.quality.isValid ? 'SUCCESS' : 'WARNING',
        title: parsed.quality.isValid ? `Historical CSV Loaded: ${file.name}` : `Invalid CSV Rejected: ${file.name}`,
        message: `${parsed.quality.validRows}/${parsed.quality.totalRows} valid rows (${parsed.quality.duplicateCount} duplicates, ${parsed.quality.invalidRowCount} invalid).`,
        dedupeKey: `csv-${file.name}-${parsed.quality.validRows}`,
        cooldownMs: 5000,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLoadInvalidSample = () => {
    const invalidCsv = [
      'timestamp,open,high,low,close,volume',
      'bad-date,24000,24100,23900,24050,1000',
      '2026-10-01T09:15:00Z,24000,23900,24100,24050,1000',
    ].join('\n');
    const parsed = parseAndValidateHistoricalCsv(invalidCsv, 'invalid_sample_test.csv');
    setDataset(parsed);
    notificationCenterService.addNotification({
      category: 'HISTORICAL_ANALYSIS',
      severity: 'WARNING',
      title: 'Invalid Historical CSV Detected',
      message: 'Validation rejected 2 malformed/out-of-bounds OHLCV rows.',
      dedupeKey: 'invalid-csv-test',
      cooldownMs: 5000,
    });
  };

  const filteredBars = useMemo(() => {
    const sMs = startDate ? Date.parse(`${startDate}T00:00:00.000Z`) : -Infinity;
    const eMs = endDate ? Date.parse(`${endDate}T23:59:59.999Z`) : Infinity;
    return dataset.bars.filter((b) => b.epochMs >= sMs && b.epochMs <= eMs);
  }, [dataset.bars, startDate, endDate]);

  const candles = useMemo(() => toCandles(filteredBars), [filteredBars]);
  const rollingVol = useMemo(() => computeRollingVolatility(filteredBars, 20), [filteredBars]);
  const qualityReport = useMemo(() => analyzeDatasetQuality(dataset), [dataset]);
  const qualityComparison = useMemo(() => compareWithBaselineDataset(qualityReport), [qualityReport]);

  useEffect(() => {
    dataQualityMonitorService.recordReport(qualityReport);
  }, [qualityReport]);

  const config = useMemo(
    () => ({
      strategy,
      initialCapital: capital,
      stopLossPct,
      targetPct,
      transactionCostBps,
      slippageBps,
      startDate,
      endDate,
    }),
    [strategy, capital, stopLossPct, targetPct, transactionCostBps, slippageBps, startDate, endDate]
  );

  const output = useMemo(() => runEducationalBacktest(dataset.bars, config), [dataset.bars, config]);
  const [savedRuns, setSavedRuns] = useState<any[]>([]);
  const [savingRun, setSavingRun] = useState(false);

  React.useEffect(() => {
    api.listResearchBacktests(20, 0).then((res) => {
      if (Array.isArray(res?.items)) setSavedRuns(res.items);
    }).catch(() => {});
  }, []);

  const handleSaveBacktestRun = async () => {
    setSavingRun(true);
    try {
      const saved = await api.saveResearchBacktest({
        strategyName: config.strategy,
        symbol: 'NIFTY',
        timeframe: '1D',
        config,
        metrics: {
          totalReturnPct: output.metrics?.totalReturnPct ?? 0,
          winRatePct: output.metrics?.winRatePct ?? 0,
          maxDrawdownPct: output.metrics?.maxDrawdownPct ?? 0,
          totalTrades: output.trades.length,
        },
        provenance: dataset.quality?.provenance || 'ILLUSTRATIVE_SAMPLE_DATA',
      });
      if (saved?.item) {
        setSavedRuns((prev) => [saved.item, ...prev.filter((r) => r.runId !== saved.item.runId)]);
      }
    } catch {
      // Offline/unauthenticated safe fallback
    } finally {
      setSavingRun(false);
    }
  };

  const handleDeleteBacktestRun = async (runUid: string) => {
    try {
      await api.deleteResearchBacktest(runUid);
      setSavedRuns((prev) => prev.filter((r) => r.runId !== runUid));
    } catch {
      // Offline/unauthenticated safe fallback
    }
  };

  const handleExportReport = () => {
    const md = buildEducationalReportMarkdown(dataset.quality, config, output);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextrade_educational_backtest_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const validVolPoints = rollingVol
    .map((v, i) => (v !== null ? { idx: i, val: v, ts: filteredBars[i]?.timestamp.slice(0, 10) || '' } : null))
    .filter((x): x is { idx: number; val: number; ts: string } => x !== null);
  const maxVol = validVolPoints.length > 0 ? Math.max(...validVolPoints.map((p) => p.val), 1) : 20;
  const minVol = validVolPoints.length > 0 ? Math.min(...validVolPoints.map((p) => p.val), 0) : 0;
  const volSpan = maxVol - minVol || 1;
  const volPolyline = validVolPoints
    .map((p, i) => {
      const x = (i / Math.max(1, validVolPoints.length - 1)) * 500 + 10;
      const y = 105 - ((p.val - minVol) / volSpan) * 85;
      return `${x},${y}`;
    })
    .join(' ');
  const activeVol =
    volHoverIdx !== null && validVolPoints[volHoverIdx]
      ? validVolPoints[volHoverIdx]
      : validVolPoints[validVolPoints.length - 1] || null;

  const maxBucketCount = Math.max(...output.returnDistribution.map((b) => b.count), 1);

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-5 max-w-7xl mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex flex-wrap items-center gap-2">
            <History className="w-5 h-5 text-cyan-400" />
            <span>Historical Data Analysis &amp; Educational Backtesting</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
              READ_ONLY_EDUCATIONAL
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-500/40">
              {dataset.quality.provenance}
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Validate historical OHLCV datasets, inspect rolling volatility, and test educational rules with zero look-ahead bias (Signal T → Open T+1).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveBacktestRun}
            disabled={savingRun}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-medium text-white transition"
          >
            <span>{savingRun ? 'Saving...' : `Save Run (${savedRuns.length} Persisted)`}</span>
          </button>
          <button
            onClick={handleExportReport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Report (.md)</span>
          </button>
        </div>
      </div>

      {/* 1. HISTORICAL DATA MANAGEMENT & QUALITY REPORT */}
      <div className="terminal-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">Historical Dataset &amp; Quality Report</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedPreset}
              onChange={(e) => handleSelectPreset(e.target.value as 'NIFTY_1D_120' | 'NIFTY_15M_90')}
              aria-label="Select historical dataset"
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200"
            >
              <option value="NIFTY_1D_120">NIFTY 50 Illustrative Daily (120 Bars)</option>
              <option value="NIFTY_15M_90">NIFTY 50 Illustrative 15m (90 Bars)</option>
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-xs font-medium text-indigo-200 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV</span>
            </button>

            <button
              type="button"
              onClick={handleLoadInvalidSample}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-mono text-slate-400 hover:text-amber-300 transition"
            >
              Test Invalid CSV
            </button>
          </div>
        </div>

        {/* Dataset Quality Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums text-xs">
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-400 block">VALIDATION STATUS</span>
            <span className={`font-bold flex items-center gap-1 mt-0.5 ${dataset.quality.isValid ? 'text-emerald-400' : 'text-rose-400'}`}>
              {dataset.quality.isValid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              {dataset.quality.isValid ? 'VALID DATASET' : 'INVALID CSV'}
            </span>
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-400 block">VALID / TOTAL ROWS</span>
            <span className="font-bold text-white mt-0.5 block">
              {dataset.quality.validRows} / {dataset.quality.totalRows}
            </span>
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-400 block">DUPLICATES / INVALID</span>
            <span className="font-bold text-amber-300 mt-0.5 block">
              {dataset.quality.duplicateCount} dup · {dataset.quality.invalidRowCount} bad
            </span>
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-400 block">DATE RANGE</span>
            <span className="font-bold text-cyan-300 mt-0.5 block truncate">
              {dataset.quality.dateRangeStart || 'N/A'} → {dataset.quality.dateRangeEnd || 'N/A'}
            </span>
          </div>
        </div>

        {dataset.quality.errors.length > 0 && (
          <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-300 space-y-1">
            {dataset.quality.errors.map((err, i) => (
              <div key={i}>• {err}</div>
            ))}
          </div>
        )}

        {dataset.quality.warnings.length > 0 && (
          <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs text-amber-300 space-y-1">
            {dataset.quality.warnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}
      </div>

      {/* CENTRALIZED DATA QUALITY & ANOMALY ENGINE DASHBOARD */}
      <DataQualityDashboard report={qualityReport} comparison={qualityComparison} />

      {/* DATA QUALITY MONITORING & TRENDS */}
      <DataQualityMonitoringPanel />

      {/* DATA QUALITY INTELLIGENCE & RECOMMENDATIONS */}
      <DataQualityIntelligencePanel report={qualityReport} />

      {/* DATA QUALITY AUTOMATION & WORKFLOW */}
      <DataQualityWorkflowPanel dataset={dataset} report={qualityReport} />

      {/* 2. HISTORICAL ANALYSIS (Date Range, OHLCV Chart & Rolling Volatility) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div className="terminal-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">Historical Price &amp; Volume Analysis</span>
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <label className="text-slate-400 text-[10px]">From</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-200"
              />
              <label className="text-slate-400 text-[10px]">To</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-200"
              />
            </div>
          </div>

          <FinancialChart
            candles={candles}
            symbol={dataset.quality.datasetName}
            timeframe={chartTimeframe}
            onTimeframeChange={setChartTimeframe}
            height={360}
          />
        </div>

        {/* Rolling Volatility Visualization */}
        <div className="lg:col-span-4 terminal-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white">Historical Volatility (20-Bar)</h3>
            </div>
            <span className="text-[10px] font-mono text-purple-300">Annualized %</span>
          </div>

          {validVolPoints.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs font-mono text-slate-400">
              Need at least 21 valid bars for 20-bar volatility.
            </div>
          ) : (
            <>
              <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-400">{activeVol?.ts}</span>
                <span className="text-purple-300 font-bold">{activeVol?.val.toFixed(2)}%</span>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2">
                <svg
                  viewBox="0 0 520 120"
                  className="w-full h-36 overflow-visible"
                  onMouseLeave={() => setVolHoverIdx(null)}
                >
                  <polyline fill="none" stroke="#A855F7" strokeWidth="2.2" points={volPolyline} />
                  {validVolPoints.map((p, i) => {
                    const cx = (i / Math.max(1, validVolPoints.length - 1)) * 500 + 10;
                    const cy = 105 - ((p.val - minVol) / volSpan) * 85;
                    return (
                      <g key={p.ts + i} onMouseEnter={() => setVolHoverIdx(i)} className="cursor-crosshair">
                        <rect x={cx - 8} y={0} width={16} height={120} fill="transparent" />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={volHoverIdx === i ? 4 : 1.8}
                          fill={volHoverIdx === i ? '#38BDF8' : '#A855F7'}
                        />
                      </g>
                    );
                  })}
                </svg>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-1">
                  <span>Min: {minVol.toFixed(2)}%</span>
                  <span>Max: {maxVol.toFixed(2)}%</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3. EDUCATIONAL BACKTESTING SANDBOX CONFIGURATION */}
      <div className="terminal-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">Educational Strategy Sandbox</h2>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-bold">
            NO LOOK-AHEAD BIAS: SIGNAL T → OPEN T+1 FILL
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
          <div>
            <label className="block text-slate-400 text-[10px] mb-1">RULE</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as EducationalStrategyId)}
              aria-label="Strategy rule"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-100"
            >
              <option value="EMA_CROSSOVER">EMA 9/20 Crossover</option>
              <option value="RSI_MEAN_REVERSION">RSI(14) Mean Reversion</option>
              <option value="BREAKOUT_20D">20-Bar High Breakout</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 text-[10px] mb-1">CAPITAL (₹)</label>
            <input
              type="number"
              value={capital}
              onChange={(e) => setCapital(Number(e.target.value) || 1000000)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-[10px] mb-1">STOP LOSS (%)</label>
            <input
              type="number"
              step="0.1"
              value={stopLossPct}
              onChange={(e) => setStopLossPct(Number(e.target.value) || 1.5)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-[10px] mb-1">TARGET (%)</label>
            <input
              type="number"
              step="0.1"
              value={targetPct}
              onChange={(e) => setTargetPct(Number(e.target.value) || 3.0)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-[10px] mb-1">COST (BPS)</label>
            <input
              type="number"
              min="0"
              value={transactionCostBps}
              onChange={(e) => setTransactionCostBps(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-[10px] mb-1">SLIPPAGE (BPS)</label>
            <input
              type="number"
              min="0"
              value={slippageBps}
              onChange={(e) => setSlippageBps(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* 4. RESULTS DASHBOARD (Hypothetical Outcomes) */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="terminal-card p-3">
            <span className="text-[10px] text-slate-400 uppercase block">Hypothetical Return</span>
            <span className={`text-lg font-bold ${output.metrics.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {output.metrics.totalReturnPct >= 0 ? '+' : ''}{output.metrics.totalReturnPct.toFixed(2)}%
            </span>
          </div>
          <div className="terminal-card p-3">
            <span className="text-[10px] text-slate-400 uppercase block">Max Drawdown</span>
            <span className="text-lg font-bold text-amber-400">{output.metrics.maxDrawdownPct.toFixed(2)}%</span>
          </div>
          <div className="terminal-card p-3">
            <span className="text-[10px] text-slate-400 uppercase block">Win Rate</span>
            <span className="text-lg font-bold text-white">{output.metrics.winRatePct.toFixed(1)}%</span>
          </div>
          <div className="terminal-card p-3">
            <span className="text-[10px] text-slate-400 uppercase block">Profit Factor</span>
            <span className="text-lg font-bold text-cyan-400">{output.metrics.profitFactor.toFixed(2)}</span>
          </div>
          <div className="terminal-card p-3">
            <span className="text-[10px] text-slate-400 uppercase block">Costs &amp; Slippage</span>
            <span className="text-lg font-bold text-slate-200">₹{output.metrics.totalCosts.toLocaleString('en-IN')}</span>
          </div>
          <div className="terminal-card p-3">
            <span className="text-[10px] text-slate-400 uppercase block">Hypothetical Trades</span>
            <span className="text-lg font-bold text-white">
              {output.metrics.totalTrades} ({output.metrics.winningTrades}W/{output.metrics.losingTrades}L)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <EquityCurve data={output.equityCurve} height={240} />
          </div>
          <div className="lg:col-span-4 terminal-card p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Hypothetical Return Distribution</h3>
            <div className="flex items-end gap-2 h-28 pt-2">
              {output.returnDistribution.map((b) => (
                <div key={b.label} className="flex-1 flex flex-col items-center justify-end h-full">
                  <span className="text-[10px] font-mono text-slate-300 mb-1">{b.count}</span>
                  <div
                    className="w-full rounded-t bg-cyan-500/80"
                    style={{ height: `${Math.max(10, Math.round((b.count / maxBucketCount) * 100))}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              {output.returnDistribution.map((b) => (
                <span key={b.label}>{b.label}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Trade List */}
        <div className="terminal-card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/90">
            <span className="text-sm font-bold text-white">
              Hypothetical Trade Log ({output.trades.length})
            </span>
            <span className="text-[10px] font-mono text-amber-300">
              HYPOTHETICAL EDUCATIONAL SIMULATION · NOT ACTUAL PERFORMANCE
            </span>
          </div>
          {output.trades.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 font-mono">
              No hypothetical trades triggered for the selected rule and date range.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-64">
              <table className="w-full text-left text-xs font-mono tabular-nums min-w-[640px]">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">ENTRY</th>
                    <th className="p-2.5">EXIT</th>
                    <th className="p-2.5">ENTRY ₹</th>
                    <th className="p-2.5">EXIT ₹</th>
                    <th className="p-2.5">COSTS ₹</th>
                    <th className="p-2.5">NET P&amp;L</th>
                    <th className="p-2.5 text-right">REASON</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {output.trades.map((t) => (
                    <tr key={t.tradeNum} className="hover:bg-slate-800/40">
                      <td className="p-2.5 text-slate-400">{t.tradeNum}</td>
                      <td className="p-2.5">{t.entryTime}</td>
                      <td className="p-2.5">{t.exitTime}</td>
                      <td className="p-2.5">₹{t.entryPrice.toFixed(2)}</td>
                      <td className="p-2.5">₹{t.exitPrice.toFixed(2)}</td>
                      <td className="p-2.5 text-slate-400">₹{t.costs.toFixed(2)}</td>
                      <td className={`p-2.5 font-bold ${t.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {t.netPnl >= 0 ? '+' : ''}₹{t.netPnl.toFixed(2)} ({t.returnPct >= 0 ? '+' : ''}{t.returnPct}%)
                      </td>
                      <td className="p-2.5 text-right text-slate-300">{t.exitReason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Persisted Backtest Runs */}
        {savedRuns.length > 0 && (
          <div className="terminal-card p-4 space-y-2.5 border-slate-800">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>Persisted Educational Backtest Runs ({savedRuns.length})</span>
            </div>
            <div className="divide-y divide-slate-800/70">
              {savedRuns.map((run) => {
                const runId = String(run.runId || run.id || '');
                const ret = run.metrics?.totalReturnPct;
                return (
                  <div key={runId} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{run.strategyName || 'Educational Strategy'}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {run.symbol || 'NIFTY'} · {run.timeframe || '1D'}
                      </span>
                      {typeof ret === 'number' && Number.isFinite(ret) && (
                        <span className={`font-mono font-bold ${ret >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {ret >= 0 ? '+' : ''}{ret.toFixed(2)}%
                        </span>
                      )}
                    </div>
                    {runId && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBacktestRun(runId)}
                        className="px-2 py-1 rounded bg-rose-950/50 border border-rose-500/30 text-[11px] font-mono text-rose-300 hover:bg-rose-900/60 transition"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Limitations Card */}
        <div className="terminal-card p-4 space-y-2 border-amber-500/30">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Info className="w-4 h-4 shrink-0" />
            <span>Limitations &amp; Educational Scope</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
            {output.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
