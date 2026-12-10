'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/status-badge';
import { CardSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { api } from '@/lib/api';
import { generateScorecardPdf, ScorecardPdfData } from '@/lib/scorecard-pdf';

interface CompletedMatchItem {
  matchId: string;
  publicToken?: string;
  matchNumber?: number;
  tournamentId?: string | null;
  tournamentName?: string;
  stage?: string;
  team1: { id: string; name: string; shortName?: string };
  team2: { id: string; name: string; shortName?: string };
  team1Score?: { runs: number; overs: string; wickets: number } | null;
  team2Score?: { runs: number; overs: string; wickets: number } | null;
  venue?: string;
  date?: string;
  matchDate?: string;
  status: string;
  result?: string | null;
  winMargin?: string | null;
  winnerId?: string | null;
  winnerName?: string | null;
  pomPlayerId?: string | null;
  playerOfTheMatch?: { name: string; teamName?: string; summary?: string } | null;
}

export default function MatchHistoryPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<CompletedMatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    async function loadCompletedMatches() {
      setLoading(true);
      try {
        // Query completed matches
        const res = await api.get<{ items: CompletedMatchItem[] } | CompletedMatchItem[]>('/matches?status=COMPLETED');
        if (!ignore && res.success && res.data) {
          const raw = res.data;
          const list = Array.isArray(raw) ? raw : (raw as { items?: CompletedMatchItem[] }).items || [];

          // Also fetch all matches if completed list is empty, just in case status is stored as lowercase or FINALIZED
          let finalMatches = list.filter(
            (m) => m.status === 'COMPLETED' || m.status === 'FINALIZED'
          );

          if (finalMatches.length === 0) {
            const allRes = await api.get<{ items: CompletedMatchItem[] } | CompletedMatchItem[]>('/matches');
            if (allRes.success && allRes.data) {
              const allRaw = allRes.data;
              const allList = Array.isArray(allRaw) ? allRaw : (allRaw as { items?: CompletedMatchItem[] }).items || [];
              finalMatches = allList.filter(
                (m) =>
                  m.status?.toUpperCase() === 'COMPLETED' ||
                  m.status?.toUpperCase() === 'FINALIZED' ||
                  Boolean(m.result)
              );
            }
          }

          // Sort newest / most recently completed first
          finalMatches.sort((a, b) => {
            const dateA = new Date(a.date || a.matchDate || 0).getTime();
            const dateB = new Date(b.date || b.matchDate || 0).getTime();
            return dateB - dateA;
          });

          setMatches(finalMatches);
        }
      } catch {
        if (!ignore) setMatches([]);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadCompletedMatches();

    return () => {
      ignore = true;
    };
  }, []);

  const handleDownloadPdf = async (match: CompletedMatchItem) => {
    setDownloadingId(match.matchId);
    setDownloadError(null);

    try {
      // Fetch comprehensive scorecard details
      const res = await api.get<ScorecardPdfData>(`/matches/${match.matchId}/scorecard`);

      if (res.success && res.data && res.data.innings) {
        generateScorecardPdf(res.data);
      } else {
        // Fallback: construct standard structure from match card data if detailed innings is missing
        const fallbackData: ScorecardPdfData = {
          match: {
            matchId: match.matchId,
            tournamentName: match.tournamentName,
            stage: match.stage,
            matchNumber: match.matchNumber,
            venue: match.venue,
            date: match.date || match.matchDate,
            team1: match.team1,
            team2: match.team2,
            result: match.result,
            winnerName: match.winnerName,
            winMargin: match.winMargin,
            playerOfTheMatch: match.playerOfTheMatch,
          },
          innings: [],
        };

        if (match.team1Score) {
          fallbackData.innings.push({
            inningsNumber: 1,
            battingTeam: match.team1,
            bowlingTeam: match.team2,
            totalRuns: match.team1Score.runs,
            wicketsCount: match.team1Score.wickets,
            displayOvers: match.team1Score.overs,
            extras: { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 },
            batting: [],
            bowling: [],
          });
        }

        if (match.team2Score) {
          fallbackData.innings.push({
            inningsNumber: 2,
            battingTeam: match.team2,
            bowlingTeam: match.team1,
            totalRuns: match.team2Score.runs,
            wicketsCount: match.team2Score.wickets,
            displayOvers: match.team2Score.overs,
            extras: { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 },
            batting: [],
            bowling: [],
          });
        }

        generateScorecardPdf(fallbackData);
      }
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Failed to generate PDF. Please try again.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredMatches = matches.filter((m) => {
    if (!search) return true;
    const q = search.toLowerCase();
    const t1 = m.team1?.name?.toLowerCase() || '';
    const t2 = m.team2?.name?.toLowerCase() || '';
    const tour = m.tournamentName?.toLowerCase() || '';
    const venue = m.venue?.toLowerCase() || '';
    const result = m.result?.toLowerCase() || '';
    return t1.includes(q) || t2.includes(q) || tour.includes(q) || venue.includes(q) || result.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#f0f5fc]">
              Match History
            </h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              {matches.length} Completed
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Browse concluded fixtures, review comprehensive scorecards, and export official match PDFs.
          </p>
        </div>

        <Link href="/matches">
          <Button
            variant="outline"
            className="border-slate-300 dark:border-[#26364d] text-slate-700 dark:text-slate-200 hover:border-blue-500 text-xs font-semibold"
          >
            ← Live Matches & Fixtures
          </Button>
        </Link>
      </div>

      {/* Global Error Banner (if any) */}
      {downloadError && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between">
          <span>{downloadError}</span>
          <button
            onClick={() => setDownloadError(null)}
            className="text-rose-500 hover:text-rose-700 font-bold ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#111c2d] p-3 rounded-2xl border border-slate-200 dark:border-[#26364d] shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Input
            placeholder="Search by team, tournament, venue or outcome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs bg-slate-50 dark:bg-[#0e1726] border-slate-200 dark:border-[#26364d] rounded-xl"
          />
          <svg
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium px-2 self-center">
          Showing {filteredMatches.length} of {matches.length} matches
        </div>
      </div>

      {/* Matches Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : filteredMatches.length === 0 ? (
        <EmptyState
          title="No completed matches found"
          description={
            search
              ? 'No completed matches match your search criteria. Try a different keyword.'
              : 'Concluded matches will automatically appear here once finalized, complete with ball-by-ball scorecards and PDF exports.'
          }
          actionLabel="View All Fixtures"
          onAction={() => router.push('/matches')}
        />
      ) : (
        <BentoGrid columns={3} gap="md">
          {filteredMatches.map((m) => {
            const isDownloading = downloadingId === m.matchId;
            const matchDate = m.date || m.matchDate || 'Date unavailable';

            return (
              <BentoCard
                key={m.matchId}
                variant="default"
                className="flex flex-col justify-between"
              >
                <BentoCardHeader
                  tag={m.tournamentName || 'Bilateral Series'}
                  badge={<StatusBadge status="COMPLETED" />}
                  title={
                    <span className="text-sm font-bold truncate block">
                      {m.team1.name} <span className="text-slate-400 font-normal text-xs">vs</span> {m.team2.name}
                    </span>
                  }
                  subtitle={
                    <span>{matchDate} {m.venue ? `• ${m.venue}` : ''}</span>
                  }
                />

                <BentoCardContent className="space-y-4">
                  {/* Teams & Scores */}
                  <div className="space-y-2.5 py-1">
                    {/* Team 1 */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-black text-xs flex items-center justify-center shrink-0">
                          {m.team1.shortName || m.team1.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-[#f0f5fc] truncate">
                          {m.team1.name}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        {m.team1Score ? (
                          <div className="text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums">
                            {m.team1Score.runs}/{m.team1Score.wickets}
                            <span className="text-[11px] font-normal text-slate-400 ml-1">
                              ({m.team1Score.overs} ov)
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Score unavailable</span>
                        )}
                      </div>
                    </div>

                    {/* Team 2 */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-black text-xs flex items-center justify-center shrink-0">
                          {m.team2.shortName || m.team2.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-[#f0f5fc] truncate">
                          {m.team2.name}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        {m.team2Score ? (
                          <div className="text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums">
                            {m.team2Score.runs}/{m.team2Score.wickets}
                            <span className="text-[11px] font-normal text-slate-400 ml-1">
                              ({m.team2Score.overs} ov)
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Score unavailable</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Result Statement */}
                  <div className="p-2.5 bg-slate-50 dark:bg-[#0c1421] rounded-xl border border-slate-100 dark:border-[#1a293e]">
                    <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="truncate">
                        {m.result || (m.winnerName && m.winMargin ? `${m.winnerName} won by ${m.winMargin}` : 'Match completed')}
                      </span>
                    </div>
                    {m.playerOfTheMatch?.name && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 pl-5">
                        POM: <strong className="text-slate-700 dark:text-slate-300">{m.playerOfTheMatch.name}</strong>
                      </div>
                    )}
                  </div>

                  {/* Card Actions: Full Scorecard & Download PDF */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-[#1a293e]">
                    <Link
                      href={`/matches/${m.matchId}/scorecard`}
                      className="inline-flex items-center justify-center px-3 py-2 bg-slate-100 dark:bg-[#1a283b] hover:bg-slate-200 dark:hover:bg-[#22354e] text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition shadow-2xs"
                    >
                      Scorecard →
                    </Link>

                    <Button
                      variant="outline"
                      onClick={() => handleDownloadPdf(m)}
                      disabled={isDownloading}
                      className="border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-bold rounded-xl py-2 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="Download Official PDF Scorecard"
                    >
                      {isDownloading ? (
                        <>
                          <span className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                          <span>Exporting...</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                          <span>Download PDF</span>
                        </>
                      )}
                    </Button>
                  </div>
                </BentoCardContent>
              </BentoCard>
            );
          })}
        </BentoGrid>
      )}
    </div>
  );
}
