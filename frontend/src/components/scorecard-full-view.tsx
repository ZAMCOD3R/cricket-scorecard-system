'use client';

import React, { useState } from 'react';
import { OverTimeline, BallEventItem } from '@/components/over-timeline';

export interface ScorecardBattingItem {
  playerId: string;
  playerName: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalType?: string;
  bowlerName?: string | null;
  fielderName?: string | null;
  strikeRate: number;
}

export interface ScorecardBowlingItem {
  playerId: string;
  playerName: string;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
}

export interface ScorecardInningsData {
  inningsId: string;
  inningsNumber: number;
  battingTeam: { id: string; name: string; shortName?: string };
  bowlingTeam: { id: string; name: string; shortName?: string };
  totalRuns: number;
  wicketsCount: number;
  legalBallsCount: number;
  displayOvers: string;
  status: string;
  extras: { total: number; wides: number; noBalls: number; byes: number; legByes: number; penalty?: number };
  batting: ScorecardBattingItem[];
  bowling: ScorecardBowlingItem[];
  fallOfWickets?: Array<{
    wicketNumber: number;
    runs: number;
    overs: string;
    dismissedPlayerName: string;
  }>;
  currentPartnership?: {
    runs: number;
    balls: number;
  } | null;
  completedPartnerships?: Array<{
    runs: number;
    balls: number;
    player1Id?: string;
    player2Id?: string;
  }>;
  ballEvents?: BallEventItem[];
  yetToBat?: Array<{ id: string; name: string; isCaptain?: boolean; isWk?: boolean }>;
}

export interface ScorecardFullViewProps {
  innings: ScorecardInningsData[];
  targetRuns?: number | null;
  chasingTeamName?: string;
  runsRequired?: number | null;
  ballsRemaining?: number | null;
  requiredRunRate?: string | null;
  playerNames?: Record<string, string>;
  defaultInningsNumber?: number;
  showTimeline?: boolean;
  isDarkMode?: boolean;
  onSelectPlayer?: (playerId: string, name: string) => void;
}

export const ScorecardFullView: React.FC<ScorecardFullViewProps> = ({
  innings,
  targetRuns,
  chasingTeamName,
  runsRequired,
  ballsRemaining,
  requiredRunRate,
  playerNames = {},
  defaultInningsNumber,
  showTimeline = true,
  isDarkMode = false,
  onSelectPlayer,
}) => {
  const sortedInnings = [...innings].sort((a, b) => a.inningsNumber - b.inningsNumber);
  const initialActive = defaultInningsNumber
    ? defaultInningsNumber
    : sortedInnings.length > 1
    ? sortedInnings[sortedInnings.length - 1].inningsNumber
    : 1;

  const [activeInningsNumber, setActiveInningsNumber] = useState<number>(initialActive);

  if (sortedInnings.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
        Scorecard not yet available. Play has not begun.
      </div>
    );
  }

  const selectedInnings = sortedInnings.find((i) => i.inningsNumber === activeInningsNumber) || sortedInnings[0];

  // Helper to format short team label e.g. "WICH" or "AUSCH"
  const getTeamShortLabel = (teamName: string, shortName?: string) => {
    if (shortName) return shortName.toUpperCase();
    const parts = teamName.split(' ');
    if (parts.length > 1) {
      return parts.map((p) => p[0]).join('').slice(0, 5).toUpperCase();
    }
    return teamName.slice(0, 4).toUpperCase();
  };

  // Format dismissal text
  const formatDismissal = (b: ScorecardBattingItem) => {
    if (!b.isOut) return 'batting';
    const type = b.dismissalType || 'OUT';
    if (type === 'BOWLED') return `b ${b.bowlerName || 'Bowler'}`;
    if (type === 'CAUGHT') {
      return `c ${b.fielderName || 'Fielder'} b ${b.bowlerName || 'Bowler'}`;
    }
    if (type === 'LBW') return `lbw b ${b.bowlerName || 'Bowler'}`;
    if (type === 'RUN_OUT') return `run out (${b.fielderName || 'Fielder'})`;
    if (type === 'STUMPED') {
      return `st ${b.fielderName || 'Wk'} b ${b.bowlerName || 'Bowler'}`;
    }
    if (type === 'HIT_WICKET') return `hit wicket b ${b.bowlerName || 'Bowler'}`;
    return type.toLowerCase();
  };

  // Calculate Run Rate
  const parts = (selectedInnings.displayOvers || '0.0').split('.');
  const oversComp = parseInt(parts[0], 10) || 0;
  const remBalls = parseInt(parts[1], 10) || 0;
  const totalOversDec = oversComp + remBalls / 6;
  const runRate = totalOversDec > 0 ? (selectedInnings.totalRuns / totalOversDec).toFixed(2) : '0.00';

  return (
    <div className="space-y-4 font-sans text-slate-900 dark:text-slate-100 antialiased">
      {/* 1. Match Won / Chasing Equation Banner */}
      {targetRuns !== undefined && targetRuns !== null && runsRequired !== undefined && runsRequired !== null && (
        runsRequired <= 0 ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-black text-sm">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="tracking-wide">MATCH WON</span>
          </div>
        ) : (
          <div className="text-red-600 dark:text-red-500 font-bold text-sm sm:text-base flex items-center gap-2">
            <span>
              {chasingTeamName || 'Chasing Team'} need {runsRequired} runs
              {ballsRemaining !== undefined && ballsRemaining !== null && ballsRemaining > 0
                ? ` in ${ballsRemaining} balls`
                : ''}
            </span>
            {requiredRunRate && requiredRunRate !== 'N/A' && (
              <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">
                (RRR: {requiredRunRate})
              </span>
            )}
          </div>
        )
      )}

      {/* 2. Innings Switcher Pills (Matching Screenshot 2) */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {sortedInnings.map((inn) => {
          const isActive = inn.inningsNumber === activeInningsNumber;
          const shortTeam = getTeamShortLabel(inn.battingTeam.name, inn.battingTeam.shortName);
          const innSuffix = inn.inningsNumber === 1 ? '1st Inn' : '2nd Inn';

          return (
            <button
              key={inn.inningsId}
              type="button"
              onClick={() => setActiveInningsNumber(inn.inningsNumber)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all shadow-2xs ${
                isActive
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {shortTeam} ({innSuffix})
            </button>
          );
        })}
      </div>

      {/* 3. Green Banner Header (Matching Screenshot 2) */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
        <div className="bg-emerald-700 text-white px-4 py-2.5 flex items-center justify-between font-bold text-sm sm:text-base">
          <span>{selectedInnings.battingTeam.name}</span>
          <span className="font-mono tabular-nums">
            {selectedInnings.totalRuns}-{selectedInnings.wicketsCount} ({selectedInnings.displayOvers} Ov)
          </span>
        </div>

        {/* 4. Full Batting Table (Matching Screenshot 2) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-bold">
                <th className="py-2.5 px-3 sm:px-4">Batter</th>
                <th className="py-2.5 px-2 text-right">R</th>
                <th className="py-2.5 px-2 text-right">B</th>
                <th className="py-2.5 px-2 text-right">4s</th>
                <th className="py-2.5 px-2 text-right">6s</th>
                <th className="py-2.5 px-3 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {selectedInnings.batting.map((batter) => {
                const dismissal = formatDismissal(batter);
                return (
                  <tr
                    key={batter.playerId}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 sm:px-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
                        <span
                          onClick={() => onSelectPlayer?.(batter.playerId, batter.playerName)}
                          className={`font-medium text-sky-600 dark:text-sky-400 hover:underline ${
                            onSelectPlayer ? 'cursor-pointer flex items-center' : ''
                          }`}
                        >
                          {batter.playerName}
                        </span>
                        <span className="text-[11px] text-slate-400 font-normal">
                          {dismissal}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      {batter.runs}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      {batter.ballsFaced}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      {batter.fours}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      {batter.sixes}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      {batter.strikeRate?.toFixed(2) || '0.00'}
                    </td>
                  </tr>
                );
              })}

              {/* Extras Row (Matching Screenshot 2) */}
              <tr className="bg-slate-50/60 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 font-medium">
                <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800 dark:text-slate-200">
                  Extras
                </td>
                <td colSpan={5} className="py-2.5 px-3 text-left font-mono text-slate-700 dark:text-slate-300">
                  <strong className="font-bold mr-1 text-slate-900 dark:text-white">
                    {selectedInnings.extras.total}
                  </strong>
                  <span className="text-xs text-slate-500">
                    (b {selectedInnings.extras.byes}, lb {selectedInnings.extras.legByes}, w {selectedInnings.extras.wides}, nb {selectedInnings.extras.noBalls}, p {selectedInnings.extras.penalty || 0})
                  </span>
                </td>
              </tr>

              {/* Total Row (Matching Screenshot 2) */}
              <tr className="bg-slate-50/90 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 font-bold">
                <td className="py-2.5 px-3 sm:px-4 text-slate-900 dark:text-white">
                  Total
                </td>
                <td colSpan={5} className="py-2.5 px-3 text-left font-mono tabular-nums text-slate-900 dark:text-white">
                  <strong>
                    {selectedInnings.totalRuns}-{selectedInnings.wicketsCount}
                  </strong>{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    ({selectedInnings.displayOvers} Overs, RR: {runRate})
                  </span>
                </td>
              </tr>

              {/* Yet to Bat Row (Matching Screenshot 2) */}
              {selectedInnings.yetToBat && selectedInnings.yetToBat.length > 0 && (
                <tr className="bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                  <td className="py-3 px-3 sm:px-4 font-bold text-slate-800 dark:text-slate-200 align-top whitespace-nowrap">
                    Yet to Bat
                  </td>
                  <td colSpan={5} className="py-3 px-3 text-xs leading-relaxed">
                    <div className="flex flex-wrap gap-x-2 gap-y-1">
                      {selectedInnings.yetToBat.map((p, idx) => (
                        <span key={p.id} className="text-sky-600 dark:text-sky-400 hover:underline font-medium">
                          {p.name}
                          {p.isCaptain ? ' (c)' : ''}
                          {p.isWk ? ' (wk)' : ''}
                          {idx < selectedInnings.yetToBat!.length - 1 ? ',' : ''}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 5. Full Bowling Table */}
        <div className="border-t border-slate-200 dark:border-slate-800">
          <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 font-bold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Bowling Figures
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-bold">
                  <th className="py-2.5 px-3 sm:px-4">Bowler</th>
                  <th className="py-2.5 px-2 text-right">O</th>
                  <th className="py-2.5 px-2 text-right">M</th>
                  <th className="py-2.5 px-2 text-right">R</th>
                  <th className="py-2.5 px-2 text-right">W</th>
                  <th className="py-2.5 px-3 text-right">ECO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {selectedInnings.bowling.map((bowler) => (
                  <tr
                    key={bowler.playerId}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 sm:px-4">
                      <span
                        onClick={() => onSelectPlayer?.(bowler.playerId, bowler.playerName)}
                        className={`font-medium text-sky-600 dark:text-sky-400 hover:underline ${
                          onSelectPlayer ? 'cursor-pointer inline-flex items-center' : ''
                        }`}
                      >
                        {bowler.playerName}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {bowler.overs}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {bowler.maidens || 0}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {bowler.runsConceded}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      {bowler.wickets}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {bowler.economy?.toFixed(2) || '0.00'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6. Fall of Wickets */}
        {selectedInnings.fallOfWickets && selectedInnings.fallOfWickets.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
              Fall of Wickets
            </span>
            <div className="flex flex-wrap gap-2 text-xs">
              {selectedInnings.fallOfWickets.map((fow) => (
                <span
                  key={fow.wicketNumber}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono"
                >
                  <strong className="text-slate-900 dark:text-white">
                    {fow.runs}-{fow.wicketNumber}
                  </strong>{' '}
                  ({fow.dismissedPlayerName}, {fow.overs} ov)
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 7. Over-by-Over Timeline for this Innings */}
      {showTimeline && selectedInnings.ballEvents && selectedInnings.ballEvents.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {selectedInnings.battingTeam.name} - Over-by-Over Timeline
          </h4>
          <OverTimeline
            ballEvents={selectedInnings.ballEvents}
            playerNames={playerNames}
            isDarkMode={isDarkMode}
          />
        </div>
      )}
    </div>
  );
};
