import React, { useMemo, useState } from 'react';
import { Sliders, Info, AlertCircle } from 'lucide-react';
import type { HistoricalBar } from '../../lib/historicalBacktest';
import {
  analyzeTechnicalIndicatorResearch,
  type IndicatorId,
} from '../../services/research/technicalIndicatorResearchService';

interface IndicatorResearchPanelProps {
  bars: HistoricalBar[];
  datasetName: string;
  provenance: 'ILLUSTRATIVE_SAMPLE_DATA' | 'USER_UPLOADED_CSV';
}

const INDICATOR_TABS: Array<{ id: IndicatorId; shortLabel: string }> = [
  { id: 'SMA', shortLabel: 'SMA (20, 50)' },
  { id: 'EMA', shortLabel: 'EMA (20, 50)' },
  { id: 'RSI', shortLabel: 'RSI (14)' },
  { id: 'MACD', shortLabel: 'MACD (12, 26, 9)' },
  { id: 'BOLLINGER', shortLabel: 'Bollinger (20, 2)' },
  { id: 'ATR', shortLabel: 'ATR (14)' },
];

function buildPolyline(
  values: Array<number | null>,
  width: number,
  height: number,
  minVal: number,
  maxVal: number
): string {
  const n = values.length;
  if (n < 2) return '';
  const span = maxVal - minVal || 1;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const v = values[i];
    if (v === null || !Number.isFinite(v)) continue;
    const x = (i / (n - 1)) * width;
    const y = height - ((v - minVal) / span) * (height - 16) - 8;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export const IndicatorResearchPanel: React.FC<IndicatorResearchPanelProps> = ({
  bars,
  datasetName,
  provenance,
}) => {
  const [selectedId, setSelectedId] = useState<IndicatorId>('SMA');

  const report = useMemo(
    () => analyzeTechnicalIndicatorResearch(bars, datasetName, provenance),
    [bars, datasetName, provenance]
  );

  const meta = report.indicators[selectedId];
  const isOverlay = selectedId === 'SMA' || selectedId === 'EMA' || selectedId === 'BOLLINGER';

  const chartGeometry = useMemo(() => {
    const s = report.series;
    if (s.length < 2) return null;
    const W = 680;
    const H = 180;

    const closes = s.map((p) => p.close);
    const overlayVals: number[] = [...closes];
    if (selectedId === 'SMA') {
      s.forEach((p) => {
        if (p.sma20 !== null) overlayVals.push(p.sma20);
        if (p.sma50 !== null) overlayVals.push(p.sma50);
      });
    } else if (selectedId === 'EMA') {
      s.forEach((p) => {
        if (p.ema20 !== null) overlayVals.push(p.ema20);
        if (p.ema50 !== null) overlayVals.push(p.ema50);
      });
    } else if (selectedId === 'BOLLINGER') {
      s.forEach((p) => {
        if (p.bbUpper !== null) overlayVals.push(p.bbUpper);
        if (p.bbLower !== null) overlayVals.push(p.bbLower);
      });
    }
    const pMin = Math.min(...overlayVals);
    const pMax = Math.max(...overlayVals);

    const primarySeries =
      selectedId === 'SMA'
        ? s.map((p) => p.sma20)
        : selectedId === 'EMA'
        ? s.map((p) => p.ema20)
        : selectedId === 'BOLLINGER'
        ? s.map((p) => p.bbUpper)
        : selectedId === 'RSI'
        ? s.map((p) => p.rsi14)
        : selectedId === 'MACD'
        ? s.map((p) => p.macdLine)
        : s.map((p) => p.atr14);

    const secondarySeries =
      selectedId === 'SMA'
        ? s.map((p) => p.sma50)
        : selectedId === 'EMA'
        ? s.map((p) => p.ema50)
        : selectedId === 'BOLLINGER'
        ? s.map((p) => p.bbLower)
        : selectedId === 'MACD'
        ? s.map((p) => p.macdSignal)
        : [];

    const oscVals = [...primarySeries, ...secondarySeries].filter(
      (v): v is number => v !== null && Number.isFinite(v)
    );
    const oMin = selectedId === 'RSI' ? 0 : oscVals.length > 0 ? Math.min(...oscVals) : 0;
    const oMax = selectedId === 'RSI' ? 100 : oscVals.length > 0 ? Math.max(...oscVals) : 1;

    return {
      W,
      H,
      pMin,
      pMax,
      oMin,
      oMax,
      closeLine: buildPolyline(closes, W, H, pMin, pMax),
      overlay1: isOverlay ? buildPolyline(primarySeries, W, H, pMin, pMax) : '',
      overlay2: isOverlay ? buildPolyline(secondarySeries, W, H, pMin, pMax) : '',
      overlayMid:
        selectedId === 'BOLLINGER'
          ? buildPolyline(
              s.map((p) => p.bbMiddle),
              W,
              H,
              pMin,
              pMax
            )
          : '',
      osc1: !isOverlay ? buildPolyline(primarySeries, W, 110, oMin, oMax) : '',
      osc2:
        !isOverlay && secondarySeries.length > 0
          ? buildPolyline(secondarySeries, W, 110, oMin, oMax)
          : '',
    };
  }, [report.series, selectedId, isOverlay]);

  return (
    <div className="space-y-4">
      {/* Selector & Provenance Header */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              Technical Indicator Research Engine
            </h4>
            <p className="text-xs text-slate-400">
              {report.dateRangeLabel} · {report.validInputBars} valid bars (skipped {report.skippedInvalidBars}) ·{' '}
              <span className="font-mono text-cyan-300">{report.provenance}</span>
            </p>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
            NO BUY/SELL SIGNALS · READ-ONLY
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {INDICATOR_TABS.map((tab) => {
            const active = selectedId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedId(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/50'
                    : 'bg-slate-950/60 text-slate-300 border-slate-800 hover:bg-slate-800'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Indicator & Price Chart */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-white">{meta.name}</span>
          <span className="font-mono text-cyan-300">{meta.latestSummary}</span>
        </div>

        {!chartGeometry ? (
          <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
            Insufficient valid historical bars in the selected date range to chart indicator series.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 mb-1">
                <span>
                  Close Price ({chartGeometry.pMin.toFixed(2)} – {chartGeometry.pMax.toFixed(2)})
                </span>
                <span className="font-mono">
                  {isOverlay ? 'Price + Indicator Overlay' : 'Historical Close Reference'}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${chartGeometry.W} ${chartGeometry.H}`}
                className="w-full h-40 overflow-visible"
              >
                <polyline
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                  points={chartGeometry.closeLine}
                />
                {chartGeometry.overlayMid && (
                  <polyline
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                    points={chartGeometry.overlayMid}
                  />
                )}
                {chartGeometry.overlay1 && (
                  <polyline
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="1.8"
                    points={chartGeometry.overlay1}
                  />
                )}
                {chartGeometry.overlay2 && (
                  <polyline
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="1.8"
                    points={chartGeometry.overlay2}
                  />
                )}
              </svg>
            </div>

            {!isOverlay && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
                <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 mb-1">
                  <span>
                    {meta.name} ({chartGeometry.oMin.toFixed(2)} – {chartGeometry.oMax.toFixed(2)})
                  </span>
                  <span className="font-mono">
                    Valid Points: {meta.validPoints} (Req: {meta.requiredBars} bars)
                  </span>
                </div>
                {meta.validPoints === 0 ? (
                  <div className="py-4 text-center text-xs text-amber-300">
                    Insufficient history in selected range: requires at least {meta.requiredBars} valid bars.
                  </div>
                ) : (
                  <svg viewBox={`0 0 ${chartGeometry.W} 110`} className="w-full h-24 overflow-visible">
                    {chartGeometry.osc1 && (
                      <polyline
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="1.8"
                        points={chartGeometry.osc1}
                      />
                    )}
                    {chartGeometry.osc2 && (
                      <polyline
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="1.5"
                        points={chartGeometry.osc2}
                      />
                    )}
                  </svg>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Indicator Methodology, Interpretation & Limitations */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1">
            <span className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
              Calculation Methodology &amp; Data Requirements
            </span>
            <p className="text-slate-200">{meta.methodology}</p>
            <p className="text-[11px] text-slate-400">
              Parameters: {meta.parameters} · Min Bars: {meta.requiredBars} · Valid Points: {meta.validPoints}
            </p>
            <p className="text-[11px] text-slate-400">{meta.missingDataHandling}</p>
          </div>

          <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-lg p-3 space-y-1">
            <span className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider flex items-center gap-1">
              <Info className="w-3.5 h-3.5" />
              Educational Interpretation (Descriptive Only)
            </span>
            <p className="text-slate-200">{meta.educationalInterpretation}</p>
          </div>
        </div>

        <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 flex items-start gap-2 text-slate-400">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-amber-300">Limitations: </span>
            <span>{meta.limitations}</span>
          </div>
        </div>
      </div>

      {/* All 6 Indicators Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        {INDICATOR_TABS.map((t) => {
          const item = report.indicators[t.id];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`text-left rounded-xl border p-3 transition-colors ${
                selectedId === t.id
                  ? 'border-cyan-500/50 bg-cyan-950/20'
                  : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">{t.shortLabel}</span>
                <span className="text-[10px] font-mono text-slate-400">
                  {item.validPoints} pts
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-cyan-300 truncate">
                {item.latestSummary}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
