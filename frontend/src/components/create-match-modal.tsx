'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';

interface TeamItem {
  id: string;
  name: string;
  shortName?: string;
}

interface TournamentItem {
  id: string;
  name: string;
  format?: string;
}

interface CreateMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (matchId: string) => void;
}

export function CreateMatchModal({ isOpen, onClose, onCreated }: CreateMatchModalProps) {
  const router = useRouter();

  const [matchType, setMatchType] = useState<'STANDALONE' | 'TOURNAMENT'>('STANDALONE');
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);

  const [selectedTournament, setSelectedTournament] = useState('');
  const [team1Id, setTeam1Id] = useState('');
  const [team2Id, setTeam2Id] = useState('');
  const [overs, setOvers] = useState<number>(20);
  const [venue, setVenue] = useState('Academy Cricket Ground');
  const [matchDate, setMatchDate] = useState(() => new Date().toISOString().slice(0, 16));

  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAuthError, setIsAuthError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    async function loadResources() {
      setFetchingData(true);
      setErrorMessage(null);
      setIsAuthError(false);

      try {
        const [teamsRes, tournRes] = await Promise.all([
          api.get<TeamItem[] | { items: TeamItem[] }>('/teams'),
          api.get<TournamentItem[] | { items: TournamentItem[] }>('/tournaments'),
        ]);

        if (active) {
          if (teamsRes.success && teamsRes.data) {
            const raw = teamsRes.data;
            const teamList = Array.isArray(raw) ? raw : (raw as { items?: TeamItem[] }).items || [];
            setTeams(teamList);
            if (teamList.length >= 2) {
              setTeam1Id((prev) => prev || teamList[0].id);
              setTeam2Id((prev) => prev || teamList[1].id);
            } else if (teamList.length === 1) {
              setTeam1Id((prev) => prev || teamList[0].id);
            }
          }
          if (tournRes.success && tournRes.data) {
            const raw = tournRes.data;
            const tournList = Array.isArray(raw) ? raw : (raw as { items?: TournamentItem[] }).items || [];
            setTournaments(tournList);
            if (tournList.length > 0) {
              setSelectedTournament((prev) => prev || tournList[0].id);
            }
          }
        }
      } catch (err) {
        if (active) {
          const msg = err instanceof Error ? err.message : 'Failed to load teams or tournaments';
          setErrorMessage(msg);
          if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
            setIsAuthError(true);
          }
        }
      } finally {
        if (active) setFetchingData(false);
      }
    }

    void loadResources();

    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsAuthError(false);

    if (!team1Id || !team2Id) {
      setErrorMessage('Please select both Host and Visitor teams');
      return;
    }

    if (team1Id === team2Id) {
      setErrorMessage('Host team and Visitor team must be different');
      return;
    }

    if (matchType === 'TOURNAMENT' && !selectedTournament) {
      setErrorMessage('Please select a tournament for this match');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        tournamentId: matchType === 'TOURNAMENT' ? selectedTournament : null,
        team1Id,
        team2Id,
        oversPerInnings: Number(overs) || 20,
        venue: venue.trim() || 'Academy Cricket Ground',
        matchDate: matchDate ? new Date(matchDate).toISOString() : new Date().toISOString(),
      };

      const res = await api.post<{ matchId: string } | { match: { matchId: string } }>('/matches', payload);

      if (!res.success) {
        const msg = res.error?.message || 'Failed to create match';
        setErrorMessage(msg);
        if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
          setIsAuthError(true);
        }
        return;
      }

      if (res.data) {
        const data = res.data as { matchId?: string; match?: { matchId?: string } };
        const createdId = data.matchId || data.match?.matchId;
        if (createdId) {
          onClose();
          if (onCreated) {
            onCreated(createdId);
          } else {
            router.push(`/matches/${createdId}`);
          }
        } else {
          onClose();
          router.push('/matches');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error creating match';
      setErrorMessage(msg);
      if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
        setIsAuthError(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const oversOptions = [10, 15, 20, 50];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-slate-100 dark:border-slate-800/80 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Create New Match
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Set up a standalone academy fixture or link to an ongoing tournament
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(85vh-140px)]">
          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 space-y-2">
              <p className="font-medium">{errorMessage}</p>
              {isAuthError && (
                <div className="pt-1 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      localStorage.removeItem('auth_token');
                      router.push('/login');
                    }}
                  >
                    Log In Again
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Match Category Segmented Toggle */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              Match Category
            </label>
            <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg">
              <button
                type="button"
                onClick={() => setMatchType('STANDALONE')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-all ${
                  matchType === 'STANDALONE'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Standalone Match
              </button>
              <button
                type="button"
                onClick={() => setMatchType('TOURNAMENT')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-all ${
                  matchType === 'TOURNAMENT'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Tournament Fixture
              </button>
            </div>
          </div>

          {/* Tournament Selection if Tournament mode */}
          {matchType === 'TOURNAMENT' && (
            <div>
              <label htmlFor="tournament-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Tournament *
              </label>
              <select
                id="tournament-select"
                value={selectedTournament}
                onChange={(e) => setSelectedTournament(e.target.value)}
                className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              >
                {tournaments.length === 0 ? (
                  <option value="">No active tournaments found</option>
                ) : (
                  tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.format || 'Standard'})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {/* Teams Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="team1-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Host Team (Team 1) *
              </label>
              <select
                id="team1-select"
                value={team1Id}
                onChange={(e) => setTeam1Id(e.target.value)}
                disabled={fetchingData}
                className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              >
                <option value="">Select Host Team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.id === team2Id}>
                    {t.name} {t.shortName ? `(${t.shortName})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="team2-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Visitor Team (Team 2) *
              </label>
              <select
                id="team2-select"
                value={team2Id}
                onChange={(e) => setTeam2Id(e.target.value)}
                disabled={fetchingData}
                className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              >
                <option value="">Select Visitor Team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.id === team1Id}>
                    {t.name} {t.shortName ? `(${t.shortName})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Overs per Innings with Quick Chips */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="overs-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Overs Per Innings *
              </label>
              <div className="flex items-center gap-1.5">
                {oversOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setOvers(opt)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                      overs === opt
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    T{opt}
                  </button>
                ))}
              </div>
            </div>
            <Input
              id="overs-input"
              type="number"
              min={1}
              max={100}
              value={overs}
              onChange={(e) => setOvers(Number(e.target.value))}
              required
            />
          </div>

          {/* Venue and Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Input
                label="Venue"
                id="venue-input"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Academy Cricket Ground"
              />
            </div>
            <div>
              <Input
                label="Date & Time"
                id="matchdate-input"
                type="datetime-local"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-end gap-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            isLoading={loading}
            disabled={loading || fetchingData}
          >
            Create Match →
          </Button>
        </div>
      </div>
    </div>
  );
}
