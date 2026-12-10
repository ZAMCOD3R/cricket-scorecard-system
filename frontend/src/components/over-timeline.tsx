'use client';

import React, { useState } from 'react';
import { resolvePlayerName } from '@/lib/player-resolver';

export interface BallEventItem {
  sequenceNumber: number;
  runsBatter: number;
  runsExtra: number;
  deliveryType: string;
  extraType?: string | null;
  isWicket: boolean;
  bowlerId?: string;
  strikerId?: string;
}

export interface OverGroup {
  overIndex: number; // 1-based over number
  bowlerId?: string;
  bowlerName: string;
  balls: BallEventItem[];
  legalBallCount: number;
  totalRuns: number;
  wicketsCount: number;
  isComplete: boolean;
}

interface OverTimelineProps {
  ballEvents: BallEventItem[];
  playerNames?: Record<string, string>;
  currentBowlerId?: string;
  isDarkMode?: boolean;
}

/**
 * Group ball events into cricket legal overs (6 legal deliveries per over).
 * Wides and No-Balls do not increment legal delivery count.
 */
export function groupEventsIntoOvers(
  events: BallEventItem[],
  playerNames?: Record<string, string>,
  currentBowlerId?: string
): OverGroup[] {
  if (!events || events.length === 0) return [];

  const overs: OverGroup[] = [];
  let currentOverIndex = 1;
  let currentBalls: BallEventItem[] = [];
  let currentLegalCount = 0;
  let currentRuns = 0;
  let currentWickets = 0;
  let currentBowler = currentBowlerId;

  for (const event of events) {
    if (event.bowlerId) {
      currentBowler = event.bowlerId;
    }

    currentBalls.push(event);
    const runsOnBall = (event.runsBatter || 0) + (event.runsExtra || 0);
    currentRuns += runsOnBall;
    if (event.isWicket) currentWickets += 1;

    const isLegal = event.deliveryType === 'LEGAL' || event.extraType === 'BYE' || event.extraType === 'LEG_BYE';
    if (isLegal) {
      currentLegalCount += 1;
    }

    if (currentLegalCount === 6) {
      overs.push({
        overIndex: currentOverIndex,
        bowlerId: currentBowler,
        bowlerName: resolvePlayerName(currentBowler, playerNames),
        balls: currentBalls,
        legalBallCount: 6,
        totalRuns: currentRuns,
        wicketsCount: currentWickets,
        isComplete: true,
      });

      currentOverIndex += 1;
      currentBalls = [];
      currentLegalCount = 0;
      currentRuns = 0;
      currentWickets = 0;
    }
  }

  // Active ongoing over (has uncompleted balls or < 6 legal balls)
  if (currentBalls.length > 0) {
    overs.push({
      overIndex: currentOverIndex,
      bowlerId: currentBowler || currentBowlerId,
      bowlerName: resolvePlayerName(currentBowler || currentBowlerId, playerNames),
      balls: currentBalls,
      legalBallCount: currentLegalCount,
      totalRuns: currentRuns,
      wicketsCount: currentWickets,
      isComplete: false,
    });
  }

  return overs;
}

export function formatDeliveryChip(
  ball: BallEventItem,
  isDarkMode = false
): { label: string; ariaLabel: string; styleClass: string } {
  const totalRuns = ball.runsBatter + ball.runsExtra;

  if (ball.isWicket) {
    const label = ball.runsBatter > 0 ? `W+${ball.runsBatter}` : 'W';
    return {
      label,
      ariaLabel: `Wicket taken, ${totalRuns} runs`,
      styleClass:
        'bg-gradient-to-tr from-rose-700 via-red-600 to-rose-500 text-white font-black shadow-[0_0_14px_rgba(244,63,94,0.45)] ring-1 ring-rose-300/50 hover:scale-115 transition-transform duration-200 cursor-default animate-pulse-dot',
    };
  }

  if (ball.deliveryType === 'WIDE' || ball.extraType === 'WIDE') {
    const label = ball.runsExtra > 1 ? `${ball.runsExtra}Wd` : 'Wd';
    return {
      label,
      ariaLabel: `Wide ball, ${totalRuns} extra runs`,
      styleClass:
        'bg-gradient-to-tr from-sky-600 to-blue-500 text-white font-bold shadow-[0_0_10px_rgba(14,165,233,0.35)] ring-1 ring-sky-300/40 hover:scale-115 transition-transform duration-200 cursor-default',
    };
  }

  if (ball.deliveryType === 'NO_BALL' || ball.extraType === 'NO_BALL') {
    const label = ball.runsBatter > 0 ? `${ball.runsBatter}Nb` : 'Nb';
    return {
      label,
      ariaLabel: `No ball, ${totalRuns} total runs`,
      styleClass:
        'bg-gradient-to-tr from-amber-600 to-orange-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(245,158,11,0.35)] ring-1 ring-amber-300/40 hover:scale-115 transition-transform duration-200 cursor-default',
    };
  }

  if (ball.extraType === 'BYE') {
    const label = totalRuns > 1 ? `${totalRuns}B` : 'B';
    return {
      label,
      ariaLabel: `Bye, ${totalRuns} runs`,
      styleClass: isDarkMode
        ? 'bg-slate-800 text-slate-300 font-bold border border-slate-700 hover:scale-110 transition-transform'
        : 'bg-slate-200 text-slate-800 font-bold border border-slate-300 hover:scale-110 transition-transform',
    };
  }

  if (ball.extraType === 'LEG_BYE') {
    const label = totalRuns > 1 ? `${totalRuns}Lb` : 'Lb';
    return {
      label,
      ariaLabel: `Leg bye, ${totalRuns} runs`,
      styleClass: isDarkMode
        ? 'bg-slate-800 text-slate-300 font-bold border border-slate-700 hover:scale-110 transition-transform'
        : 'bg-slate-200 text-slate-800 font-bold border border-slate-300 hover:scale-110 transition-transform',
    };
  }

  if (ball.runsBatter === 6) {
    return {
      label: '6',
      ariaLabel: 'Six scored',
      styleClass:
        'bg-gradient-to-tr from-purple-700 via-indigo-600 to-purple-500 text-white font-black shadow-[0_0_14px_rgba(147,51,234,0.45)] ring-1 ring-purple-300/40 hover:scale-115 transition-transform duration-200 cursor-default',
    };
  }

  if (ball.runsBatter === 4) {
    return {
      label: '4',
      ariaLabel: 'Four boundary scored',
      styleClass:
        'bg-gradient-to-tr from-amber-600 via-amber-500 to-yellow-400 text-slate-950 font-black shadow-[0_0_14px_rgba(245,158,11,0.45)] ring-1 ring-amber-200/50 hover:scale-115 transition-transform duration-200 cursor-default',
    };
  }

  if (ball.runsBatter === 0) {
    return {
      label: '0',
      ariaLabel: 'Dot ball',
      styleClass: isDarkMode
        ? 'bg-slate-850/80 text-slate-400 font-bold border border-slate-700/60 hover:scale-110 transition-transform'
        : 'bg-slate-100 text-slate-500 font-bold border border-slate-200 hover:scale-110 transition-transform',
    };
  }

  return {
    label: `${ball.runsBatter}`,
    ariaLabel: `${ball.runsBatter} run${ball.runsBatter === 1 ? '' : 's'}`,
    styleClass: isDarkMode
      ? 'bg-slate-800 text-slate-100 border border-slate-700 font-bold hover:scale-110 transition-transform shadow-2xs'
      : 'bg-slate-100 text-slate-800 border border-slate-200 font-bold hover:scale-110 transition-transform',
  };
}

export const OverTimeline: React.FC<OverTimelineProps> = ({
  ballEvents,
  playerNames,
  currentBowlerId,
  isDarkMode = false,
}) => {
  const [showAllOvers, setShowAllOvers] = useState(false);
  const overs = groupEventsIntoOvers(ballEvents, playerNames, currentBowlerId);

  if (overs.length === 0) {
    return (
      <div
        className={`py-6 text-center rounded-xl border border-dashed ${
          isDarkMode ? 'border-slate-800 text-slate-500' : 'border-slate-200 text-slate-500'
        }`}
      >
        <p className="text-xs font-medium">
          No deliveries recorded yet in this innings.
        </p>
      </div>
    );
  }

  const visibleOvers = showAllOvers ? overs : overs.slice(-3);
  const hiddenCount = overs.length - visibleOvers.length;

  return (
    <div className="space-y-3">
      {hiddenCount > 0 && !showAllOvers && (
        <button
          type="button"
          onClick={() => setShowAllOvers(true)}
          className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 transition-colors"
        >
          <span>View earlier overs ({hiddenCount} hidden)</span>
        </button>
      )}

      {showAllOvers && overs.length > 3 && (
        <button
          type="button"
          onClick={() => setShowAllOvers(false)}
          className={`text-xs font-semibold flex items-center gap-1 transition-colors ${
            isDarkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <span>Show recent overs only</span>
        </button>
      )}

      <div className="space-y-2.5">
        {visibleOvers.map((over) => {
          const isLatest = over.overIndex === overs[overs.length - 1].overIndex;
          return (
            <div
              key={over.overIndex}
              className={`p-4 rounded-2xl border transition-all duration-300 ${
                isDarkMode
                  ? isLatest && !over.isComplete
                    ? 'bg-gradient-to-r from-emerald-950/40 via-[#0d1c2d] to-[#0a1523] border-emerald-500/50 shadow-[0_4px_20px_rgba(16,185,129,0.12)]'
                    : 'bg-[#0d1624]/90 border-[#1c2e47] hover:border-slate-700'
                  : isLatest && !over.isComplete
                  ? 'bg-emerald-50/70 border-emerald-400 shadow-sm'
                  : 'bg-white border-slate-200/90'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${
                      isDarkMode ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    Over {over.overIndex}
                  </span>
                  {!over.isComplete && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 uppercase tracking-wider shadow-sm animate-pulse">
                      Active Over
                    </span>
                  )}
                  {over.bowlerName && (
                    <span className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      • {over.bowlerName}
                    </span>
                  )}
                </div>

                <div
                  className={`text-xs font-mono ${
                    isDarkMode ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    {over.totalRuns} runs
                  </span>
                  {over.wicketsCount > 0 && (
                    <span className="text-rose-500 font-bold ml-1">
                      ({over.wicketsCount} {over.wicketsCount === 1 ? 'wicket' : 'wickets'})
                    </span>
                  )}
                </div>
              </div>

              {/* Delivery Chips: Circular badges matching Screenshot 1 & 2 */}
              <div className="flex flex-wrap items-center gap-2">
                {over.balls.map((ball) => {
                  const chip = formatDeliveryChip(ball, isDarkMode);
                  return (
                    <span
                      key={ball.sequenceNumber}
                      aria-label={chip.ariaLabel}
                      title={`Ball #${ball.sequenceNumber}: ${chip.ariaLabel}`}
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs tabular-nums select-none shrink-0 transition-transform hover:scale-110 shadow-xs ${chip.styleClass}`}
                    >
                      {chip.label}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
