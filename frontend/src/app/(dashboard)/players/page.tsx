'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface PlayerItem {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  jerseyNumber?: number | null;
  role: 'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper' | 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
  battingStyle?: string;
  bowlingStyle?: string;
  status?: string;
  teamId?: string;
  teamName?: string;
  teams?: { id: string; name: string; isActive?: boolean }[];
}

interface TeamItem {
  id: string;
  name: string;
  shortName?: string;
}

export default function PlayersPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('ALL');
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Assign Team Modal State
  const [assigningPlayer, setAssigningPlayer] = useState<PlayerItem | null>(null);
  const [selectedAssignTeamId, setSelectedAssignTeamId] = useState<string>('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);

  const loadData = async (ignore = false) => {
    try {
      setLoading(true);
      const [playersRes, teamsRes] = await Promise.all([
        api.get<{ items: PlayerItem[]; totalItems?: number } | PlayerItem[]>('/players'),
        api.get<TeamItem[] | { items: TeamItem[] }>('/teams'),
      ]);

      if (!ignore) {
        if (playersRes.success && playersRes.data) {
          const list = Array.isArray(playersRes.data) ? playersRes.data : (playersRes.data.items ?? []);
          setPlayers(list);
        } else {
          setPlayers([]);
        }

        if (teamsRes.success && teamsRes.data) {
          const raw = teamsRes.data;
          const list = Array.isArray(raw) ? raw : (raw as { items?: TeamItem[] }).items || [];
          setTeams(list);
        }
      }
    } catch {
      if (!ignore) {
        setPlayers([]);
      }
    } finally {
      if (!ignore) setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    void loadData(ignore);
    return () => {
      ignore = true;
    };
  }, []);

  const playerList = Array.isArray(players) ? players : [];

  const getPlayerTeam = (player: PlayerItem) => {
    const assignedTeamId = player.teamId || (player.teams && player.teams[0]?.id) || null;
    let assignedTeamName = player.teamName || (player.teams && player.teams[0]?.name) || null;
    if (!assignedTeamName && assignedTeamId) {
      const matchTeam = teams.find((t) => t.id === assignedTeamId);
      if (matchTeam) assignedTeamName = matchTeam.name;
    }
    return { id: assignedTeamId, name: assignedTeamName };
  };

  const filteredPlayers = playerList.filter((p) => {
    const fullName = p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Player';
    const matchesSearch = fullName.toLowerCase().includes(searchTerm.toLowerCase());
    const roleNormalized = p.role?.toUpperCase();
    const matchesRole =
      selectedRole === 'ALL' ||
      roleNormalized === selectedRole ||
      (selectedRole === 'BATSMAN' && (roleNormalized === 'BATTER' || roleNormalized === 'BATSMAN')) ||
      (selectedRole === 'BOWLER' && roleNormalized === 'BOWLER') ||
      (selectedRole === 'ALL_ROUNDER' && (roleNormalized === 'ALL-ROUNDER' || roleNormalized === 'ALL_ROUNDER')) ||
      (selectedRole === 'WICKET_KEEPER' && (roleNormalized === 'WICKETKEEPER' || roleNormalized === 'WICKET_KEEPER'));

    const { id: teamId } = getPlayerTeam(p);
    const matchesTeam =
      selectedTeamFilter === 'ALL' ||
      (selectedTeamFilter === 'UNASSIGNED' && !teamId) ||
      teamId === selectedTeamFilter;

    return matchesSearch && matchesRole && matchesTeam;
  });

  const handleOpenAssignModal = (player: PlayerItem) => {
    const { id: teamId } = getPlayerTeam(player);
    setAssigningPlayer(player);
    setSelectedAssignTeamId(teamId || (teams[0]?.id ?? ''));
    setAssignError(null);
  };

  const handleSaveAssignment = async () => {
    if (!assigningPlayer || !selectedAssignTeamId) return;
    setAssignSubmitting(true);
    setAssignError(null);

    try {
      const res = await api.post<PlayerItem>(`/players/${assigningPlayer.id}/assign-team`, {
        teamId: selectedAssignTeamId,
      });

      if (res.success) {
        const targetTeam = teams.find((t) => t.id === selectedAssignTeamId);
        const teamName = targetTeam?.name || `Team ${selectedAssignTeamId}`;
        const playerName = assigningPlayer.name || `${assigningPlayer.firstName || ''} ${assigningPlayer.lastName || ''}`.trim() || 'Player';

        // Update local state immediately
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id === assigningPlayer.id) {
              return {
                ...p,
                teamId: selectedAssignTeamId,
                teamName: teamName,
                teams: [{ id: selectedAssignTeamId, name: teamName, isActive: true }],
              };
            }
            return p;
          })
        );

        setAssignSuccess(`Assigned ${playerName} to ${teamName}`);
        setAssigningPlayer(null);
        setTimeout(() => setAssignSuccess(null), 4000);
      } else {
        setAssignError(res.error?.message || 'Failed to assign team');
      }
    } catch (err: unknown) {
      setAssignError(err instanceof Error ? err.message : 'Error assigning player to team');
    } finally {
      setAssignSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {assignSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-sm font-semibold flex items-center justify-between animate-fade-in shadow-sm">
          <div className="flex items-center gap-2">
            <span>✓</span>
            <span>{assignSuccess}</span>
          </div>
          <button
            onClick={() => setAssignSuccess(null)}
            className="text-xs text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#f0f5fc]">Players</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Academy player registry, team squad allocations, and career performance records.
          </p>
        </div>
        <Link href="/teams">
          <Button variant="secondary" className="flex items-center gap-1.5 font-medium shadow-2xs">
            Manage Team Squads →
          </Button>
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="flex-1">
          <Input
            placeholder="Search players by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800"
          />
        </div>

        {/* Team Filter */}
        <div className="w-full sm:w-56">
          <select
            value={selectedTeamFilter}
            onChange={(e) => setSelectedTeamFilter(e.target.value)}
            className="w-full h-10 px-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs cursor-pointer"
          >
            <option value="ALL">All Teams (Any)</option>
            <option value="UNASSIGNED">⚠️ Unassigned Players</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                🛡️ {team.name}
              </option>
            ))}
          </select>
        </div>

        {/* Role Filter */}
        <div className="w-full sm:w-44">
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="w-full h-10 px-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs cursor-pointer"
          >
            <option value="ALL">All Roles</option>
            <option value="BATSMAN">Batter</option>
            <option value="BOWLER">Bowler</option>
            <option value="ALL_ROUNDER">All-rounder</option>
            <option value="WICKET_KEEPER">Wicketkeeper</option>
          </select>
        </div>

        {/* Reset */}
        {(searchTerm || selectedRole !== 'ALL' || selectedTeamFilter !== 'ALL') && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearchTerm('');
              setSelectedRole('ALL');
              setSelectedTeamFilter('ALL');
            }}
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            Reset Filters
          </Button>
        )}
      </div>

      {/* Players Directory (Bento Card) */}
      <BentoCard colSpan={12} variant="default">
        <BentoCardHeader
          tag="ROSTER"
          title="Registered Players"
          subtitle="Select any player to inspect verified stats, assign team squads, or view match performance logs."
          action={
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono tabular-nums">
              {filteredPlayers.length} {filteredPlayers.length === 1 ? 'player' : 'players'}
            </span>
          }
        />
        <BentoCardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredPlayers.length === 0 ? (
            <EmptyState
              title="No players found"
              description={
                searchTerm || selectedRole !== 'ALL' || selectedTeamFilter !== 'ALL'
                  ? 'No players matched your filter criteria.'
                  : 'Add players to your team squads to start tracking individual career records.'
              }
              actionLabel="Go to Teams"
              onAction={() => window.location.assign('/teams')}
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-[#0e1726]">
              {filteredPlayers.map((player) => {
                const name = player.name || `${player.firstName || ''} ${player.lastName || ''}`.trim() || 'Player';
                const roleClean = player.role?.replace('_', ' ') || 'Player';
                const { id: teamId, name: teamName } = getPlayerTeam(player);

                return (
                  <div
                    key={player.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Jersey / Initials Avatar */}
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center font-bold text-xs text-slate-800 dark:text-white tabular-nums flex-shrink-0 shadow-2xs">
                        {player.jerseyNumber ? `#${player.jerseyNumber}` : name.slice(0, 2).toUpperCase()}
                      </div>

                      {/* Name & Details */}
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                          <Link
                            href={`/players/${player.id}`}
                            className="hover:text-emerald-600 dark:hover:text-[#c7fa61] transition-colors truncate"
                          >
                            {name}
                          </Link>
                          {player.jerseyNumber && (
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              #{player.jerseyNumber}
                            </span>
                          )}
                        </div>

                        {/* Badges / Team Information */}
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                          <span className="text-emerald-600 dark:text-[#c7fa61] font-semibold">{roleClean}</span>

                          <span>•</span>

                          {teamName ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                              🛡️ {teamName}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                              ⚠️ Unassigned
                            </span>
                          )}

                          {player.battingStyle && (
                            <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                              • {player.battingStyle}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenAssignModal(player)}
                        className="text-xs font-semibold border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                        title="Assign or change player team"
                      >
                        ⇄ {teamName ? 'Change Team' : 'Assign Team'}
                      </Button>

                      <Link href={`/players/${player.id}`}>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Career Profile →
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </BentoCardContent>
      </BentoCard>

      {/* Assign Team Modal */}
      {assigningPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-[#0e1726] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Assign Team
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Allocate player to an academy team squad
                </p>
              </div>
              <button
                onClick={() => setAssigningPlayer(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {assignError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium">
                {assignError}
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Player Selected</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {assigningPlayer.name || `${assigningPlayer.firstName || ''} ${assigningPlayer.lastName || ''}`.trim()}
              </div>
              <div className="text-xs text-emerald-600 dark:text-[#c7fa61] font-medium">
                Role: {assigningPlayer.role?.replace('_', ' ')}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Target Team Squad
              </label>
              {teams.length === 0 ? (
                <div className="text-xs text-amber-600 dark:text-amber-400 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50">
                  No teams registered yet. Please create a team first in Teams & Squads.
                </div>
              ) : (
                <select
                  value={selectedAssignTeamId}
                  onChange={(e) => setSelectedAssignTeamId(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                >
                  <option value="" disabled>Select a team...</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      🛡️ {t.name} {t.shortName ? `(${t.shortName})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAssigningPlayer(null)}
                disabled={assignSubmitting}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveAssignment}
                disabled={assignSubmitting || !selectedAssignTeamId || teams.length === 0}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {assignSubmitting ? 'Assigning...' : 'Confirm Assignment'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
