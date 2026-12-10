'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';

export interface EligibleBowler {
  id: string;
  name: string;
  overs?: string;
  runsConceded?: number;
  wickets?: number;
  economy?: number;
  maidens?: number;
}

interface SelectBowlerModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onConfirm: (bowlerId: string) => void;
  currentBowlerId?: string;
  lastCompletedBowlerId?: string | null;
  bowlingTeamPlayers: EligibleBowler[];
  overNumber: number;
  isLoading?: boolean;
}

export const SelectBowlerModal: React.FC<SelectBowlerModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  currentBowlerId,
  lastCompletedBowlerId,
  bowlingTeamPlayers,
  overNumber,
  isLoading,
}) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filteredPlayers = bowlingTeamPlayers.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    onConfirm(selectedId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/40 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-md sm:max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200 mt-2 sm:mt-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Select Next Bowler
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                Over {overNumber + 1}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Over {overNumber} completed. Choose the bowler from the bowling team for the next over.
            </p>
          </div>
          {onClose && (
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
          )}
        </div>

        {/* Cricket Rule Alert */}
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
          <svg className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <strong className="font-semibold">Cricket Rule:</strong> The previous bowler cannot bowl consecutive overs from alternate ends.
          </div>
        </div>

        {/* Search Filter */}
        {bowlingTeamPlayers.length > 6 && (
          <div>
            <input
              type="text"
              placeholder="Search bowler..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Bowler Selection List */}
          <div className="max-h-64 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
            {filteredPlayers.length > 0 ? (
              filteredPlayers.map((player) => {
                const isRestricted = lastCompletedBowlerId && player.id === lastCompletedBowlerId;
                const isSelected = selectedId === player.id;
                const isCurrent = currentBowlerId === player.id;

                return (
                  <button
                    key={player.id}
                    type="button"
                    disabled={Boolean(isRestricted)}
                    onClick={() => !isRestricted && setSelectedId(player.id)}
                    className={`w-full p-3 rounded-2xl border text-left transition flex items-center justify-between gap-3 ${
                      isRestricted
                        ? 'opacity-40 bg-slate-100 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                        : isSelected
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 shadow-xs ring-1 ring-emerald-500/50'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {player.name}
                        </span>
                        {isRestricted && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400">
                            Just Bowled Over {overNumber}
                          </span>
                        )}
                        {!isRestricted && isCurrent && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {player.overs && player.overs !== '0.0' ? (
                          <span>
                            {player.overs} ov • {player.wickets ?? 0}/{player.runsConceded ?? 0} • Econ: {player.economy?.toFixed(2) ?? '0.00'}
                          </span>
                        ) : (
                          <span className="italic">Has not bowled yet in this innings</span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-600 text-white text-xs font-bold'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isSelected && '✓'}
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 italic p-3 text-center">
                No bowlers found matching search
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {onClose && (
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!selectedId || isLoading}
              isLoading={isLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              Confirm Bowler
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
