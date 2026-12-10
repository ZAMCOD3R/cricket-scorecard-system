'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { resolvePlayerName } from '@/lib/player-resolver';

interface WicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: {
    dismissalType: string;
    dismissedPlayerId: string;
    fielderId?: string;
    runsBatter: number;
    incomingBatterId?: string;
  }) => void;
  strikerId: string;
  nonStrikerId: string;
  playerNames?: Record<string, string>;
  battingTeamPlayers?: Array<{ id: string; name: string }>;
  bowlingTeamPlayers?: Array<{ id: string; name: string }>;
  battingStats?: Record<string, { isOut?: boolean }>;
  wicketsCount?: number;
  isLoading?: boolean;
}

const DISMISSAL_TYPES = [
  { id: 'BOWLED', label: 'Bowled' },
  { id: 'CAUGHT', label: 'Caught' },
  { id: 'LBW', label: 'LBW' },
  { id: 'RUN_OUT', label: 'Run Out' },
  { id: 'STUMPED', label: 'Stumped' },
  { id: 'HIT_WICKET', label: 'Hit Wicket' },
  { id: 'RETIRED_OUT', label: 'Retired Out' },
  { id: 'OBSTRUCTING_FIELD', label: 'Obstructing Field' },
];

export const WicketModal: React.FC<WicketModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  strikerId,
  nonStrikerId,
  playerNames,
  battingTeamPlayers = [],
  bowlingTeamPlayers = [],
  battingStats = {},
  wicketsCount = 0,
  isLoading,
}) => {
  const [dismissalType, setDismissalType] = useState('BOWLED');
  const [dismissedPlayerId, setDismissedPlayerId] = useState(strikerId);
  const [fielderId, setFielderId] = useState<string>('');
  const [runsBatter, setRunsBatter] = useState(0);
  const [incomingBatterId, setIncomingBatterId] = useState<string>('');

  if (!isOpen) return null;

  const strikerName = resolvePlayerName(strikerId, playerNames);
  const nonStrikerName = resolvePlayerName(nonStrikerId, playerNames);

  // Eligible incoming batters: in batting team, not already out, and not the other active batter
  const eligibleIncomingBatters = battingTeamPlayers.filter((p) => {
    if (p.id === strikerId || p.id === nonStrikerId) return false;
    if (battingStats[p.id]?.isOut) return false;
    return true;
  });

  const isFielderRequired = ['CAUGHT', 'RUN_OUT', 'STUMPED'].includes(dismissalType);
  const isAllOut = (wicketsCount + 1) >= 10 || eligibleIncomingBatters.length === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      dismissalType,
      dismissedPlayerId,
      fielderId: isFielderRequired && fielderId ? fielderId : undefined,
      runsBatter,
      incomingBatterId: !isAllOut && incomingBatterId ? incomingBatterId : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/40 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-md sm:max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200 mt-2 sm:mt-4 mb-8">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Record Wicket &amp; Incoming Batsman
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          {/* 1. Dismissed Batter */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              1. Who is Out?
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDismissedPlayerId(strikerId)}
                className={`p-3 rounded-2xl border text-left font-semibold transition ${
                  dismissedPlayerId === strikerId
                    ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 ring-1 ring-rose-500/50'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Striker</div>
                <div className="text-sm truncate">{strikerName}</div>
              </button>

              <button
                type="button"
                onClick={() => setDismissedPlayerId(nonStrikerId)}
                className={`p-3 rounded-2xl border text-left font-semibold transition ${
                  dismissedPlayerId === nonStrikerId
                    ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 ring-1 ring-rose-500/50'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Non-Striker</div>
                <div className="text-sm truncate">{nonStrikerName}</div>
              </button>
            </div>
          </div>

          {/* 2. Dismissal Method */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              2. Dismissal Method:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {DISMISSAL_TYPES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDismissalType(d.id)}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition text-center ${
                    dismissalType === d.id
                      ? 'bg-rose-600 text-white shadow-xs font-bold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Fielder Involved (Optional for Caught / Run Out / Stumped) */}
          {isFielderRequired && bowlingTeamPlayers.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Fielder Involved ({dismissalType === 'CAUGHT' ? 'Catcher' : dismissalType === 'STUMPED' ? 'Wicketkeeper' : 'Thrower'}):
              </label>
              <select
                value={fielderId}
                onChange={(e) => setFielderId(e.target.value)}
                className="w-full h-10 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="">Select fielder (optional)...</option>
                {bowlingTeamPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 4. Runs Completed before Wicket */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Runs Completed before Wicket:
            </label>
            <div className="flex items-center gap-2">
              {[0, 1, 2, 3].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRunsBatter(r)}
                  className={`w-9 h-9 rounded-xl text-xs font-bold transition ${
                    runsBatter === r
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Incoming Batsman Selection */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              3. Incoming Batsman:
            </label>

            {isAllOut ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                Innings will be completed (All Out). No incoming batsman needed.
              </div>
            ) : eligibleIncomingBatters.length > 0 ? (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 scrollbar-thin">
                {eligibleIncomingBatters.map((batter) => {
                  const isSelected = incomingBatterId === batter.id;
                  return (
                    <button
                      key={batter.id}
                      type="button"
                      onClick={() => setIncomingBatterId(batter.id)}
                      className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between text-xs font-semibold ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-500/50'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span>{batter.name}</span>
                      <span className="text-[10px] text-slate-400">Yet to bat</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">No remaining eligible batters in the team roster.</p>
            )}
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={(!isAllOut && eligibleIncomingBatters.length > 0 && !incomingBatterId) || isLoading}
              isLoading={isLoading}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              Confirm Wicket
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
