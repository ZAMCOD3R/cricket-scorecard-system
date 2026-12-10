'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent, BentoMetricCard } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { api } from '@/lib/api';

interface Tournament {
  id: string;
  name: string;
  description?: string;
  format: string;
  maxTeams: number;
  oversPerInnings: number;
  status: 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'DRAFT';
  stage: 'LEAGUE' | 'KNOCKOUT' | 'COMPLETED';
  venue?: string;
  qualificationCount: number;
  startDate?: string;
  endDate?: string;
}

interface RegisteredTeam {
  teamId: string;
  name: string;
}

interface AcademyTeam {
  id: string;
  name: string;
  shortName: string;
}

interface Fixture {
  matchId: string;
  matchNumber: number;
  team1Id: string;
  team2Id: string;
  stage: 'LEAGUE' | 'SEMI_FINAL' | 'FINAL';
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'ABANDONED';
  venue?: string;
  winnerId?: string | null;
  winMargin?: string | null;
}

interface Standing {
  rank: number;
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  netRunRate: number;
}

export default function TournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const tournamentId = resolvedParams.id;

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registeredTeams, setRegisteredTeams] = useState<RegisteredTeam[]>([]);
  const [academyTeams, setAcademyTeams] = useState<AcademyTeam[]>([]);
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'teams' | 'fixtures' | 'matches' | 'standings' | 'knockout'>('overview');

  // Add Teams Modal
  const [isAddTeamsOpen, setIsAddTeamsOpen] = useState(false);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [addingTeams, setAddingTeams] = useState(false);
  const [addTeamError, setAddTeamError] = useState<string | null>(null);

  // Fixture generation
  const [generatingFixtures, setGeneratingFixtures] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [tournRes, regTeamsRes, acadTeamsRes, fixRes, standRes] = await Promise.all([
        api.get<Tournament>(`/tournaments/${tournamentId}`),
        api.get<RegisteredTeam[]>(`/tournaments/${tournamentId}/teams`),
        api.get<AcademyTeam[]>('/teams'),
        api.get<Fixture[]>(`/tournaments/${tournamentId}/fixtures`),
        api.get<Standing[]>(`/tournaments/${tournamentId}/standings`),
      ]);

      if (tournRes.success && tournRes.data) {
        setTournament(tournRes.data);
      } else {
        setError('Tournament not found');
      }

      setRegisteredTeams(regTeamsRes.success && regTeamsRes.data ? regTeamsRes.data : []);
      setAcademyTeams(acadTeamsRes.success && acadTeamsRes.data ? acadTeamsRes.data : []);
      setFixtures(fixRes.success && fixRes.data ? fixRes.data : []);
      setStandings(standRes.success && standRes.data ? standRes.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tournament');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [tournamentId]);

  const handleRegisterSelectedTeams = async () => {
    if (selectedTeamIds.length === 0) {
      setAddTeamError('Select at least one team');
      return;
    }

    try {
      setAddingTeams(true);
      setAddTeamError(null);

      for (const teamId of selectedTeamIds) {
        await api.post(`/tournaments/${tournamentId}/teams`, { teamId });
      }

      setSelectedTeamIds([]);
      setIsAddTeamsOpen(false);
      await loadData();
    } catch (err) {
      setAddTeamError(err instanceof Error ? err.message : 'Failed to register teams');
    } finally {
      setAddingTeams(false);
    }
  };

  const handleGenerateFixtures = async () => {
    try {
      setGeneratingFixtures(true);
      const res = await api.post<Fixture[]>(`/tournaments/${tournamentId}/fixtures`, {});
      if (res.success && res.data) {
        setFixtures(res.data);
        setActiveTab('fixtures');
        await loadData();
      } else {
        alert(!res.success ? res.error.message : 'Failed to generate fixtures. Minimum 4 teams required.');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to generate fixtures');
    } finally {
      setGeneratingFixtures(false);
    }
  };

  const getTeamName = (teamId: string) => {
    const fromReg = registeredTeams.find((t) => t.teamId === teamId);
    if (fromReg) return fromReg.name;
    const fromAcad = academyTeams.find((t) => t.id === teamId);
    if (fromAcad) return fromAcad.name;
    return `Team ${teamId.slice(0, 6)}`;
  };

  const unassignedAcademyTeams = academyTeams.filter(
    (at) => !registeredTeams.some((rt) => rt.teamId === at.id)
  );

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-emerald-600 border-t-transparent mb-3" />
        <p className="text-slate-400 text-sm">Loading tournament workspace...</p>
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center">
        <Alert type="error">{error || 'Tournament not found'}</Alert>
        <Link href="/tournaments" className="inline-block mt-4 text-emerald-400 hover:underline text-sm">
          ← Back to Tournaments
        </Link>
      </div>
    );
  }

  const completedMatches = fixtures.filter((f) => f.status === 'COMPLETED');
  const upcomingMatches = fixtures.filter((f) => f.status !== 'COMPLETED');

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Link href="/tournaments" className="hover:text-emerald-400">Tournaments</Link>
        <span>/</span>
        <span className="text-slate-200">{tournament.name}</span>
      </div>

      {/* Header Bento Card */}
      <BentoCard colSpan={12} variant="featured" className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">{tournament.name}</h1>
              <Badge variant={tournament.status === 'COMPLETED' ? 'default' : 'success'}>
                {tournament.status}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mt-2">
              <span>Format: <strong className="text-slate-700 dark:text-slate-200">{tournament.format}</strong></span>
              <span>Overs: <strong className="text-slate-700 dark:text-slate-200">{tournament.oversPerInnings}</strong></span>
              {tournament.venue && <span>Venue: <strong className="text-slate-700 dark:text-slate-200">{tournament.venue}</strong></span>}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAddTeamsOpen(true)}
              className="text-xs font-semibold"
            >
              + Add Teams ({registeredTeams.length}/{tournament.maxTeams})
            </Button>
            {registeredTeams.length >= 4 && fixtures.length === 0 && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleGenerateFixtures}
                disabled={generatingFixtures}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {generatingFixtures ? 'Generating...' : '⚡ Generate Fixtures'}
              </Button>
            )}
          </div>
        </div>

        {/* Bento Metric Cards Row */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-[#1a293e]">
          <BentoGrid columns={4} gap="sm">
            <BentoMetricCard
              label="Registered Teams"
              value={registeredTeams.length}
              icon="🛡️"
              hint={`Max ${tournament.maxTeams} teams`}
            />
            <BentoMetricCard
              label="Total Fixtures"
              value={fixtures.length}
              icon="◷"
              hint="Scheduled matches"
            />
            <BentoMetricCard
              label="Completed Matches"
              value={completedMatches.length}
              icon="✓"
              trend={fixtures.length > 0 ? `${Math.round((completedMatches.length / fixtures.length) * 100)}% done` : undefined}
            />
            <BentoMetricCard
              label="Upcoming Matches"
              value={upcomingMatches.length}
              icon="◉"
              hint="Awaiting play"
            />
          </BentoGrid>
        </div>
      </BentoCard>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-6 text-sm font-medium overflow-x-auto">
        {(['overview', 'teams', 'fixtures', 'matches', 'standings', 'knockout'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-3 capitalize transition-colors whitespace-nowrap ${
              activeTab === tab
                ? 'text-emerald-400 font-semibold border-b-2 border-emerald-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab === 'standings' ? 'Points Table' : tab}
            {tab === 'teams' && ` (${registeredTeams.length})`}
            {tab === 'fixtures' && ` (${fixtures.length})`}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <Card className="border-slate-800 bg-slate-900 p-6">
            <h3 className="text-base font-semibold text-white mb-2">Tournament Workflow Guide</h3>
            <div className="space-y-3 text-xs text-slate-300">
              <div className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${registeredTeams.length >= 4 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                  1
                </span>
                <span>Register Academy Teams (Minimum 4 required to generate league fixtures)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${fixtures.length > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                  2
                </span>
                <span>Generate League Fixtures & Schedule Match Venues</span>
              </div>
              <div className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${completedMatches.length > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                  3
                </span>
                <span>Open Match Center → Toss → Playing XI → Ball-by-ball Live Scoring</span>
              </div>
              <div className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${tournament.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                  4
                </span>
                <span>Inspect Points Table, NRR, and Knockout Bracket</span>
              </div>
            </div>
          </Card>

          {fixtures.length > 0 && (
            <Card className="border-slate-800 bg-slate-900 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-white">Upcoming Fixtures</h3>
                <button onClick={() => setActiveTab('fixtures')} className="text-xs text-emerald-400 hover:underline">
                  View All ({fixtures.length}) →
                </button>
              </div>
              <div className="space-y-3">
                {fixtures.slice(0, 3).map((f) => (
                  <div key={f.matchId} className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div>
                      <span className="text-xs text-slate-500 font-mono">Match #{f.matchNumber}</span>
                      <div className="font-semibold text-white text-sm">
                        {getTeamName(f.team1Id)} vs {getTeamName(f.team2Id)}
                      </div>
                    </div>
                    <Link
                      href={`/matches/${f.matchId}`}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold"
                    >
                      Manage Match →
                    </Link>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Tab: Teams */}
      {activeTab === 'teams' && (
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <CardTitle className="text-lg text-white">Registered Teams</CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                Teams competing in {tournament.name}
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsAddTeamsOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
            >
              + Add Academy Team
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            {registeredTeams.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-slate-800 rounded-lg">
                <div className="text-3xl mb-2">🏏</div>
                <h4 className="text-sm font-semibold text-white">No teams registered yet</h4>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Add teams from your academy to participate in this tournament.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddTeamsOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                >
                  + Add Teams
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {registeredTeams.map((t, idx) => (
                  <div
                    key={t.teamId}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-slate-500">#{idx + 1}</span>
                      <div className="h-10 w-10 rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400 flex items-center justify-center font-bold text-xs">
                        {t.name.slice(0, 3).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-semibold text-white text-sm">{t.name}</h4>
                        <span className="text-[11px] text-emerald-400 font-medium">Registered</span>
                      </div>
                    </div>
                    <Link
                      href={`/teams/${t.teamId}`}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Squad →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab: Fixtures & Matches */}
      {(activeTab === 'fixtures' || activeTab === 'matches') && (
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <CardTitle className="text-lg text-white">Tournament Fixtures & Matches</CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                {fixtures.length} matches scheduled
              </p>
            </div>
            {registeredTeams.length >= 4 && fixtures.length === 0 && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleGenerateFixtures}
                disabled={generatingFixtures}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
              >
                {generatingFixtures ? 'Generating...' : '⚡ Generate Fixtures'}
              </Button>
            )}
          </CardHeader>
          <CardContent className="pt-6">
            {fixtures.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-slate-800 rounded-lg">
                <div className="text-3xl mb-2">📅</div>
                <h4 className="text-sm font-semibold text-white">No fixtures generated yet</h4>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  {registeredTeams.length < 4
                    ? `Register at least 4 teams first (currently ${registeredTeams.length})`
                    : 'Generate the round-robin schedule for your registered teams.'}
                </p>
                {registeredTeams.length >= 4 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleGenerateFixtures}
                    disabled={generatingFixtures}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                  >
                    Generate Fixtures Now
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {fixtures.map((f) => (
                  <div
                    key={f.matchId}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          Match #{f.matchNumber}
                        </span>
                        <span className="text-xs text-slate-400 uppercase font-semibold">
                          {f.stage}
                        </span>
                        <Badge
                          variant={
                            f.status === 'COMPLETED'
                              ? 'default'
                              : f.status === 'LIVE'
                              ? 'danger'
                              : 'warning'
                          }
                          className="text-[10px]"
                        >
                          {f.status}
                        </Badge>
                      </div>
                      <div className="text-base font-bold text-white mt-1">
                        {getTeamName(f.team1Id)} <span className="text-slate-500 font-normal">vs</span> {getTeamName(f.team2Id)}
                      </div>
                      {f.winnerId && (
                        <div className="text-xs text-emerald-400 font-medium mt-1">
                          Winner: {getTeamName(f.winnerId)} {f.winMargin ? `(${f.winMargin})` : ''}
                        </div>
                      )}
                    </div>

                    <Link href={`/matches/${f.matchId}`}>
                      <Button
                        variant="primary"
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Manage Match →
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab: Standings / Points Table */}
      {activeTab === 'standings' && (
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader className="pb-4 border-b border-slate-800">
            <CardTitle className="text-lg text-white">Tournament Points Table</CardTitle>
            <p className="text-xs text-slate-400 mt-0.5">
              Net Run Rate (NRR) and qualification standings
            </p>
          </CardHeader>
          <CardContent className="pt-6">
            {standings.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                Points table will populate once matches and fixtures are generated.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] uppercase tracking-wider text-slate-400 bg-slate-950/70 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Team</th>
                      <th className="py-2.5 px-3 text-center">P</th>
                      <th className="py-2.5 px-3 text-center">W</th>
                      <th className="py-2.5 px-3 text-center">L</th>
                      <th className="py-2.5 px-3 text-center">T/NR</th>
                      <th className="py-2.5 px-3 text-center font-bold text-white">PTS</th>
                      <th className="py-2.5 px-3 text-right">NRR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {standings.map((s) => (
                      <tr key={s.teamId} className="hover:bg-slate-950/40">
                        <td className="py-3 px-3 font-mono font-bold text-white">{s.rank}</td>
                        <td className="py-3 px-3 font-semibold text-white">{s.teamName}</td>
                        <td className="py-3 px-3 text-center">{s.played}</td>
                        <td className="py-3 px-3 text-center text-emerald-400">{s.won}</td>
                        <td className="py-3 px-3 text-center text-rose-400">{s.lost}</td>
                        <td className="py-3 px-3 text-center">{s.tied + s.noResult}</td>
                        <td className="py-3 px-3 text-center font-bold text-white">{s.points}</td>
                        <td className={`py-3 px-3 text-right font-mono ${s.netRunRate >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {s.netRunRate > 0 ? `+${s.netRunRate.toFixed(3)}` : s.netRunRate.toFixed(3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab: Knockout */}
      {activeTab === 'knockout' && (
        <Card className="border-slate-800 bg-slate-900 p-6 text-center text-slate-400 text-sm">
          <p>Knockout stage bracket will be seeded automatically after league fixtures conclude.</p>
        </Card>
      )}

      {/* Add Teams Modal */}
      {isAddTeamsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white">Add Academy Teams</h3>
              <button
                type="button"
                onClick={() => setIsAddTeamsOpen(false)}
                className="text-slate-400 hover:text-white p-1 text-lg leading-none"
              >
                ✕
              </button>
            </div>

            {addTeamError && <Alert type="error">{addTeamError}</Alert>}

            <p className="text-xs text-slate-400">
              Select existing academy teams to register in this tournament:
            </p>

            {unassignedAcademyTeams.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                {academyTeams.length === 0 ? (
                  <div>
                    <p>No teams exist in your academy yet.</p>
                    <Link href="/teams?action=create" className="text-emerald-400 hover:underline mt-2 inline-block">
                      + Create Academy Team First
                    </Link>
                  </div>
                ) : (
                  <p>All academy teams are already registered in this tournament.</p>
                )}
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-800 rounded-lg p-3">
                {unassignedAcademyTeams.map((team) => {
                  const checked = selectedTeamIds.includes(team.id);
                  return (
                    <label
                      key={team.id}
                      className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                        checked ? 'bg-emerald-950/40 border border-emerald-800/60' : 'hover:bg-slate-800/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTeamIds([...selectedTeamIds, team.id]);
                          } else {
                            setSelectedTeamIds(selectedTeamIds.filter((id) => id !== team.id));
                          }
                        }}
                        className="rounded border-slate-700 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <div className="text-sm font-semibold text-white">{team.name}</div>
                        <div className="text-xs text-slate-400 font-mono">{team.shortName}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddTeamsOpen(false)}
                disabled={addingTeams}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleRegisterSelectedTeams}
                disabled={addingTeams || unassignedAcademyTeams.length === 0}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
              >
                {addingTeams ? 'Adding...' : `Add Selected Teams (${selectedTeamIds.length})`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
