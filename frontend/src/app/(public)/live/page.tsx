'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';

interface PublicMatchItem {
  matchId: string;
  publicToken: string;
  matchNumber?: number;
  tournamentId?: string | null;
  tournamentName: string;
  stage: string;
  team1: { id: string; name: string };
  team2: { id: string; name: string };
  team1Score?: { runs: number; overs: string; wickets: number } | null;
  team2Score?: { runs: number; overs: string; wickets: number } | null;
  venue?: string;
  date?: string;
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED' | string;
  result?: string | null;
  winnerId?: string | null;
  winMargin?: string | null;
}

export default function PublicLiveScoresPage() {
  const [matches, setMatches] = useState<PublicMatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchMatches = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ items: PublicMatchItem[] }>('/public/matches');
      if (res.success && res.data?.items) {
        setMatches(res.data.items);
      } else {
        setMatches([]);
      }
    } catch {
      // In local dev without backend, provide safe empty fallback
      setError('Live matches could not be fetched. The server may be offline.');
      setMatches([]);
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches(true);
    const interval = setInterval(() => fetchMatches(false), 15000); // 15s silent poll for public matches
    return () => clearInterval(interval);
  }, []);

  const filteredMatches = matches.filter((m) => {
    if (filter === 'LIVE' && m.status !== 'LIVE') return false;
    if (filter === 'UPCOMING' && m.status !== 'UPCOMING') return false;
    if (filter === 'COMPLETED' && m.status !== 'COMPLETED') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = `${m.team1.name} vs ${m.team2.name} ${m.tournamentName} ${m.venue || ''}`.toLowerCase();
      if (!matchName.includes(q)) return false;
    }
    return true;
  });

  const liveMatches = matches.filter((m) => m.status === 'LIVE');
  const upcomingMatches = matches.filter((m) => m.status === 'UPCOMING');
  const completedMatches = matches.filter((m) => m.status === 'COMPLETED');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col antialiased selection:bg-emerald-500/20 selection:text-emerald-950">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1 mr-2"
              title="Return to Role Selection"
            >
              <span>←</span>
              <span className="hidden sm:inline">Role Selection</span>
            </Link>
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              🏏
            </div>
            <div>
              <span className="font-semibold text-sm tracking-tight text-slate-900 block leading-tight">
                Live Cricket Scores
              </span>
              <span className="text-[10px] text-slate-500 hidden sm:block">
                Public Match Scorecards &amp; Updates
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Public Viewer
            </span>
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              Admin Login →
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Banner */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Live Match Center
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Follow real-time scores, ball-by-ball commentary, and tournament results.
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-slate-200/70 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({matches.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('LIVE')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  filter === 'LIVE'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live ({liveMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('UPCOMING')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filter === 'UPCOMING'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Upcoming ({upcomingMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('COMPLETED')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filter === 'COMPLETED'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Completed ({completedMatches.length})
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="mt-5 max-w-md">
            <input
              type="text"
              placeholder="Search by team, tournament, or venue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-2xs"
            />
          </div>
        </div>

        {/* Content Section */}
        {loading && matches.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse space-y-4 shadow-sm"
              >
                <div className="h-4 bg-slate-100 rounded w-1/3" />
                <div className="space-y-2">
                  <div className="h-5 bg-slate-100 rounded w-3/4" />
                  <div className="h-5 bg-slate-100 rounded w-2/3" />
                </div>
                <div className="h-8 bg-slate-100 rounded-lg w-full pt-4" />
              </div>
            ))}
          </div>
        ) : error && matches.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-md mx-auto shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto text-xl mb-3">
              ⚠️
            </div>
            <h3 className="font-semibold text-slate-900 text-sm">Unable to connect</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">{error}</p>
            <button
              type="button"
              onClick={() => fetchMatches(true)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-sm"
            >
              Retry Connection
            </button>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto text-xl mb-3">
              🏏
            </div>
            <h3 className="font-semibold text-slate-900 text-sm">No matches found</h3>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery
                ? 'Try a different search query or clear the filter.'
                : 'There are currently no public matches scheduled or completed.'}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 text-xs font-medium text-emerald-600 hover:text-emerald-700"
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMatches.map((m) => {
              const isLive = m.status === 'LIVE';
              const isCompleted = m.status === 'COMPLETED';

              return (
                <div
                  key={m.matchId}
                  className={`bg-white rounded-2xl border transition-all duration-150 p-6 flex flex-col justify-between shadow-sm hover:shadow-md ${
                    isLive
                      ? 'border-emerald-300 ring-1 ring-emerald-500/10'
                      : 'border-slate-200'
                  }`}
                >
                  <div>
                    {/* Card Top: Tournament & Status */}
                    <div className="flex items-center justify-between text-xs mb-3.5">
                      <span className="font-medium text-slate-500 truncate max-w-[180px]">
                        {m.tournamentName}
                      </span>
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 text-red-600 border border-red-200/60">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                          Live
                        </span>
                      ) : isCompleted ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60">
                          Upcoming
                        </span>
                      )}
                    </div>

                    {/* Match Teams & Scores */}
                    <div className="space-y-2.5 py-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {m.team1.name}
                        </span>
                        {m.team1Score ? (
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {m.team1Score.runs}/{m.team1Score.wickets}
                            <span className="text-xs text-slate-400 font-normal ml-1">
                              ({m.team1Score.overs} ov)
                            </span>
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {m.team2.name}
                        </span>
                        {m.team2Score ? (
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {m.team2Score.runs}/{m.team2Score.wickets}
                            <span className="text-xs text-slate-400 font-normal ml-1">
                              ({m.team2Score.overs} ov)
                            </span>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Result or Venue/Date */}
                    <div className="mt-3.5 pt-3 border-t border-slate-100 text-xs">
                      {m.result ? (
                        <p className="text-emerald-700 font-medium truncate">{m.result}</p>
                      ) : m.venue ? (
                        <p className="text-slate-500 truncate">📍 {m.venue}</p>
                      ) : (
                        <p className="text-slate-400">Match #{m.matchNumber || 1}</p>
                      )}
                    </div>
                  </div>

                  {/* Action Link */}
                  <div className="mt-5 pt-3">
                    <Link
                      href={`/live/${m.publicToken}`}
                      className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors shadow-xs ${
                        isLive
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {isLive ? (
                        <>
                          <span>Watch Live Scoreboard</span>
                          <span>→</span>
                        </>
                      ) : isCompleted ? (
                        <span>View Full Scorecard</span>
                      ) : (
                        <span>Match Preview</span>
                      )}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-200/80 bg-white/60 py-6 text-center text-xs text-slate-500 mt-12">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Cricket Scorecard Public Match Center</span>
          <span className="text-slate-400">Live ball-by-ball updates and verified tournament records</span>
        </div>
      </footer>
    </div>
  );
}
