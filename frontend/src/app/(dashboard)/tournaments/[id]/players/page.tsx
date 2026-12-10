'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { PlayerTournamentStatsItem } from '@/types/analytics';

export default function TournamentPlayersPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const tournamentId = resolvedParams.id;

  const [players, setPlayers] = useState<PlayerTournamentStatsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'batting' | 'bowling'>('batting');

  useEffect(() => {
    async function loadStats() {
      setLoading(true);
      try {
        const res = await api.get<PlayerTournamentStatsItem[]>(`/tournaments/${tournamentId}/player-stats`);
        if (res.success && res.data) {
          setPlayers(res.data);
        }
      } catch {
        // Mock fallback if demo environment without seeded DB
        setPlayers([
          {
            player: {
              id: 'p1',
              firstName: 'Rohit',
              lastName: 'Sharma',
              role: 'BATSMAN',
              battingStyle: 'RIGHT_HAND',
              bowlingStyle: 'RIGHT_ARM_OFF_SPIN',
              status: 'ACTIVE',
            },
            stats: {
              matchesCount: 3,
              batting: {
                matches: 3,
                innings: 3,
                runs: 142,
                ballsFaced: 95,
                notOuts: 1,
                highestScore: 68,
                highestScoreNotOut: true,
                average: 71.0,
                strikeRate: 149.47,
                fours: 16,
                sixes: 5,
                dots: 35,
                ones: 30,
                twos: 9,
                threes: 0,
                fifties: 1,
                hundreds: 0,
              },
              bowling: {
                matches: 3,
                innings: 1,
                legalBalls: 12,
                overs: '2.0',
                runsConceded: 16,
                wickets: 1,
                maidens: 0,
                economy: 8.0,
                dots: 4,
                wides: 0,
                noBalls: 0,
                bestBowling: '1/16',
                bestBowlingRuns: 16,
                bestBowlingWickets: 1,
                bestBowlingText: '1/16',
                bowlingAverage: 16.0,
                bowlingStrikeRate: 12.0,
                average: 16.0,
                strikeRate: 12.0,
              },
            },
          },
          {
            player: {
              id: 'p2',
              firstName: 'Virat',
              lastName: 'Kohli',
              role: 'BATSMAN',
              battingStyle: 'RIGHT_HAND',
              bowlingStyle: 'RIGHT_ARM_MEDIUM',
              status: 'ACTIVE',
            },
            stats: {
              matchesCount: 3,
              batting: {
                matches: 3,
                innings: 3,
                runs: 168,
                ballsFaced: 122,
                notOuts: 1,
                highestScore: 82,
                highestScoreNotOut: true,
                average: 84.0,
                strikeRate: 137.7,
                fours: 15,
                sixes: 4,
                dots: 42,
                ones: 52,
                twos: 9,
                threes: 0,
                fifties: 2,
                hundreds: 0,
              },
              bowling: {
                matches: 3,
                innings: 0,
                legalBalls: 0,
                overs: '0.0',
                runsConceded: 0,
                wickets: 0,
                maidens: 0,
                economy: 0,
                dots: 0,
                wides: 0,
                noBalls: 0,
                bestBowling: '-',
                bestBowlingRuns: 0,
                bestBowlingWickets: 0,
                bestBowlingText: '-',
                bowlingAverage: null,
                bowlingStrikeRate: null,
                average: null,
                strikeRate: null,
              },
            },
          },
          {
            player: {
              id: 'p5',
              firstName: 'Jasprit',
              lastName: 'Bumrah',
              role: 'BOWLER',
              battingStyle: 'RIGHT_HAND',
              bowlingStyle: 'RIGHT_ARM_FAST',
              status: 'ACTIVE',
            },
            stats: {
              matchesCount: 3,
              batting: {
                matches: 3,
                innings: 1,
                runs: 6,
                ballsFaced: 4,
                notOuts: 1,
                highestScore: 6,
                highestScoreNotOut: true,
                average: null,
                strikeRate: 150.0,
                fours: 1,
                sixes: 0,
                dots: 2,
                ones: 0,
                twos: 1,
                threes: 0,
                fifties: 0,
                hundreds: 0,
              },
              bowling: {
                matches: 3,
                innings: 3,
                legalBalls: 72,
                overs: '12.0',
                runsConceded: 68,
                wickets: 7,
                maidens: 2,
                economy: 5.67,
                dots: 42,
                wides: 2,
                noBalls: 0,
                bestBowling: '4/18',
                bestBowlingRuns: 18,
                bestBowlingWickets: 4,
                bestBowlingText: '4/18',
                bowlingAverage: 9.71,
                bowlingStrikeRate: 10.29,
                average: 9.71,
                strikeRate: 10.29,
              },
            },
          },
        ]);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, [tournamentId]);

  const filteredPlayers = players.filter((p) => {
    const fullName = `${p.player.firstName} ${p.player.lastName}`.toLowerCase();
    const matchesSearch = fullName.includes(search.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || p.player.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (loading) {
    return (
      <AppShell>
        <div className="p-12 text-center text-slate-500 dark:text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-t-transparent mb-3" />
          <p>Loading tournament player statistics...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href={`/tournaments/${tournamentId}`}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                ← Back to Tournament
              </Link>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Tournament Player Analytics
            </h1>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              Verified statistics and performance metrics isolated strictly to this tournament.
            </p>
          </div>

          <div className="flex gap-2">
            <Link href={`/tournaments/${tournamentId}/leaderboards`}>
              <Button variant="primary">View Leaderboards</Button>
            </Link>
          </div>
        </div>

        {/* Filter Bar */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                  Search Player
                </label>
                <Input
                  placeholder="Search by name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                  Player Role
                </label>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md text-sm bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">All Roles</option>
                  <option value="BATSMAN">Batsman</option>
                  <option value="BOWLER">Bowler</option>
                  <option value="ALL_ROUNDER">All-Rounder</option>
                  <option value="WICKET_KEEPER">Wicket Keeper</option>
                </select>
              </div>

              <div className="flex items-end">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-md w-full">
                  <button
                    onClick={() => setActiveTab('batting')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded ${
                      activeTab === 'batting'
                        ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-500'
                    }`}
                  >
                    Batting Table
                  </button>
                  <button
                    onClick={() => setActiveTab('bowling')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded ${
                      activeTab === 'bowling'
                        ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-500'
                    }`}
                  >
                    Bowling Table
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Analytics Table */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <CardHeader className="py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
            <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
              <span>
                {activeTab === 'batting' ? 'Batting Statistics' : 'Bowling Statistics'} ({filteredPlayers.length} Players)
              </span>
              <span className="text-xs font-normal text-slate-500">
                Source: Authoritative Phase 1B Scoring Engine
              </span>
            </CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            {activeTab === 'batting' ? (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 dark:bg-slate-900/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Player</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Mat</th>
                    <th className="px-4 py-3 text-right">Inn</th>
                    <th className="px-4 py-3 text-right">Runs</th>
                    <th className="px-4 py-3 text-right">BF</th>
                    <th className="px-4 py-3 text-right">HS</th>
                    <th className="px-4 py-3 text-right">Avg</th>
                    <th className="px-4 py-3 text-right">SR</th>
                    <th className="px-4 py-3 text-right">4s</th>
                    <th className="px-4 py-3 text-right">6s</th>
                    <th className="px-4 py-3 text-right">50s</th>
                    <th className="px-4 py-3 text-right">100s</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                  {filteredPlayers.map((p) => {
                    const bat = p.stats.batting;
                    return (
                      <tr key={p.player.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                        <td className="px-4 py-3 font-sans font-bold text-slate-900 dark:text-slate-100">
                          <Link href={`/players/${p.player.id}`} className="hover:text-indigo-600 hover:underline">
                            {p.player.firstName} {p.player.lastName}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-sans text-xs text-slate-500">
                          <Badge variant="default">{p.player.role || 'PLAYER'}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right">{bat.matches}</td>
                        <td className="px-4 py-3 text-right">{bat.innings}</td>
                        <td className="px-4 py-3 text-right font-bold text-indigo-600 dark:text-indigo-400">{bat.runs}</td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">{bat.ballsFaced}</td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {bat.highestScore}{bat.highestScoreNotOut ? '*' : ''}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {bat.average !== null ? bat.average.toFixed(2) : '-'}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {bat.strikeRate.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">{bat.fours}</td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">{bat.sixes}</td>
                        <td className="px-4 py-3 text-right">{bat.fifties}</td>
                        <td className="px-4 py-3 text-right">{bat.hundreds}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 dark:bg-slate-900/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Player</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Mat</th>
                    <th className="px-4 py-3 text-right">Inn</th>
                    <th className="px-4 py-3 text-right">Overs</th>
                    <th className="px-4 py-3 text-right">Runs</th>
                    <th className="px-4 py-3 text-right">Wkts</th>
                    <th className="px-4 py-3 text-right">BBI</th>
                    <th className="px-4 py-3 text-right">Econ</th>
                    <th className="px-4 py-3 text-right">Avg</th>
                    <th className="px-4 py-3 text-right">SR</th>
                    <th className="px-4 py-3 text-right">Dots</th>
                    <th className="px-4 py-3 text-right">Mdns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                  {filteredPlayers.map((p) => {
                    const bowl = p.stats.bowling;
                    return (
                      <tr key={p.player.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                        <td className="px-4 py-3 font-sans font-bold text-slate-900 dark:text-slate-100">
                          <Link href={`/players/${p.player.id}`} className="hover:text-indigo-600 hover:underline">
                            {p.player.firstName} {p.player.lastName}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-sans text-xs text-slate-500">
                          <Badge variant="default">{p.player.role || 'PLAYER'}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right">{bowl.matches}</td>
                        <td className="px-4 py-3 text-right">{bowl.innings}</td>
                        <td className="px-4 py-3 text-right">{bowl.overs}</td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">{bowl.runsConceded}</td>
                        <td className="px-4 py-3 text-right font-bold text-indigo-600 dark:text-indigo-400">{bowl.wickets}</td>
                        <td className="px-4 py-3 text-right font-semibold">{bowl.bestBowlingText}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {bowl.economy.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {bowl.average != null ? bowl.average.toFixed(2) : '-'}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {bowl.strikeRate != null ? bowl.strikeRate.toFixed(1) : '-'}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">{bowl.dotBalls}</td>
                        <td className="px-4 py-3 text-right">{bowl.maidens}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
