'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';

export interface PlayerOfTheMatchInfo {
  id: string;
  name: string;
  teamName: string;
  summary: string;
  points?: number;
}

export interface MatchResultCardProps {
  match: {
    matchId: string;
    tournamentName?: string;
    team1: { id: string; name: string };
    team2: { id: string; name: string };
    winnerId?: string | null;
    winnerName?: string | null;
    winMargin?: string | null;
    result?: string | null;
    status: string;
    playerOfTheMatch?: PlayerOfTheMatchInfo | null;
  };
  inningsSummary?: Array<{
    inningsNumber: number;
    battingTeamName: string;
    totalRuns: number;
    wicketsCount: number;
    displayOvers: string;
  }>;
  summary?: {
    playerOfTheMatch?: PlayerOfTheMatchInfo | null;
    topBatter?: {
      id: string;
      name: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: number;
    } | null;
    bestBowler?: {
      id: string;
      name: string;
      overs: string;
      maidens: number;
      runs: number;
      wickets: number;
      economy: number;
    } | null;
    totalBoundaries?: {
      fours: number;
      sixes: number;
      totalRuns: number;
    } | null;
    totalExtras?: {
      total: number;
      wides: number;
      noBalls: number;
      byes: number;
      legByes: number;
    } | null;
  } | null;
  isScorer?: boolean;
  eligiblePlayers?: Array<{ id: string; name: string }>;
  onOverridePom?: (playerId: string) => void;
  onViewScorecard?: () => void;
}

export const MatchResultCard: React.FC<MatchResultCardProps> = ({
  match,
  inningsSummary = [],
  summary,
  isScorer = false,
  eligiblePlayers = [],
  onOverridePom,
  onViewScorecard,
}) => {
  const [isChangingPom, setIsChangingPom] = useState(false);
  const [selectedPomId, setSelectedPomId] = useState<string>('');

  const pom = match.playerOfTheMatch || summary?.playerOfTheMatch;

  const handleSavePom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPomId || !onOverridePom) return;
    onOverridePom(selectedPomId);
    setIsChangingPom(false);
  };

  const isTie = match.result?.toLowerCase().includes('tie') || (!match.winnerId && match.status === 'COMPLETED');

  return (
    <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6 antialiased">
      {/* 1. Trophy & Winner Announcement Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 shadow-inner mb-1">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
        </div>
        <div>
          <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 text-xs uppercase font-black tracking-widest mb-1.5 shadow-xs">
            MATCH WON
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white">
          {match.result || (match.winnerName ? `${match.winnerName} Won` : 'Match Concluded')}
        </h2>
        {match.winMargin && !isTie && (
          <p className="text-sm font-semibold text-emerald-400">
            Victory by {match.winMargin}
          </p>
        )}
      </div>

      {/* 2. Innings Totals Comparison */}
      {inningsSummary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
          {inningsSummary.map((inn) => (
            <div
              key={inn.inningsNumber}
              className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between"
            >
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'}
                </span>
                <p className="text-sm font-bold text-slate-200 truncate max-w-[150px]">
                  {inn.battingTeamName}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="text-xl font-black text-white">
                  {inn.totalRuns}/{inn.wicketsCount}
                </span>
                <span className="text-xs text-slate-400 block">
                  ({inn.displayOvers} ov)
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. Player of the Match Card */}
      {pom && (
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-950/30 via-slate-800/60 to-slate-900 border border-amber-500/40 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              </div>
              <div>
                <span className="text-[10px] uppercase font-black tracking-widest text-amber-400">
                  Player of the Match
                </span>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>{pom.name}</span>
                  <span className="text-xs text-slate-400 font-normal">({pom.teamName})</span>
                </h3>
                <p className="text-xs text-slate-300 font-mono mt-0.5">
                  Performance: <strong className="text-amber-300 font-bold">{pom.summary}</strong>
                </p>
              </div>
            </div>

            {/* Scorer override button */}
            {isScorer && onOverridePom && !isChangingPom && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsChangingPom(true)}
                className="text-xs text-slate-300 border-slate-700 hover:text-white shrink-0 self-start sm:self-auto"
              >
                Change POM
              </Button>
            )}
          </div>

          {/* Inline Scorer POM Selector */}
          {isChangingPom && (
            <form onSubmit={handleSavePom} className="mt-4 pt-4 border-t border-slate-700 flex flex-wrap items-center gap-2">
              <select
                value={selectedPomId}
                onChange={(e) => setSelectedPomId(e.target.value)}
                className="text-xs p-2 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 flex-1 min-w-[200px]"
              >
                <option value="">-- Choose Player of the Match --</option>
                {eligiblePlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="primary" size="sm" className="bg-amber-600 hover:bg-amber-700 text-white">
                Save
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setIsChangingPom(false)}>
                Cancel
              </Button>
            </form>
          )}
        </div>
      )}

      {/* 4. Top Performers & Match Statistics Grid */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Top Batter */}
          {summary.topBatter && (
            <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/50 space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Top Batter
              </span>
              <p className="text-sm font-bold text-white truncate">{summary.topBatter.name}</p>
              <p className="text-xs font-mono tabular-nums text-slate-300">
                <strong>{summary.topBatter.runs}</strong> ({summary.topBatter.balls}b) • {summary.topBatter.fours}×4 {summary.topBatter.sixes}×6
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                SR: {summary.topBatter.strikeRate?.toFixed(1)}
              </p>
            </div>
          )}

          {/* Best Bowler */}
          {summary.bestBowler && (
            <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/50 space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Best Bowler
              </span>
              <p className="text-sm font-bold text-white truncate">{summary.bestBowler.name}</p>
              <p className="text-xs font-mono tabular-nums text-slate-300">
                <strong>{summary.bestBowler.wickets}/{summary.bestBowler.runs}</strong> ({summary.bestBowler.overs} ov)
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                Econ: {summary.bestBowler.economy?.toFixed(2)}
              </p>
            </div>
          )}

          {/* Boundaries Total */}
          {summary.totalBoundaries && (
            <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/50 space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Match Boundaries
              </span>
              <p className="text-sm font-bold text-white font-mono">
                {summary.totalBoundaries.fours + summary.totalBoundaries.sixes} Boundaries
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-300">
                {summary.totalBoundaries.fours} Fours • {summary.totalBoundaries.sixes} Sixes
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                {summary.totalBoundaries.totalRuns} runs in boundaries
              </p>
            </div>
          )}

          {/* Extras Total */}
          {summary.totalExtras && (
            <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/50 space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Extras Conceded
              </span>
              <p className="text-sm font-bold text-white font-mono">
                {summary.totalExtras.total} Extras Total
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-300">
                {summary.totalExtras.wides} Wd • {summary.totalExtras.noBalls} Nb
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                {summary.totalExtras.byes} Byes • {summary.totalExtras.legByes} Leg-Byes
              </p>
            </div>
          )}
        </div>
      )}

      {/* 5. Scorecard Action */}
      {onViewScorecard && (
        <div className="pt-2 text-center">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onViewScorecard}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 shadow-sm active:scale-95 transition-all duration-200"
          >
            View Full Match Scorecard
          </Button>
        </div>
      )}
    </div>
  );
};
