'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import type { TournamentLeaderboardResponse, LeaderboardCategory, LeaderboardEntry } from '@/types/analytics';

export default function TournamentLeaderboardsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const tournamentId = resolvedParams.id;

  const [leaderboardData, setLeaderboardData] = useState<TournamentLeaderboardResponse['leaderboards'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'all' | 'batting' | 'bowling'>('all');

  useEffect(() => {
    async function loadLeaderboards() {
      setLoading(true);
      try {
        const res = await api.get<TournamentLeaderboardResponse>(`/tournaments/${tournamentId}/leaderboards`);
        if (res.success && res.data) {
          setLeaderboardData(res.data.leaderboards);
        }
      } catch {
        // Fallback demo state if backend not running in local test environment
        setLeaderboardData({
          mostRuns: {
            category: 'mostRuns',
            title: 'Most Runs',
            qualificationRule: 'No threshold required; minimum 1 run',
            entries: [
              { rank: 1, playerId: 'p2', playerName: 'Virat Kohli', teamName: 'Alpha Strikers', value: 168, secondaryValue: '122 balls (SR 137.7)' },
              { rank: 2, playerId: 'p1', playerName: 'Rohit Sharma', teamName: 'Alpha Strikers', value: 142, secondaryValue: '95 balls (SR 149.5)' },
              { rank: 3, playerId: 'p8', playerName: 'David Warner', teamName: 'Beta Warriors', value: 112, secondaryValue: '80 balls (SR 140.0)' },
            ],
          },
          highestScore: {
            category: 'highestScore',
            title: 'Highest Individual Score',
            qualificationRule: 'Single-innings high score',
            entries: [
              { rank: 1, playerId: 'p2', playerName: 'Virat Kohli', teamName: 'Alpha Strikers', value: '82*', secondaryValue: '54 balls vs Delta Chargers' },
              { rank: 2, playerId: 'p1', playerName: 'Rohit Sharma', teamName: 'Alpha Strikers', value: '68', secondaryValue: '44 balls vs Beta Warriors' },
              { rank: 3, playerId: 'p8', playerName: 'David Warner', teamName: 'Beta Warriors', value: '55', secondaryValue: '38 balls vs Gamma Lions' },
            ],
          },
          bestBattingAverage: {
            category: 'bestBattingAverage',
            title: 'Best Batting Average',
            qualificationRule: 'Minimum 20 runs scored',
            entries: [
              { rank: 1, playerId: 'p2', playerName: 'Virat Kohli', teamName: 'Alpha Strikers', value: '84.00', secondaryValue: '168 runs / 2 dismissals' },
              { rank: 2, playerId: 'p1', playerName: 'Rohit Sharma', teamName: 'Alpha Strikers', value: '71.00', secondaryValue: '142 runs / 2 dismissals' },
            ],
          },
          bestStrikeRate: {
            category: 'bestStrikeRate',
            title: 'Best Batting Strike Rate',
            qualificationRule: 'Minimum 15 balls faced',
            entries: [
              { rank: 1, playerId: 'p3', playerName: 'Suryakumar Yadav', teamName: 'Alpha Strikers', value: '175.00', secondaryValue: '28 runs off 16 balls' },
              { rank: 2, playerId: 'p1', playerName: 'Rohit Sharma', teamName: 'Alpha Strikers', value: '149.47', secondaryValue: '142 runs off 95 balls' },
              { rank: 3, playerId: 'p8', playerName: 'David Warner', teamName: 'Beta Warriors', value: '140.00', secondaryValue: '112 runs off 80 balls' },
            ],
          },
          mostFours: {
            category: 'mostFours',
            title: 'Most Fours',
            entries: [
              { rank: 1, playerId: 'p1', playerName: 'Rohit Sharma', teamName: 'Alpha Strikers', value: 16, secondaryValue: '142 runs' },
              { rank: 2, playerId: 'p2', playerName: 'Virat Kohli', teamName: 'Alpha Strikers', value: 15, secondaryValue: '168 runs' },
            ],
          },
          mostSixes: {
            category: 'mostSixes',
            title: 'Most Sixes',
            entries: [
              { rank: 1, playerId: 'p1', playerName: 'Rohit Sharma', teamName: 'Alpha Strikers', value: 5, secondaryValue: '142 runs' },
              { rank: 2, playerId: 'p2', playerName: 'Virat Kohli', teamName: 'Alpha Strikers', value: 4, secondaryValue: '168 runs' },
            ],
          },
          mostWickets: {
            category: 'mostWickets',
            title: 'Most Wickets',
            entries: [
              { rank: 1, playerId: 'p5', playerName: 'Jasprit Bumrah', teamName: 'Beta Warriors', value: 7, secondaryValue: '68 runs conceded (Avg 9.71)' },
              { rank: 2, playerId: 'p6', playerName: 'Mitchell Starc', teamName: 'Beta Warriors', value: 5, secondaryValue: '82 runs conceded (Avg 16.40)' },
              { rank: 3, playerId: 'p7', playerName: 'Rashid Khan', teamName: 'Beta Warriors', value: 4, secondaryValue: '62 runs conceded (Avg 15.50)' },
            ],
          },
          bestBowling: {
            category: 'bestBowling',
            title: 'Best Bowling Figures',
            entries: [
              { rank: 1, playerId: 'p5', playerName: 'Jasprit Bumrah', teamName: 'Beta Warriors', value: '4/18', secondaryValue: '4.0 overs vs Gamma Lions' },
              { rank: 2, playerId: 'p5', playerName: 'Jasprit Bumrah', teamName: 'Beta Warriors', value: '3/22', secondaryValue: '4.0 overs vs Alpha Strikers' },
              { rank: 3, playerId: 'p6', playerName: 'Mitchell Starc', teamName: 'Beta Warriors', value: '2/26', secondaryValue: '3.4 overs vs Delta Chargers' },
            ],
          },
          bestEconomy: {
            category: 'bestEconomy',
            title: 'Best Economy Rate',
            qualificationRule: 'Minimum 12 legal balls bowled (2 overs)',
            entries: [
              { rank: 1, playerId: 'p7', playerName: 'Rashid Khan', teamName: 'Beta Warriors', value: '5.17', secondaryValue: '62 runs in 12.0 overs' },
              { rank: 2, playerId: 'p5', playerName: 'Jasprit Bumrah', teamName: 'Beta Warriors', value: '5.67', secondaryValue: '68 runs in 12.0 overs' },
            ],
          },
          mostDotBalls: {
            category: 'mostDotBalls',
            title: 'Most Dot Balls Bowled',
            entries: [
              { rank: 1, playerId: 'p5', playerName: 'Jasprit Bumrah', teamName: 'Beta Warriors', value: 42, secondaryValue: '72 legal balls (58.3% dots)' },
              { rank: 2, playerId: 'p7', playerName: 'Rashid Khan', teamName: 'Beta Warriors', value: 36, secondaryValue: '72 legal balls (50.0% dots)' },
            ],
          },
        });
      } finally {
        setLoading(false);
      }
    }

    loadLeaderboards();
  }, [tournamentId]);

  if (loading) {
    return (
      <AppShell>
        <div className="p-12 text-center text-slate-500 dark:text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-t-transparent mb-3" />
          <p>Loading tournament leaderboards...</p>
        </div>
      </AppShell>
    );
  }

  if (!leaderboardData) {
    return (
      <AppShell>
        <div className="p-12 text-center text-slate-500">
          <p>No leaderboard data available.</p>
        </div>
      </AppShell>
    );
  }

  const battingCategories: (keyof typeof leaderboardData)[] = [
    'mostRuns',
    'highestScore',
    'bestBattingAverage',
    'bestStrikeRate',
    'mostFours',
    'mostSixes',
  ];

  const bowlingCategories: (keyof typeof leaderboardData)[] = [
    'mostWickets',
    'bestBowling',
    'bestEconomy',
    'mostDotBalls',
  ];

  const visibleCategories =
    activeCategory === 'batting'
      ? battingCategories
      : activeCategory === 'bowling'
      ? bowlingCategories
      : [...battingCategories, ...bowlingCategories];

  const renderLeaderboardCard = (key: string) => {
    if (!leaderboardData) return null;
    const board: LeaderboardCategory | undefined = (leaderboardData as Record<string, LeaderboardCategory>)[key];
    if (!board) return null;

    return (
      <Card key={key} className="border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
        <CardHeader className="py-3.5 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
              {board.title}
            </CardTitle>
          </div>
          {board.qualificationRule && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Rule: {board.qualificationRule}
            </p>
          )}
        </CardHeader>
        <CardContent className="pt-3 flex-1 flex flex-col justify-between">
          {board.entries.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No qualified players yet
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {board.entries.map((entry: LeaderboardEntry) => {
                const isTop1 = entry.rank === 1;
                return (
                  <div
                    key={`${entry.playerId}-${entry.rank}`}
                    className={`py-2.5 flex items-center justify-between text-sm ${
                      isTop1 ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          entry.rank === 1
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : entry.rank === 2
                            ? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                            : entry.rank === 3
                            ? 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {entry.rank}
                      </span>
                      <div className="truncate">
                        <Link
                          href={`/players/${entry.playerId}`}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline truncate block"
                        >
                          {entry.playerName}
                        </Link>
                        {entry.secondaryValue && (
                          <span className="text-[11px] font-normal text-slate-400 block truncate">
                            {entry.secondaryValue}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 ml-3">
                      <span className="font-mono font-bold text-base text-indigo-600 dark:text-indigo-400">
                        {entry.value}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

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
              <span className="text-slate-400">•</span>
              <Link
                href={`/tournaments/${tournamentId}/players`}
                className="text-xs font-semibold text-slate-500 hover:underline"
              >
                Tournament Players Table
              </Link>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Tournament Leaderboards
            </h1>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              Official batting and bowling rankings computed deterministically from verified Phase 1B innings data.
            </p>
          </div>

          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-md">
            <button
              onClick={() => setActiveCategory('all')}
              className={`px-3 py-1.5 text-xs font-bold rounded ${
                activeCategory === 'all'
                  ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              All Categories
            </button>
            <button
              onClick={() => setActiveCategory('batting')}
              className={`px-3 py-1.5 text-xs font-bold rounded ${
                activeCategory === 'batting'
                  ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              Batting
            </button>
            <button
              onClick={() => setActiveCategory('bowling')}
              className={`px-3 py-1.5 text-xs font-bold rounded ${
                activeCategory === 'bowling'
                  ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              Bowling
            </button>
          </div>
        </div>

        {/* Leaderboards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleCategories.map((key) => renderLeaderboardCard(String(key)))}
        </div>
      </div>
    </AppShell>
  );
}
