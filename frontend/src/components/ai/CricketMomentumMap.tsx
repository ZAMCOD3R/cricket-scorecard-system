'use client';

import React, { useState } from 'react';
import { MomentumMapData, MomentumPhase, OverMetrics } from '@/types/ai';

interface CricketMomentumMapProps {
  data: MomentumMapData | null;
  isLoading?: boolean;
  onSelectPhase?: (phase: MomentumPhase) => void;
  className?: string;
}

export function CricketMomentumMap({
  data,
  isLoading = false,
  onSelectPhase,
  className = '',
}: CricketMomentumMapProps) {
  const [selectedOver, setSelectedOver] = useState<OverMetrics | null>(null);

  if (isLoading) {
    return (
      <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 animate-pulse ${className}`}>
        <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-4" />
        <div className="h-64 bg-slate-100 dark:bg-slate-800/60 rounded-xl mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="h-20 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
          <div className="h-20 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
          <div className="h-20 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
        </div>
      </div>
    );
  }

  if (!data || data.overs.length === 0) {
    return (
      <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center ${className}`}>
        <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        </div>
        <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
          Momentum Map Standby
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          {data?.matchSituation || 'Ball-by-ball momentum and turning points will render as overs are completed.'}
        </p>
      </div>
    );
  }

  const overs = data.overs;
  const maxRuns = Math.max(...overs.map((o) => o.runsScored), 18);
  const chartHeight = 200;
  const chartWidth = Math.max(760, overs.length * 38);
  const leftPadding = 36;
  const rightPadding = 24;
  const topPadding = 30;
  const bottomPadding = 35;
  const usableHeight = chartHeight - topPadding - bottomPadding;
  const usableWidth = chartWidth - leftPadding - rightPadding;
  const stepX = overs.length > 1 ? usableWidth / (overs.length - 1) : usableWidth;

  // Build points for momentum line curve
  const momentumPoints = overs.map((over, idx) => {
    const x = leftPadding + idx * stepX;
    // Momentum score is -100 to +100. Middle y is 0.
    const midY = topPadding + usableHeight / 2;
    const y = midY - (over.momentumScore / 100) * (usableHeight / 2 - 10);
    return { x, y, over };
  });

  const momentumPathD = momentumPoints.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
  }, '');

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden ${className}`}>
      {/* Header bar */}
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cricket Momentum Map
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-medium">
              Innings {data.inningsNumber}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {data.battingTeamName} vs {data.bowlingTeamName} • {data.totalRuns}/{data.totalWickets} ({data.displayOvers} ov)
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-blue-500 inline-block" /> Runs / Over
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-600 text-white flex items-center justify-center text-[8px] font-bold">W</span> Wickets
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-emerald-500 inline-block" /> Momentum Curve
          </span>
        </div>
      </div>

      {/* Interactive SVG Chart Area with horizontal scroll on mobile */}
      <div className="overflow-x-auto p-4 scrollbar-thin">
        <div style={{ minWidth: `${chartWidth}px` }} className="relative select-none">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-auto overflow-visible"
            aria-label="Over-by-over momentum and run chart"
          >
            {/* Background Grid Lines */}
            {[0, 0.5, 1].map((pct, i) => {
              const y = topPadding + pct * usableHeight;
              const runVal = Math.round(maxRuns * (1 - pct));
              return (
                <g key={i}>
                  <line
                    x1={leftPadding}
                    y1={y}
                    x2={chartWidth - rightPadding}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray={pct === 0.5 ? '2,2' : undefined}
                    strokeWidth={pct === 0.5 ? '1.5' : '1'}
                  />
                  <text
                    x={leftPadding - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="text-[10px] fill-slate-400 font-mono"
                  >
                    {runVal}
                  </text>
                </g>
              );
            })}

            {/* Zero Momentum Center Line */}
            <line
              x1={leftPadding}
              y1={topPadding + usableHeight / 2}
              x2={chartWidth - rightPadding}
              y2={topPadding + usableHeight / 2}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="4,4"
              opacity="0.5"
            />

            {/* Over Bars (Runs scored) */}
            {overs.map((over, idx) => {
              const xCenter = leftPadding + idx * stepX;
              const barWidth = Math.min(22, stepX * 0.65);
              const barHeight = Math.max(4, (over.runsScored / maxRuns) * usableHeight);
              const barY = topPadding + usableHeight - barHeight;
              const isSelected = selectedOver?.overNumber === over.overNumber;

              return (
                <g
                  key={over.overNumber}
                  className="cursor-pointer group"
                  onClick={() => setSelectedOver(over)}
                  tabIndex={0}
                  role="button"
                  aria-label={`Over ${over.overNumber}: ${over.runsScored} runs, ${over.wickets} wickets`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setSelectedOver(over);
                    }
                  }}
                >
                  {/* Bar */}
                  <rect
                    x={xCenter - barWidth / 2}
                    y={barY}
                    width={barWidth}
                    height={barHeight}
                    rx="3"
                    className={`transition-colors duration-200 ${
                      isSelected
                        ? 'fill-blue-600 dark:fill-blue-400'
                        : over.wickets > 0
                        ? 'fill-rose-400/80 hover:fill-rose-500'
                        : 'fill-blue-500/80 hover:fill-blue-600'
                    }`}
                  />

                  {/* Over Number label on X-axis */}
                  <text
                    x={xCenter}
                    y={topPadding + usableHeight + 18}
                    textAnchor="middle"
                    className={`text-[10px] font-mono transition-colors ${
                      isSelected
                        ? 'fill-blue-600 font-bold'
                        : 'fill-slate-500 dark:fill-slate-400 group-hover:fill-slate-800'
                    }`}
                  >
                    Ov {over.overNumber}
                  </text>

                  {/* Runs on top of bar */}
                  <text
                    x={xCenter}
                    y={barY - 5}
                    textAnchor="middle"
                    className="text-[10px] font-semibold fill-slate-700 dark:fill-slate-300"
                  >
                    {over.runsScored}
                  </text>

                  {/* Wicket marker */}
                  {over.wickets > 0 && (
                    <g transform={`translate(${xCenter}, ${barY - 18})`}>
                      <circle r="7" className="fill-rose-600 stroke-white stroke-1" />
                      <text
                        textAnchor="middle"
                        dy="2.5"
                        className="text-[8px] font-bold fill-white"
                      >
                        {over.wickets > 1 ? `W${over.wickets}` : 'W'}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Momentum Index Line Overlay */}
            {momentumPoints.length > 1 && (
              <>
                <path
                  d={momentumPathD}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="filter drop-shadow-xs"
                />
                {momentumPoints.map((pt, i) => (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r={selectedOver?.overNumber === pt.over.overNumber ? '5' : '3'}
                    className="fill-emerald-500 stroke-white stroke-1"
                  />
                ))}
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Selected Over Detail Drawer/Bar */}
      {selectedOver && (
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-md bg-blue-600 text-white font-bold text-xs">
              Over {selectedOver.overNumber}
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Bowler: {selectedOver.bowlerName} • {selectedOver.runsScored} Runs • {selectedOver.wickets} Wkt{selectedOver.wickets === 1 ? '' : 's'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Score: {selectedOver.cumulativeRuns}/{selectedOver.cumulativeWickets} • RPO: {selectedOver.runRate} • Momentum: {selectedOver.momentumScore > 0 ? `+${selectedOver.momentumScore}` : selectedOver.momentumScore}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-slate-500 mr-1">Balls:</span>
            {selectedOver.deliveries.map((ball, i) => (
              <span
                key={i}
                className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-semibold ${
                  ball.isWicket
                    ? 'bg-rose-600 text-white'
                    : ball.runsBatter === 4
                    ? 'bg-blue-600 text-white'
                    : ball.runsBatter === 6
                    ? 'bg-amber-500 text-slate-900 font-bold'
                    : ball.runsBatter === 0 && ball.runsExtra === 0
                    ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                }`}
                title={`Ball ${ball.sequenceNumber}: ${ball.strikerName} vs ${ball.bowlerName} (${ball.label})`}
              >
                {ball.label}
              </span>
            ))}
            <button
              onClick={() => setSelectedOver(null)}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-2 p-0.5 rounded transition"
              title="Close"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Highlighted Turning Point & Momentum Phases Section */}
      {data.phases && data.phases.length > 0 && (
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Key Momentum Phases &amp; Turning Points
            </h4>
            <span className="text-xs text-slate-400">Click any phase to inspect details</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.phases.map((phase) => {
              const isBatting = phase.phaseType === 'BATTING_ADVANTAGE';
              const isBowling = phase.phaseType === 'BOWLING_RECOVERY';

              return (
                <div
                  key={phase.phaseId}
                  onClick={() => onSelectPhase?.(phase)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-md ${
                    isBatting
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 hover:border-emerald-400'
                      : isBowling
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 hover:border-rose-400'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-slate-400'
                  }`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      onSelectPhase?.(phase);
                    }
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        isBatting
                          ? 'bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-300'
                          : isBowling
                          ? 'bg-rose-100 dark:bg-rose-900/80 text-rose-800 dark:text-rose-300'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {isBatting ? 'Batting Surge' : isBowling ? 'Bowling Fightback' : 'Consolidation'}
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                      Overs {phase.startOver}–{phase.endOver}
                    </span>
                  </div>

                  <h5 className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-1 mb-1">
                    {phase.title}
                  </h5>

                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {phase.description}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Runs: <strong className="text-slate-700 dark:text-slate-300">{phase.runs}/{phase.wickets}</strong>
                    </span>
                    <span>
                      Rate: <strong className="text-slate-700 dark:text-slate-300">{phase.runRate} RPO</strong>
                    </span>
                    <span className="text-blue-600 dark:text-blue-400 font-medium hover:underline">
                      View details →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
