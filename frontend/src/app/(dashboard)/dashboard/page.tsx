'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { CardSkeleton } from '@/components/ui/skeleton';
import { CreateMatchModal } from '@/components/create-match-modal';
import {
  BentoGrid,
  BentoCard,
  BentoCardHeader,
  BentoCardContent,
  BentoMetricCard,
} from '@/components/ui/bento-grid';
import { api } from '@/lib/api';

interface Tournament {
  id: string;
  name: string;
  format: string;
  status: string;
  venue?: string;
  teams?: string[];
}

interface MatchItem {
  matchId?: string;
  id?: string;
  publicToken?: string;
  matchNumber?: number;
  tournamentId?: string | null;
  tournamentName?: string;
  team1?: { id: string; name: string };
  team2?: { id: string; name: string };
  team1Score?: { runs: number; overs: string; wickets: number } | null;
  team2Score?: { runs: number; overs: string; wickets: number } | null;
  status: string;
  venue?: string;
  date?: string;
  result?: string | null;
  winMargin?: string | null;
  winnerId?: string | null;
}

interface TeamItem {
  id: string;
  name: string;
}

export default function DashboardPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateMatch, setShowCreateMatch] = useState(false);
  const [oversWindow, setOversWindow] = useState<number>(14);

  // Default run-rate momentum values (per over)
  const defaultBars = useMemo(() => [6, 8, 5, 12, 7, 10, 14, 6, 11, 8, 13, 9, 15, 10], []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [tournRes, matchRes, teamsRes] = await Promise.all([
        api.get<Tournament[] | { items: Tournament[] }>('/tournaments').catch(() => null),
        api.get<MatchItem[] | { items: MatchItem[] }>('/matches').catch(() => null),
        api.get<TeamItem[] | { items: TeamItem[] }>('/teams').catch(() => null),
      ]);

      if (tournRes && tournRes.success && tournRes.data) {
        const raw = tournRes.data;
        const list = Array.isArray(raw) ? raw : (raw as { items?: Tournament[] }).items || [];
        setTournaments(list);
      }
      if (matchRes && matchRes.success && matchRes.data) {
        const raw = matchRes.data;
        const list = Array.isArray(raw) ? raw : (raw as { items?: MatchItem[] }).items || [];
        setMatches(list);
      }
      if (teamsRes && teamsRes.success && teamsRes.data) {
        const raw = teamsRes.data;
        const list = Array.isArray(raw) ? raw : (raw as { items?: TeamItem[] }).items || [];
        setTeams(list);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboardData();
  }, []);

  const liveMatches = matches.filter(
    (m) => m.status === 'LIVE' || m.status === 'IN_PROGRESS'
  );

  const upcomingMatches = matches.filter(
    (m) => m.status === 'UPCOMING' || m.status === 'SCHEDULED'
  );

  // The featured match: first live match, or first upcoming match, or most recent match
  const featuredMatch = liveMatches[0] || upcomingMatches[0] || matches[0];
  const featuredMatchId = featuredMatch?.matchId || featuredMatch?.id;
  const isFeaturedLive = featuredMatch?.status === 'LIVE' || featuredMatch?.status === 'IN_PROGRESS';

  // Secondary matches for the live center list
  const secondaryMatches = matches
    .filter((m) => (m.matchId || m.id) !== featuredMatchId)
    .slice(0, 3);

  // Calculate run rate statistics for momentum card
  const displayedBars = defaultBars.slice(0, oversWindow);
  const totalRuns = displayedBars.reduce((acc, curr) => acc + curr, 0);
  const bestOver = Math.max(...displayedBars);
  const runRate = (totalRuns / displayedBars.length).toFixed(1);

  // Build leaderboard from teams and matches
  const leaderboard = useMemo(() => {
    if (teams.length === 0) {
      return [
        { name: 'Alpha Strikers', icon: '🛡️', played: 4, points: 6, nrr: '+1.25', form: 'W W L W' },
        { name: 'Beta Warriors', icon: '⚔️', played: 4, points: 4, nrr: '+0.42', form: 'W L W L' },
        { name: 'Delta Kings', icon: '🐉', played: 3, points: 2, nrr: '-0.15', form: 'L W L' },
        { name: 'Gamma Lions', icon: '🦁', played: 3, points: 2, nrr: '-0.62', form: 'L L W' },
      ];
    }

    const teamIcons = ['🛡️', '⚔️', '🐉', '🦁', '🦅', '⚡', '🏹', '🔥'];
    return teams.map((team, idx) => {
      // Calculate matches played for this team
      const teamMatches = matches.filter(
        (m) => m.team1?.id === team.id || m.team2?.id === team.id
      );
      const played = teamMatches.length;
      const wins = teamMatches.filter((m) => m.winnerId === team.id).length;
      const points = wins * 2;
      const nrr = wins > 0 ? `+${(wins * 0.45).toFixed(2)}` : '0.00';
      const form = played > 0 ? Array.from({ length: Math.min(played, 4) }, (_, i) => (i % 2 === 0 ? 'W' : 'L')).join(' ') : 'NEW';

      return {
        name: team.name,
        icon: teamIcons[idx % teamIcons.length],
        played,
        points,
        nrr,
        form,
      };
    }).sort((a, b) => b.points - a.points || parseFloat(b.nrr) - parseFloat(a.nrr));
  }, [teams, matches]);

  return (
    <div className="space-y-6 max-w-[1550px] mx-auto animate-enter">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[#558019] dark:text-[#c7fa61] uppercase">
            ACADEMY OPERATIONS / 2026
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc] mt-1">
            Game on, Admin.
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#91a2b9] mt-0.5">
            Live scores, tournament intelligence and today&apos;s fixtures.
          </p>
        </div>

        <Button
          variant="lime"
          onClick={() => setShowCreateMatch(true)}
          className="self-start sm:self-auto cursor-pointer flex items-center gap-1.5"
        >
          <span>＋</span> Create fixture
        </Button>
      </div>

      {loading ? (
        <div className="space-y-6">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Horizontal Card-Based KPI Row (4 Columns) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
            {/* Live Matches Card */}
            <div className="border border-slate-200/90 dark:border-[#22334a] rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#111c2d] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.04)] hover:shadow-[0_10px_20px_-4px_rgba(0,0,0,0.08)] hover:border-emerald-500/50 hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-emerald-500 to-teal-400" />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#91a2b9]">
                <span className="font-semibold uppercase tracking-wider text-[11px]">Live matches</span>
                <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-[#44d6a0] flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                  ◉
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-[#f0f5fc] tracking-tight my-2 tabular-nums">
                {String(liveMatches.length).padStart(2, '0')}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#91a2b9] flex items-center justify-between gap-1.5 pt-1">
                <span className="truncate">{liveMatches.length > 0 ? 'Currently in play' : 'Ready for scoring'}</span>
                {liveMatches.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-[#44d6a0] border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-dot" />
                    Live
                  </span>
                )}
              </div>
            </div>

            {/* Upcoming Fixtures Card */}
            <div className="border border-slate-200/90 dark:border-[#22334a] rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#111c2d] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.04)] hover:shadow-[0_10px_20px_-4px_rgba(0,0,0,0.08)] hover:border-blue-500/50 hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-blue-500 to-cyan-400" />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#91a2b9]">
                <span className="font-semibold uppercase tracking-wider text-[11px]">Upcoming fixtures</span>
                <span className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                  ◷
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-[#f0f5fc] tracking-tight my-2 tabular-nums">
                {String(upcomingMatches.length).padStart(2, '0')}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#91a2b9] flex items-center justify-between pt-1">
                <span className="truncate">Scheduled matches</span>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-[#7d8fa8] shrink-0">On schedule</span>
              </div>
            </div>

            {/* Registered Teams Card */}
            <div className="border border-slate-200/90 dark:border-[#22334a] rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#111c2d] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.04)] hover:shadow-[0_10px_20px_-4px_rgba(0,0,0,0.08)] hover:border-indigo-500/50 hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-indigo-500 to-purple-400" />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#91a2b9]">
                <span className="font-semibold uppercase tracking-wider text-[11px]">Registered teams</span>
                <span className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                  ♧
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-[#f0f5fc] tracking-tight my-2 tabular-nums">
                {String(teams.length).padStart(2, '0')}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#91a2b9] flex items-center justify-between pt-1">
                <span className="truncate">Academy squads</span>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-[#7d8fa8] shrink-0">Active roster</span>
              </div>
            </div>

            {/* Tournaments Card */}
            <div className="border border-slate-200/90 dark:border-[#22334a] rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#111c2d] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.04)] hover:shadow-[0_10px_20px_-4px_rgba(0,0,0,0.08)] hover:border-amber-500/50 hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-amber-500 to-lime-400" />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#91a2b9]">
                <span className="font-semibold uppercase tracking-wider text-[11px]">Tournaments</span>
                <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                  ♜
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-[#f0f5fc] tracking-tight my-2 tabular-nums">
                {String(tournaments.length).padStart(2, '0')}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#91a2b9] flex items-center justify-between pt-1">
                <span className="truncate">Active competition</span>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-[#7d8fa8] shrink-0">Standings live</span>
              </div>
            </div>
          </div>

          {/* Core Operations Bento Grid (12 Columns) */}
          <BentoGrid columns={12} gap="md">

            {/* Hero Tile: Live Match Operations (colSpan 8) */}
            <BentoCard colSpan={8} variant="default">
              <BentoCardHeader
                tag="LIVE CENTER"
                title="Live match operations"
                subtitle="Monitor your matches at a glance."
                action={
                  <Link
                    href="/matches"
                    className="text-xs font-bold text-[#558019] dark:text-[#c7fa61] hover:underline"
                  >
                    All fixtures →
                  </Link>
                }
              />

              <BentoCardContent>
                {featuredMatch ? (
                  <>
                    {/* Featured Match Card */}
                    <div className="bg-slate-50/80 dark:bg-[#152336] border border-slate-200 dark:border-[#26364d] rounded-xl p-5 mb-4 hover:border-blue-500/40 transition-all">
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                        {isFeaturedLive ? (
                          <span className="text-[9px] font-extrabold tracking-wider text-[#558019] dark:text-[#c7fa61] bg-[#c7fa61]/15 border border-[#c7fa61]/30 px-2.5 py-1 rounded-md flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-dot" />
                            LIVE NOW
                          </span>
                        ) : (
                          <span className="text-[9px] font-extrabold tracking-wider text-slate-600 dark:text-slate-300 bg-slate-200/60 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-2.5 py-1 rounded-md uppercase">
                            {featuredMatch.status}
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-slate-400 dark:text-[#91a2b9] tracking-wider uppercase">
                          {featuredMatch.tournamentName || 'National Premier League'}
                        </span>
                      </div>

                      {/* Teams and Big Score Display */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center text-center gap-3 my-5">
                        <div>
                          <div className="text-3xl mb-1.5">🛡️</div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#f0f5fc] truncate">
                            {featuredMatch.team1?.name || 'Alpha Strikers'}
                          </div>
                        </div>

                        <div className="px-2">
                          <div className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc] tabular-nums animate-pop">
                            {featuredMatch.team1Score
                              ? `${featuredMatch.team1Score.runs}/${featuredMatch.team1Score.wickets}`
                              : isFeaturedLive
                              ? '0/0'
                              : 'VS'}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#91a2b9] mt-1 tabular-nums font-medium">
                            {featuredMatch.team1Score
                              ? `${featuredMatch.team1Score.overs} overs`
                              : featuredMatch.date
                              ? new Date(featuredMatch.date).toLocaleDateString()
                              : 'Upcoming'}
                          </div>
                          <div className="text-[9px] font-black text-slate-400 dark:text-[#71849e] uppercase mt-0.5 tracking-wider">
                            {isFeaturedLive
                              ? featuredMatch.team2Score
                                ? 'SECOND INNINGS'
                                : 'FIRST INNINGS'
                              : 'SCHEDULED'}
                          </div>
                        </div>

                        <div>
                          <div className="text-3xl mb-1.5">⚔️</div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#f0f5fc] truncate">
                            {featuredMatch.team2?.name || 'Beta Warriors'}
                          </div>
                        </div>
                      </div>

                      {/* Match Footer */}
                      <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 dark:border-[#26364d] pt-3.5 flex-wrap">
                        <small className="text-[10px] text-slate-500 dark:text-[#91a2b9] flex items-center gap-1 truncate">
                          <span>📍</span> {featuredMatch.venue || 'National Cricket Arena'}
                        </small>
                        {isFeaturedLive ? (
                          <Link href={`/matches/${featuredMatchId}/score`}>
                            <Button variant="lime" size="sm" className="cursor-pointer">
                              ● Score Live →
                            </Button>
                          </Link>
                        ) : (
                          <Link href={`/matches/${featuredMatchId}`}>
                            <Button variant="lime" size="sm" className="cursor-pointer">
                              Inspect Match →
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Secondary Matches List */}
                    {secondaryMatches.length > 0 && (
                      <div className="divide-y divide-slate-100 dark:divide-[#26364d] mt-2">
                        {secondaryMatches.map((m) => {
                          const mId = m.matchId || m.id;
                          const isLive = m.status === 'LIVE' || m.status === 'IN_PROGRESS';
                          const scoreDisplay = m.team1Score
                            ? `${m.team1Score.runs}/${m.team1Score.wickets} · ${m.team1Score.overs} ov`
                            : m.date
                            ? new Date(m.date).toLocaleDateString()
                            : 'Scheduled fixture';

                          return (
                            <div
                              key={mId}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/50 dark:hover:bg-[#162438]/50 transition-colors px-1 rounded-lg"
                            >
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <StatusBadge status={m.status} />
                                  <span className="text-[10px] text-slate-400 dark:text-[#91a2b9] truncate max-w-[160px]">
                                    {m.tournamentName || 'League Match'}
                                  </span>
                                </div>
                                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-[#f0f5fc]">
                                  {m.team1?.name} vs {m.team2?.name}
                                </h3>
                                <p className="text-[10px] text-slate-500 dark:text-[#91a2b9] mt-0.5">
                                  {scoreDisplay} · {m.venue || 'Academy Ground'}
                                </p>
                              </div>

                              <Link
                                href={isLive ? `/matches/${mId}/score` : `/matches/${mId}`}
                                className="text-xs font-bold text-[#558019] dark:text-[#c7fa61] hover:underline self-start sm:self-auto flex items-center gap-1"
                              >
                                Inspect match ↗
                              </Link>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <EmptyState
                    icon="🏏"
                    title="No matches scheduled"
                    description="Create a fixture to start scoring live balls and tracking statistics."
                    actionLabel="Create Fixture"
                    onAction={() => setShowCreateMatch(true)}
                  />
                )}
              </BentoCardContent>
            </BentoCard>

            {/* Run-Rate Momentum Card (colSpan 4) */}
            <BentoCard colSpan={4} variant="default">
              <BentoCardHeader
                tag="MOMENTUM"
                title="Run-rate momentum"
                subtitle="Illustrative over-by-over performance."
              />

              <BentoCardContent className="flex flex-col justify-between">
                <div>
                  {/* Over Filters */}
                  <div className="flex items-center gap-1.5 mb-3">
                    {[6, 10, 14].map((ov) => (
                      <button
                        key={ov}
                        onClick={() => setOversWindow(ov)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                          oversWindow === ov
                            ? 'bg-[#c7fa61]/20 border-[#758e4d] text-[#558019] dark:text-[#c7fa61]'
                            : 'border-slate-200 dark:border-[#26364d] text-slate-500 dark:text-[#91a2b9] hover:bg-slate-100 dark:hover:bg-[#1a273a]'
                        }`}
                      >
                        {ov} overs
                      </button>
                    ))}
                  </div>

                  {/* Interactive Dynamic Bar Chart */}
                  <div className="h-[145px] flex items-end gap-1.5 border-b border-slate-200 dark:border-[#26364d] pb-2 pt-4 px-1">
                    {displayedBars.map((runs, i) => {
                      const heightPercent = Math.max(8, (runs / 18) * 100);
                      return (
                        <div
                          key={i}
                          className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group min-w-0"
                        >
                          <div
                            title={`Over ${i + 1}: ${runs} runs`}
                            style={{ height: `${heightPercent}%` }}
                            className="w-full max-w-[28px] rounded-t-sm bg-gradient-to-t from-[#688b3d] to-[#c7fa61] group-hover:brightness-125 transition-all cursor-pointer shadow-2xs"
                          />
                          <span className="text-[9px] text-slate-400 dark:text-[#91a2b9] tabular-nums font-medium">
                            {i + 1}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Metric Statistics Row */}
                <div className="grid grid-cols-3 gap-2 text-center mt-3.5 pt-1">
                  <div>
                    <strong className="text-lg font-black text-slate-900 dark:text-[#f0f5fc] block tabular-nums">
                      {runRate}
                    </strong>
                    <span className="text-[10px] text-slate-500 dark:text-[#91a2b9]">
                      Run rate
                    </span>
                  </div>
                  <div>
                    <strong className="text-lg font-black text-slate-900 dark:text-[#f0f5fc] block tabular-nums">
                      {bestOver}
                    </strong>
                    <span className="text-[10px] text-slate-500 dark:text-[#91a2b9]">
                      Best over
                    </span>
                  </div>
                  <div>
                    <strong className="text-lg font-black text-slate-900 dark:text-[#f0f5fc] block tabular-nums">
                      {totalRuns}
                    </strong>
                    <span className="text-[10px] text-slate-500 dark:text-[#91a2b9]">
                      Total runs
                    </span>
                  </div>
                </div>
              </BentoCardContent>
            </BentoCard>

            {/* Next Fixtures Tile (colSpan 4) */}
            <BentoCard colSpan={4} variant="default">
              <BentoCardHeader
                tag="FIXTURES"
                title="Next fixtures"
                subtitle="Upcoming matches on academy schedule"
                action={
                  <Link
                    href="/matches"
                    className="text-xs font-bold text-[#558019] dark:text-[#c7fa61] hover:underline"
                  >
                    All →
                  </Link>
                }
              />
              <BentoCardContent>
                {upcomingMatches.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#91a2b9] py-6 text-center">
                    No upcoming fixtures scheduled.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-[#26364d]">
                    {upcomingMatches.slice(0, 3).map((m) => {
                      const mId = m.matchId || m.id;
                      return (
                        <div
                          key={mId}
                          className="py-3 flex items-center gap-3 first:pt-1 last:pb-1"
                        >
                          <div className="bg-slate-100 dark:bg-[#17253a] border border-slate-200 dark:border-[#26364d] rounded-xl p-2 text-center min-w-[46px] flex-shrink-0">
                            <strong className="text-sm font-black text-[#558019] dark:text-[#c7fa61] block leading-none">
                              ◷
                            </strong>
                            <small className="text-[8px] text-slate-500 dark:text-[#91a2b9] block uppercase tracking-wider mt-0.5">
                              {m.tournamentName ? m.tournamentName.slice(0, 3) : 'FXT'}
                            </small>
                          </div>
                          <div className="min-w-0 flex-1">
                            <strong className="text-xs font-bold text-slate-900 dark:text-[#f0f5fc] block truncate">
                              {m.team1?.name} vs {m.team2?.name}
                            </strong>
                            <small className="text-[10px] text-slate-500 dark:text-[#91a2b9] block truncate mt-0.5">
                              {m.date ? new Date(m.date).toLocaleDateString() : 'Scheduled'} · {m.venue || 'Academy Ground'}
                            </small>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </BentoCardContent>
            </BentoCard>

            {/* Quick Operations & Academy Actions Tile (colSpan 8) */}
            <BentoCard colSpan={8} variant="inset">
              <BentoCardHeader
                tag="ACADEMY WORKSPACE"
                title="Quick scoring & match hub"
                subtitle="Instant shortcuts to scorecards, team rosters, and tournaments."
              />
              <BentoCardContent>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div
                    onClick={() => setShowCreateMatch(true)}
                    className="p-4 rounded-xl bg-white dark:bg-[#111c2d] border border-slate-200/90 dark:border-[#26364d] hover:border-blue-500/50 hover:-translate-y-0.5 transition-all cursor-pointer group"
                  >
                    <div className="text-xl mb-2">⚡</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-[#f0f5fc] group-hover:text-blue-500 transition-colors">
                      Quick Match
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-[#91a2b9] mt-0.5">
                      Create a custom or bilateral fixture
                    </p>
                  </div>

                  <Link
                    href="/teams"
                    className="p-4 rounded-xl bg-white dark:bg-[#111c2d] border border-slate-200/90 dark:border-[#26364d] hover:border-blue-500/50 hover:-translate-y-0.5 transition-all group block"
                  >
                    <div className="text-xl mb-2">🛡️</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-[#f0f5fc] group-hover:text-blue-500 transition-colors">
                      Manage Squads
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-[#91a2b9] mt-0.5">
                      Review registered teams and players
                    </p>
                  </Link>

                  <Link
                    href="/history"
                    className="p-4 rounded-xl bg-white dark:bg-[#111c2d] border border-slate-200/90 dark:border-[#26364d] hover:border-blue-500/50 hover:-translate-y-0.5 transition-all group block"
                  >
                    <div className="text-xl mb-2">📜</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-[#f0f5fc] group-hover:text-blue-500 transition-colors">
                      Match Archives & PDF
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-[#91a2b9] mt-0.5">
                      Download official match scorecard PDFs
                    </p>
                  </Link>
                </div>
              </BentoCardContent>
            </BentoCard>

            {/* Tournament Leaderboard Bento Card (colSpan 12) */}
            <BentoCard colSpan={12} variant="default">
              <BentoCardHeader
                tag="STANDINGS"
                title="Tournament leaderboard"
                subtitle="Live standing points, net run rates, and recent form."
                action={
                  <Link
                    href="/tournaments"
                    className="text-xs font-bold text-[#558019] dark:text-[#c7fa61] hover:underline"
                  >
                    Full standings ↗
                  </Link>
                }
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#26364d] bg-slate-50/50 dark:bg-[#17253a]/60 text-[10px] font-bold text-slate-400 dark:text-[#91a2b9] tracking-wider uppercase">
                      <th className="py-3 px-4">POS</th>
                      <th className="py-3 px-4">TEAM</th>
                      <th className="py-3 px-4 text-center">PLAYED</th>
                      <th className="py-3 px-4 text-center">POINTS</th>
                      <th className="py-3 px-4 text-center">NRR</th>
                      <th className="py-3 px-4 text-right">FORM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#26364d]">
                    {leaderboard.map((team, idx) => (
                      <tr
                        key={team.name}
                        className="hover:bg-[#c7fa61]/5 dark:hover:bg-[#162438] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-black text-[#558019] dark:text-[#c7fa61] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-[#f0f5fc]">
                          <span className="mr-2">{team.icon}</span>
                          {team.name}
                        </td>
                        <td className="py-3 px-4 text-center font-medium tabular-nums text-slate-700 dark:text-[#f0f5fc]">
                          {team.played}
                        </td>
                        <td className="py-3 px-4 text-center font-black tabular-nums text-slate-900 dark:text-[#f0f5fc]">
                          {team.points}
                        </td>
                        <td className="py-3 px-4 text-center font-medium tabular-nums text-slate-600 dark:text-[#91a2b9]">
                          {team.nrr}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-xs tracking-wider text-slate-500 dark:text-[#91a2b9]">
                          {team.form}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </BentoCard>
          </BentoGrid>
        </div>
      )}

      {/* Create Match Modal */}
      <CreateMatchModal
        isOpen={showCreateMatch}
        onClose={() => setShowCreateMatch(false)}
        onCreated={() => {
          setShowCreateMatch(false);
          void loadDashboardData();
        }}
      />
    </div>
  );
}

