import React from 'react';

interface EquityCurveProps {
  data: Array<{ time: string; equity: number; drawdown: number }>;
  height?: number;
}

export const EquityCurve: React.FC<EquityCurveProps> = ({ data, height = 240 }) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center bg-background border border-background-border rounded text-xs text-terminal-dim font-mono">
        No equity curve data available. Run a backtest or execute paper trades.
      </div>
    );
  }

  const width = 800;
  const paddingY = 20;
  const paddingRight = 60;
  const plotWidth = width - paddingRight;
  const plotHeight = height - paddingY * 2;

  let minEq = Infinity;
  let maxEq = -Infinity;

  data.forEach(d => {
    if (d.equity < minEq) minEq = d.equity;
    if (d.equity > maxEq) maxEq = d.equity;
  });

  const range = maxEq - minEq || 1000;
  const getY = (val: number) => {
    return height - paddingY - ((val - minEq) / range) * plotHeight;
  };

  const points = data.map((d, i) => {
    const x = (i / (data.length - 1 || 1)) * plotWidth;
    const y = getY(d.equity);
    return `${x},${y}`;
  }).join(' ');

  const areaPoints = `0,${height - paddingY} ${points} ${plotWidth},${height - paddingY}`;

  return (
    <div className="w-full bg-background-card border border-background-border rounded p-3 overflow-hidden">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-mono font-bold text-terminal-muted">PORTFOLIO EQUITY TRAJECTORY (₹)</span>
        <div className="flex items-center space-x-3 text-xs font-mono">
          <span className="text-terminal-dim">Low: ₹{minEq.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
          <span className="text-brand font-bold">Peak: ₹{maxEq.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" style={{ maxHeight: `${height}px` }}>
        {/* Shaded Area */}
        <polygon points={areaPoints} fill="rgba(16, 185, 129, 0.12)" />

        {/* Equity Line */}
        <polyline fill="none" stroke="#10B981" strokeWidth="2" points={points} />

        {/* Labels on right */}
        <text x={plotWidth + 8} y={getY(maxEq) + 4} fill="#10B981" fontSize="10" fontFamily="monospace">
          ₹{(maxEq / 100000).toFixed(2)}L
        </text>
        <text x={plotWidth + 8} y={getY(minEq) + 4} fill="#EF4444" fontSize="10" fontFamily="monospace">
          ₹{(minEq / 100000).toFixed(2)}L
        </text>
      </svg>
    </div>
  );
};
