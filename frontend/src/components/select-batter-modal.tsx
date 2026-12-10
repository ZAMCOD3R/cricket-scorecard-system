'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';

export interface EligibleBatter {
  id: string;
  name: string;
}

interface SelectBatterModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onConfirm: (playerId: string) => void;
  battingTeamPlayers: EligibleBatter[];
  battingStats: Record<string, { isOut?: boolean }>;
  strikerId: string;
  nonStrikerId: string;
  dismissedBatterPosition?: 'STRIKER' | 'NON_STRIKER' | null;
  isLoading?: boolean;
}

export const SelectBatterModal: React.FC<SelectBatterModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  battingTeamPlayers,
  battingStats,
  strikerId,
  nonStrikerId,
  dismissedBatterPosition,
  isLoading,
}) => {
  const [selectedId, setSelectedId] = useState<string>('');

  if (!isOpen) return null;

  // Filter out batters already dismissed or currently batting at the other end
  const eligibleBatters = battingTeamPlayers.filter((p) => {
    if (p.id === strikerId || p.id === nonStrikerId) return false;
    if (battingStats[p.id]?.isOut) return false;
    return true;
  });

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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200 mt-2 sm:mt-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Select Incoming Batsman
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              A wicket has fallen ({dismissedBatterPosition || 'Striker'}). Choose the next batter to take the crease.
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
            {eligibleBatters.length > 0 ? (
              eligibleBatters.map((batter) => {
                const isSelected = selectedId === batter.id;
                return (
                  <button
                    key={batter.id}
                    type="button"
                    onClick={() => setSelectedId(batter.id)}
                    className={`w-full p-3 rounded-2xl border text-left transition flex items-center justify-between text-xs font-semibold ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-500/50 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{batter.name}</div>
                      <div className="text-[10px] text-slate-400 font-normal">Eligible incoming batsman</div>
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
              <p className="text-xs text-slate-500 italic p-4 text-center">
                No eligible incoming batters available in the team squad.
              </p>
            )}
          </div>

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
              Confirm Batsman
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
