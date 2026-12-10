'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

interface StartInnings2ModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onConfirm: (data: { strikerId: string; nonStrikerId: string; bowlerId: string }) => void;
  targetRuns: number;
  inn1Score?: {
    runs: number;
    wickets: number;
    overs: string;
    teamName: string;
  };
  battingTeam: { id: string; name: string };
  bowlingTeam: { id: string; name: string };
  battingPlayers: Array<{ id: string; name: string }>;
  bowlingPlayers: Array<{ id: string; name: string }>;
  isLoading?: boolean;
}

export const StartInnings2Modal: React.FC<StartInnings2ModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  targetRuns,
  inn1Score,
  battingTeam,
  bowlingTeam,
  battingPlayers,
  bowlingPlayers,
  isLoading = false,
}) => {
  const [strikerId, setStrikerId] = useState<string>('');
  const [nonStrikerId, setNonStrikerId] = useState<string>('');
  const [bowlerId, setBowlerId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (battingPlayers.length >= 2) {
        setStrikerId(battingPlayers[0].id);
        setNonStrikerId(battingPlayers[1].id);
      } else if (battingPlayers.length === 1) {
        setStrikerId(battingPlayers[0].id);
      }
      if (bowlingPlayers.length >= 1) {
        setBowlerId(bowlingPlayers[0].id);
      }
      setError(null);
    }
  }, [isOpen, battingPlayers, bowlingPlayers]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!strikerId || !nonStrikerId || !bowlerId) {
      setError('Please select both opening batters and the opening bowler.');
      return;
    }
    if (strikerId === nonStrikerId) {
      setError('Striker and Non-Striker must be different players.');
      return;
    }
    setError(null);
    onConfirm({ strikerId, nonStrikerId, bowlerId });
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
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Start 2nd Innings
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Set opening batters for {battingTeam.name} and opening bowler for {bowlingTeam.name}.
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

        {/* 1st Innings Summary & Target Banner */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-emerald-900/30 to-slate-900 border border-emerald-500/40 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold tracking-wider text-emerald-400">
              Target Equation
            </span>
            {inn1Score && (
              <span className="text-xs text-slate-300 font-medium">
                1st Inn: {inn1Score.teamName} {inn1Score.runs}/{inn1Score.wickets} ({inn1Score.overs} ov)
              </span>
            )}
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              Target: {targetRuns} Runs
            </span>
            <span className="text-xs font-semibold text-emerald-300">
              {battingTeam.name} chasing
            </span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Batting Team Opening Batters */}
          <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              Batting: {battingTeam.name}
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                  Opening Striker 🏏*
                </label>
                <select
                  value={strikerId}
                  onChange={(e) => setStrikerId(e.target.value)}
                  className="w-full text-xs font-medium p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose Striker --</option>
                  {battingPlayers.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.id === nonStrikerId}>
                      {p.name} {p.id === nonStrikerId ? '(Selected as Non-Striker)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                  Opening Non-Striker 🏃
                </label>
                <select
                  value={nonStrikerId}
                  onChange={(e) => setNonStrikerId(e.target.value)}
                  className="w-full text-xs font-medium p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose Non-Striker --</option>
                  {battingPlayers.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.id === strikerId}>
                      {p.name} {p.id === strikerId ? '(Selected as Striker)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Bowling Team Opening Bowler */}
          <div className="space-y-2 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              Bowling: {bowlingTeam.name}
            </span>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Opening Bowler ⚾
              </label>
              <select
                value={bowlerId}
                onChange={(e) => setBowlerId(e.target.value)}
                className="w-full text-xs font-medium p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">-- Choose Opening Bowler --</option>
                {bowlingPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            {onClose && (
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 shadow-sm"
            >
              Start 2nd Innings Run Chase →
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
