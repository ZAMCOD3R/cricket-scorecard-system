'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent, BentoMetricCard } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';


interface Player {
  id: string;
  name: string;
  jerseyNumber?: number | null;
  role: 'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper';
  battingStyle?: string;
  bowlingStyle?: string;
  status?: string;
}

interface Team {
  id: string;
  name: string;
  shortName: string;
  coachName?: string | null;
  status?: string;
}

export default function TeamDetailsPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const resolvedParams = use(params);
  const teamId = resolvedParams.teamId;

  const router = useRouter();
  const [team, setTeam] = useState<Team | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'players' | 'overview' | 'matches' | 'statistics'>('players');

  // Delete Team State
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingTeam, setDeletingTeam] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Add Player Modal State
  const [isAddPlayerOpen, setIsAddPlayerOpen] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [role, setRole] = useState<'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper'>('Batter');
  const [battingStyle, setBattingStyle] = useState('Right-hand bat');
  const [bowlingStyle, setBowlingStyle] = useState('Right-arm medium');
  const [submittingPlayer, setSubmittingPlayer] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);


  useEffect(() => {
    async function fetchTeamAndSquad() {
      try {
        setLoading(true);
        const [teamRes, squadRes] = await Promise.all([
          api.get<Team>(`/teams/${teamId}`),
          api.get<Player[]>(`/teams/${teamId}/players`),
        ]);

        if (teamRes.success && teamRes.data) {
          setTeam(teamRes.data);
        } else {
          setError('Team not found');
        }

        if (squadRes.success && squadRes.data) {
          setPlayers(squadRes.data);
        } else {
          setPlayers([]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load team data');
      } finally {
        setLoading(false);
      }
    }

    void fetchTeamAndSquad();
  }, [teamId]);

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setPlayerError('Player name is required');
      return;
    }

    try {
      setSubmittingPlayer(true);
      setPlayerError(null);

      const payload = {
        name: playerName.trim(),
        jerseyNumber: jerseyNumber ? parseInt(jerseyNumber, 10) : undefined,
        role,
        battingStyle,
        bowlingStyle: role === 'Wicketkeeper' ? 'None' : bowlingStyle,
        status: 'Active',
      };

      const res = await api.post<Player>(`/teams/${teamId}/players`, payload);

      if (res.success && res.data) {
        setPlayers((prev) => [...prev, res.data as Player]);
        setIsAddPlayerOpen(false);
        setPlayerName('');
        setJerseyNumber('');
        setRole('Batter');
        setBattingStyle('Right-hand bat');
        setBowlingStyle('Right-arm medium');
      } else {
        throw new Error(!res.success ? res.error.message : 'Failed to add player');
      }
    } catch (err) {
      setPlayerError(err instanceof Error ? err.message : 'Failed to add player');
    } finally {
      setSubmittingPlayer(false);
    }
  };

  const handleRemovePlayer = async (playerId: string) => {
    if (!confirm('Remove this player from the squad?')) return;

    try {
      const res = await api.delete(`/teams/${teamId}/players/${playerId}`);
      if (res.success) {
        setPlayers((prev) => prev.filter((p) => p.id !== playerId));
      } else {
        alert(!res.success ? res.error.message : 'Failed to remove player');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to remove player');
    }
  };

  const handleDeleteTeam = async () => {
    if (!team) return;
    setDeletingTeam(true);
    setDeleteError(null);

    try {
      const res = await api.delete<{ success: boolean; message: string }>(`/teams/${teamId}?force=true`);
      if (res.success) {
        setIsDeleteOpen(false);
        router.push('/teams');
      } else {
        setDeleteError(res.error?.message || 'Failed to delete team.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setDeleteError(err.message || 'Deletion failed due to protected dependencies.');
      } else if (err instanceof Error) {
        setDeleteError(err.message);
      } else {
        setDeleteError('An unexpected error occurred while deleting the team.');
      }
    } finally {
      setDeletingTeam(false);
    }
  };


  const batsmenCount = players.filter((p) => p.role === 'Batter').length;
  const bowlersCount = players.filter((p) => p.role === 'Bowler').length;
  const allRoundersCount = players.filter((p) => p.role === 'All-rounder').length;
  const keepersCount = players.filter((p) => p.role === 'Wicketkeeper').length;

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <Alert type="error">{error || 'Team not found'}</Alert>
        <Link href="/teams">
          <Button variant="secondary" size="sm">
            ← Return to Teams
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Link href="/teams" className="hover:text-white transition-colors">
          Teams
        </Link>
        <span>/</span>
        <span className="text-slate-200 font-medium">{team.name}</span>
      </div>

      {/* Header Bento Card */}
      <BentoCard colSpan={12} variant="featured" className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-xl bg-slate-800 border border-slate-700/80 flex items-center justify-center font-bold text-lg text-emerald-400 tracking-wider">
              {team.shortName.slice(0, 3)}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">{team.name}</h1>
                <Badge variant="outline" className="font-mono text-xs">
                  {team.shortName}
                </Badge>
                <Badge variant="success">Active</Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {team.coachName ? `Head Coach: ${team.coachName}` : 'No head coach assigned'} • {players.length} squad players
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsDeleteOpen(true);
                setDeleteError(null);
              }}
              className="text-rose-600 dark:text-rose-400 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/40 text-xs font-semibold cursor-pointer"
            >
              Delete Team
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsAddPlayerOpen(true)}
              className="flex items-center gap-1.5 text-xs font-bold"
            >
              <span>+</span> Add Player
            </Button>
          </div>
        </div>

        {/* Squad Composition Bento Metric Cards */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-[#1a293e]">
          <BentoGrid columns={12} gap="sm">
            <BentoMetricCard
              colSpan={3}
              label="Total Squad"
              value={players.length}
              icon="👥"
              hint="Registered roster"
            />
            <BentoMetricCard
              colSpan={3}
              label="Batters"
              value={batsmenCount}
              icon="🏏"
              hint="Top & middle order"
            />
            <BentoMetricCard
              colSpan={2}
              label="Bowlers"
              value={bowlersCount}
              icon="⚡"
              hint="Pace & spin"
            />
            <BentoMetricCard
              colSpan={2}
              label="All-rounders"
              value={allRoundersCount}
              icon="🛡️"
              hint="Bat & bowl"
            />
            <BentoMetricCard
              colSpan={2}
              label="Wicketkeepers"
              value={keepersCount}
              icon="🧤"
              hint="Behind stumps"
            />
          </BentoGrid>
        </div>
      </BentoCard>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-6 text-sm">
        {(['players', 'overview', 'matches', 'statistics'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-3 capitalize transition-colors relative ${
              activeTab === tab
                ? 'text-white font-semibold border-b-2 border-emerald-500'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab}
            {tab === 'players' && <span className="ml-1.5 text-xs text-slate-500 tabular-nums">({players.length})</span>}
          </button>
        ))}
      </div>

      {/* Tab: Players */}
      {activeTab === 'players' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-800/80">
            <div>
              <CardTitle className="text-base text-white">Squad Roster</CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                Registered academy players eligible for match Playing XI selection.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsAddPlayerOpen(true)}
            >
              + Add Player
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            {players.length === 0 ? (
              <EmptyState
                title="No players registered in squad"
                description="Add academy players with their role, batting, and bowling styles to build your match-ready squad."
                actionLabel="Add First Player"
                onAction={() => setIsAddPlayerOpen(true)}
              />
            ) : (
              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg overflow-hidden">
                {players.map((p, idx) => (
                  <div
                    key={p.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="text-xs font-mono text-slate-500 w-6 tabular-nums">#{idx + 1}</span>
                      <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700/80 flex items-center justify-center text-xs font-bold text-white tabular-nums">
                        {p.jerseyNumber ? `#${p.jerseyNumber}` : p.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-white text-sm flex items-center gap-2">
                          <Link href={`/players/${p.id}`} className="hover:text-emerald-400 transition-colors">
                            {p.name}
                          </Link>
                          {p.jerseyNumber && (
                            <span className="text-xs text-slate-400 font-mono tabular-nums">#{p.jerseyNumber}</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2.5">
                          <span className="text-emerald-400 font-medium">{p.role}</span>
                          {p.battingStyle && <span className="text-slate-400">• {p.battingStyle}</span>}
                          {p.bowlingStyle && p.bowlingStyle !== 'None' && <span className="text-slate-400">• {p.bowlingStyle}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <Link href={`/players/${p.id}`}>
                        <Button variant="ghost" size="sm" className="text-xs text-slate-300">
                          Profile
                        </Button>
                      </Link>
                      <button
                        onClick={() => handleRemovePlayer(p.id)}
                        className="px-2.5 py-1 text-xs text-rose-400 hover:bg-rose-500/10 rounded transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab: Overview */}
      {activeTab === 'overview' && (
        <Card className="p-6 text-sm text-slate-300 space-y-4">
          <h3 className="font-semibold text-white text-base">About {team.name}</h3>
          <p className="text-xs leading-relaxed text-slate-400">
            {team.name} ({team.shortName}) is registered under your academy workspace.
            Current roster contains {players.length} players ready for tournament entry and fixture scheduling.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-800">
            <div>
              <span className="text-slate-400 block text-xs">Head Coach</span>
              <span className="font-medium text-white">{team.coachName || 'Not Assigned'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Squad Composition</span>
              <span className="font-medium text-white">
                {batsmenCount} Batters • {bowlersCount} Bowlers • {allRoundersCount} All-rounders • {keepersCount} Wicketkeepers
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* Tab: Matches */}
      {activeTab === 'matches' && (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-slate-400">Matches involving {team.name} will appear here after fixtures are scheduled.</p>
          <Link href="/matches">
            <Button variant="secondary" size="sm">
              Go to Match Center →
            </Button>
          </Link>
        </Card>
      )}

      {/* Tab: Statistics */}
      {activeTab === 'statistics' && (
        <Card className="p-8 text-center text-sm text-slate-400">
          <p>Team performance metrics will calculate automatically after matches are completed.</p>
        </Card>
      )}

      {/* Add Player Modal */}
      {isAddPlayerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h3 className="text-base font-bold text-white">Add Player to {team.name}</h3>
              <button
                type="button"
                onClick={() => setIsAddPlayerOpen(false)}
                className="text-slate-400 hover:text-white p-1 text-sm leading-none"
              >
                ✕
              </button>
            </div>

            {playerError && <Alert type="error">{playerError}</Alert>}

            <form onSubmit={handleAddPlayer} className="space-y-4">
              <Input
                label="Player Full Name *"
                placeholder="e.g. Rahul Sharma"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Jersey Number"
                  type="number"
                  placeholder="e.g. 18"
                  value={jerseyNumber}
                  onChange={(e) => setJerseyNumber(e.target.value)}
                />

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Role *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="w-full h-10 px-3.5 bg-slate-900 border border-slate-700/80 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Batter">Batter</option>
                    <option value="Bowler">Bowler</option>
                    <option value="All-rounder">All-rounder</option>
                    <option value="Wicketkeeper">Wicketkeeper</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Batting Style
                  </label>
                  <select
                    value={battingStyle}
                    onChange={(e) => setBattingStyle(e.target.value)}
                    className="w-full h-10 px-3.5 bg-slate-900 border border-slate-700/80 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Right-hand bat">Right-hand bat</option>
                    <option value="Left-hand bat">Left-hand bat</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Bowling Style
                  </label>
                  <select
                    value={bowlingStyle}
                    onChange={(e) => setBowlingStyle(e.target.value)}
                    disabled={role === 'Wicketkeeper'}
                    className="w-full h-10 px-3.5 bg-slate-900 border border-slate-700/80 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-40"
                  >
                    <option value="Right-arm fast">Right-arm fast</option>
                    <option value="Right-arm medium">Right-arm medium</option>
                    <option value="Right-arm spin">Right-arm spin</option>
                    <option value="Left-arm fast">Left-arm fast</option>
                    <option value="Left-arm spin">Left-arm spin</option>
                    <option value="None">None</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsAddPlayerOpen(false)}
                  disabled={submittingPlayer}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submittingPlayer}
                >
                  {submittingPlayer ? 'Adding...' : 'Add Player'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}

      {isDeleteOpen && team && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
            <div className="p-6 pb-4">
              <div className="w-10 h-10 rounded-full bg-rose-950/60 border border-rose-900/40 text-rose-400 flex items-center justify-center mb-3">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>

              <h2 className="text-lg font-bold text-white">
                Delete {team.name}?
              </h2>

              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                This will permanently delete &ldquo;{team.name}&rdquo;, unassign its players, and clean up any associated tournament and fixture entries.
              </p>

              {deleteError && (
                <div className="mt-4 p-3.5 rounded-xl bg-rose-950/50 border border-rose-900/60 text-xs text-rose-300 flex items-start gap-2.5">
                  <span className="shrink-0 font-bold">⚠️</span>
                  <div className="leading-relaxed font-medium">
                    {deleteError}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 px-6 bg-slate-950/60 border-t border-slate-800 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deletingTeam}
                onClick={() => {
                  setIsDeleteOpen(false);
                  setDeleteError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={deletingTeam}
                onClick={handleDeleteTeam}
              >
                Delete Team
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

