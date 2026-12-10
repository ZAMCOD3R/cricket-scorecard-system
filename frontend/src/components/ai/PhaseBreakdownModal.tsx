'use client';

import React from 'react';
import { MomentumPhase, OverMetrics } from '@/types/ai';

interface PhaseBreakdownModalProps {
  phase: MomentumPhase | null;
  overs?: OverMetrics[];
  isOpen: boolean;
  onClose: () => void;
}

export function PhaseBreakdownModal({
  phase,
  overs = [],
  isOpen,
  onClose,
}: PhaseBreakdownModalProps) {
  if (!isOpen || !phase) return null;

  const isBatting = phase.phaseType === 'BATTING_ADVANTAGE';
  const isBowling = phase.phaseType === 'BOWLING_RECOVERY';

  // Filter relevant over deliveries for this phase
  const relevantOvers = overs.filter(
    (o) => o.overNumber >= phase.startOver && o.overNumber <= phase.endOver
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end p-3 sm:p-5 bg-slate-900/40 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phase-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl sm:max-w-2xl rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden mt-2 sm:mt-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200">
        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b flex items-start justify-between gap-3 ${
            isBatting
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900/50'
              : isBowling
              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-100 dark:border-rose-900/50'
              : 'bg-slate-50 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  isBatting
                    ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200'
                    : isBowling
                    ? 'bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isBatting ? 'Batting Surge' : isBowling ? 'Bowling Fightback' : 'Key Phase'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Overs {phase.startOver} – {phase.endOver}
              </span>
            </div>
            <h3 id="phase-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {phase.title}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* AI Significance / Explanation */}
          <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-blue-800 dark:text-blue-300 mb-1 flex items-center gap-1.5">
              Match Momentum Significance
            </h4>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {phase.aiExplanation || phase.description}
            </p>
          </div>

          {/* Before & After Situation Comparison */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                Before Phase
              </span>
              <div className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 mt-1">
                {phase.prePhaseScore.runs}/{phase.prePhaseScore.wickets}
              </div>
              <span className="text-xs text-slate-500 font-mono">
                at Over {phase.prePhaseScore.displayOvers}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                After Phase
              </span>
              <div className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 mt-1">
                {phase.postPhaseScore.runs}/{phase.postPhaseScore.wickets}
              </div>
              <span className="text-xs text-slate-500 font-mono">
                at Over {phase.postPhaseScore.displayOvers}
              </span>
            </div>
          </div>

          {/* Phase Key Stats Metrics */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-400">Runs</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{phase.runs}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-400">Wickets</div>
              <div className="text-sm font-bold text-rose-600 dark:text-rose-400">{phase.wickets}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-400">Run Rate</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{phase.runRate}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-400">Fours</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{phase.fours}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-400">Sixes</div>
              <div className="text-sm font-bold text-amber-500">{phase.sixes}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-400">Extras</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{phase.extras}</div>
            </div>
          </div>

          {/* Batters & Bowlers contributions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Batters */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Batters in this Phase
              </h5>
              {phase.keyBatters && phase.keyBatters.length > 0 ? (
                <div className="space-y-1.5">
                  {phase.keyBatters.map((b) => (
                    <div key={b.playerId} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800/50 last:border-0">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">
                        {b.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {b.runs} <span className="text-slate-400 font-normal">({b.balls}b)</span>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No batter stats recorded.</p>
              )}
            </div>

            {/* Bowlers */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Bowlers in this Phase
              </h5>
              {phase.keyBowlers && phase.keyBowlers.length > 0 ? (
                <div className="space-y-1.5">
                  {phase.keyBowlers.map((bw) => (
                    <div key={bw.playerId} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800/50 last:border-0">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">
                        {bw.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {bw.wickets}/{bw.runs} <span className="text-slate-400 font-normal">({bw.overs} ov)</span>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No bowler stats recorded.</p>
              )}
            </div>
          </div>

          {/* Delivery Timeline for this phase */}
          {relevantOvers.length > 0 && (
            <div>
              <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Deliveries by Over
              </h5>
              <div className="space-y-2">
                {relevantOvers.map((over) => (
                  <div key={over.overNumber} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                        Ov {over.overNumber}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-32">
                        {over.bowlerName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {over.deliveries.map((d, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-semibold ${
                            d.isWicket
                              ? 'bg-rose-600 text-white'
                              : d.runsBatter === 4
                              ? 'bg-blue-600 text-white'
                              : d.runsBatter === 6
                              ? 'bg-amber-500 text-slate-900 font-bold'
                              : d.runsBatter === 0 && d.runsExtra === 0
                              ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                          }`}
                          title={`${d.strikerName} vs ${d.bowlerName} (${d.label})`}
                        >
                          {d.label}
                        </span>
                      ))}
                    </div>

                    <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {over.runsScored} runs {over.wickets > 0 ? `• ${over.wickets}w` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg transition-colors"
          >
            Close Breakdown
          </button>
        </div>
      </div>
    </div>
  );
}
