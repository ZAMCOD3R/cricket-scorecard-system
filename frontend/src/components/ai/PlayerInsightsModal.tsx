'use client';

import React from 'react';
import { PlayerInsightData } from '@/types/ai';

interface PlayerInsightsModalProps {
  player: PlayerInsightData | null;
  isOpen: boolean;
  onClose: () => void;
  isLoading?: boolean;
}

export function PlayerInsightsModal({
  player,
  isOpen,
  onClose,
  isLoading = false,
}: PlayerInsightsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end p-3 sm:p-5 bg-slate-900/40 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-insight-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden mt-2 sm:mt-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 uppercase">
                {player?.role || 'PLAYER'}
              </span>
              {player?.teamName && (
                <span className="text-xs text-slate-500 font-medium">
                  {player.teamName}
                </span>
              )}
            </div>
            <h3 id="player-insight-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {player?.playerName || 'Player Insights'}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {isLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
              <div className="h-32 bg-slate-100 dark:bg-slate-800 rounded-xl" />
            </div>
          ) : !player ? (
            <p className="text-sm text-slate-500 text-center py-6">Player metrics could not be loaded.</p>
          ) : (
            <>
              {/* AI Performance Narrative */}
              <div className="p-4 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-800 dark:text-purple-300 mb-1 flex items-center gap-1.5">
                  Performance Insight
                </h4>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                  {player.aiNarrative || 'Performance insights calculated from ball-by-ball match metrics.'}
                </p>
              </div>

              {/* Batting Metrics (if player batted) */}
              {player.batting && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <h4 className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider flex items-center justify-between">
                    <span>Batting Metrics</span>
                    <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
                      {player.batting.runs} runs ({player.batting.ballsFaced}b)
                    </span>
                  </h4>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">SR</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.batting.strikeRate}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">4s / 6s</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.batting.fours} / {player.batting.sixes}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">Dot %</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.batting.dotBallPercentage}%</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">Boundary %</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.batting.boundaryPercentage}%</div>
                    </div>
                  </div>

                  {/* Phase Breakdown for Batting */}
                  <div>
                    <h5 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Scoring by Phase
                    </h5>
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Powerplay (1-6)</span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          {player.batting.phaseScores.powerplay.runs} ({player.batting.phaseScores.powerplay.balls}b)
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Middle (7-15)</span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          {player.batting.phaseScores.middle.runs} ({player.batting.phaseScores.middle.balls}b)
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Death (16+)</span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          {player.batting.phaseScores.death.runs} ({player.batting.phaseScores.death.balls}b)
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Bowling Metrics (if player bowled) */}
              {player.bowling && player.bowling.legalBalls > 0 && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <h4 className="text-xs font-semibold text-rose-700 dark:text-rose-400 uppercase tracking-wider flex items-center justify-between">
                    <span>Bowling Metrics</span>
                    <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
                      {player.bowling.wickets}/{player.bowling.runsConceded} ({player.bowling.overs} ov)
                    </span>
                  </h4>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">Econ</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.bowling.economy}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">Maidens</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.bowling.maidens}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">Dots</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.bowling.dots}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400">Dot %</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{player.bowling.dotBallPercentage}%</div>
                    </div>
                  </div>

                  {/* Phase Figures for Bowling */}
                  <div>
                    <h5 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Figures by Phase
                    </h5>
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Powerplay (1-6)</span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          {player.bowling.phaseFigures.powerplay.wickets}/{player.bowling.phaseFigures.powerplay.runs} ({player.bowling.phaseFigures.powerplay.overs} ov)
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Middle (7-15)</span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          {player.bowling.phaseFigures.middle.wickets}/{player.bowling.phaseFigures.middle.runs} ({player.bowling.phaseFigures.middle.overs} ov)
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Death (16+)</span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          {player.bowling.phaseFigures.death.wickets}/{player.bowling.phaseFigures.death.runs} ({player.bowling.phaseFigures.death.overs} ov)
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
