'use client';

import React from 'react';

interface MatchPoint {
  label: string;
  value: number;
  subValue?: string | number;
}

/**
 * Clean, lightweight SVG Bar Chart for Runs or Wickets by match
 */
export function MetricBarChart({
  title,
  data,
  unit = '',
  color = '#3b82f6',
}: {
  title: string;
  data: MatchPoint[];
  unit?: string;
  color?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm font-medium">No match performance data available</p>
      </div>
    );
  }

  const maxValue = Math.max(...data.map((d) => d.value), 10);

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">{title}</h3>
        <span className="text-xs text-slate-400">Past {data.length} matches</span>
      </div>

      <div className="flex items-end gap-3 h-44 pt-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        {data.map((item, idx) => {
          const barHeightPercent = Math.max((item.value / maxValue) * 100, 4);
          return (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 group relative">
              {/* Tooltip on Hover */}
              <div className="absolute -top-9 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[11px] py-1 px-2 rounded-md whitespace-nowrap z-10 pointer-events-none shadow-md">
                {item.value} {unit} {item.subValue ? `(${item.subValue})` : ''}
              </div>

              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {item.value}
              </span>

              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-t-md h-32 flex items-end">
                <div
                  className="w-full rounded-t-md transition-all duration-300 group-hover:brightness-110"
                  style={{
                    height: `${barHeightPercent}%`,
                    backgroundColor: color,
                  }}
                />
              </div>

              <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-16">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Smooth SVG Line Trend Chart for Strike Rate or Economy
 */
export function TrendLineChart({
  title,
  data,
  unit = '',
  lineColor = '#10b981',
  fillColor = 'rgba(16, 185, 129, 0.1)',
}: {
  title: string;
  data: MatchPoint[];
  unit?: string;
  lineColor?: string;
  fillColor?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm font-medium">No trend data available</p>
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values, 10);
  const minVal = Math.min(...values, 0);
  const range = maxVal - minVal || 1;

  const width = 400;
  const height = 140;
  const paddingX = 25;
  const paddingY = 20;

  const points = data.map((d, i) => {
    const x = paddingX + (i / Math.max(data.length - 1, 1)) * (width - 2 * paddingX);
    const y = height - paddingY - ((d.value - minVal) / range) * (height - 2 * paddingY);
    return { x, y, value: d.value, label: d.label };
  });

  const pathD = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">{title}</h3>
        <span className="text-xs text-slate-400">Trend across innings</span>
      </div>

      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
          {/* Fill Area */}
          <path d={areaD} fill={fillColor} />
          {/* Trend Line */}
          <path d={pathD} fill="none" stroke={lineColor} strokeWidth="3" strokeLinecap="round" />

          {/* Dots */}
          {points.map((p, idx) => (
            <g key={idx} className="group">
              <circle
                cx={p.x}
                cy={p.y}
                r="4"
                fill="#ffffff"
                stroke={lineColor}
                strokeWidth="2.5"
                className="cursor-pointer transition-transform group-hover:scale-125"
              />
              <text
                x={p.x}
                y={p.y - 8}
                textAnchor="middle"
                fontSize="10"
                fontWeight="bold"
                className="fill-slate-700 dark:fill-slate-300"
              >
                {p.value}{unit ? `${unit}` : ''}
              </text>
              <text
                x={p.x}
                y={height - 2}
                textAnchor="middle"
                fontSize="9"
                className="fill-slate-400"
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/**
 * SVG Donut Breakdown for Boundary & Run Distribution
 */
export function BoundaryBreakdownDonut({
  singlesRuns,
  twosRuns,
  threesRuns,
  foursRuns,
  sixesRuns,
  dots,
}: {
  singlesRuns: number;
  twosRuns: number;
  threesRuns: number;
  foursRuns: number;
  sixesRuns: number;
  dots: number;
}) {
  const boundaryRuns = foursRuns + sixesRuns;
  const runningRuns = singlesRuns + twosRuns + threesRuns;
  const totalRuns = boundaryRuns + runningRuns;

  if (totalRuns === 0 && dots === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm font-medium">No boundary data available</p>
      </div>
    );
  }

  const boundaryPercent = totalRuns > 0 ? Math.round((boundaryRuns / totalRuns) * 100) : 0;
  const runningPercent = totalRuns > 0 ? 100 - boundaryPercent : 0;

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Run Scoring Source</h3>
        <span className="text-xs text-slate-400">Boundaries vs Running</span>
      </div>

      <div className="grid grid-cols-2 gap-4 items-center">
        {/* Visual Progress Bar Breakdown */}
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-amber-600 dark:text-amber-400">Boundaries (4s & 6s)</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{boundaryRuns} runs ({boundaryPercent}%)</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div className="bg-amber-500 h-full rounded-full transition-all" style={{ width: `${boundaryPercent}%` }} />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-emerald-600 dark:text-emerald-400">Running (1s, 2s, 3s)</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{runningRuns} runs ({runningPercent}%)</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${runningPercent}%` }} />
            </div>
          </div>
        </div>

        {/* Detailed Stats Grid */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] text-slate-500">Fours</p>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">{foursRuns / 4}</p>
            <p className="text-[10px] text-slate-400">{foursRuns} runs</p>
          </div>
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] text-slate-500">Sixes</p>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">{sixesRuns / 6}</p>
            <p className="text-[10px] text-slate-400">{sixesRuns} runs</p>
          </div>
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] text-slate-500">Singles</p>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">{singlesRuns}</p>
          </div>
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] text-slate-500">Dots Faced</p>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">{dots}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
