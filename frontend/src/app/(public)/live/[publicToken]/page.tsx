'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { RealtimeChannel } from '@supabase/supabase-js';
import { api } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';
import { OverTimeline, BallEventItem } from '@/components/over-timeline';
import { ScorecardFullView, ScorecardInningsData } from '@/components/scorecard-full-view';
import { MatchResultCard } from '@/components/match-result-card';
import {
  BentoGrid,
  BentoCard,
  BentoCardHeader,
  BentoCardContent,
} from '@/components/ui/bento-grid';
import { MomentumMapData, MomentumPhase, MatchSummaryData, PlayerInsightData } from '@/types/ai';

// Lazy-load non-critical modals and charts to optimize public mobile bundle & TTI
const QrModal = dynamic(() => import('@/components/qr-modal').then((m) => m.QrModal), { ssr: false });
const CricketMomentumMap = dynamic(
  () => import('@/components/ai/CricketMomentumMap').then((m) => m.CricketMomentumMap),
  { ssr: false, loading: () => <div className="p-6 text-center text-xs text-slate-400">Loading Momentum Map...</div> }
);
const PhaseBreakdownModal = dynamic(
  () => import('@/components/ai/PhaseBreakdownModal').then((m) => m.PhaseBreakdownModal),
  { ssr: false }
);
const AiMatchAnalystCard = dynamic(
  () => import('@/components/ai/AiMatchAnalystCard').then((m) => m.AiMatchAnalystCard),
  { ssr: false }
);
const PlayerInsightsModal = dynamic(
  () => import('@/components/ai/PlayerInsightsModal').then((m) => m.PlayerInsightsModal),
  { ssr: false }
);
const AskYourScorecard = dynamic(
  () => import('@/components/ai/AskYourScorecard').then((m) => m.AskYourScorecard),
  { ssr: false }
);

interface BatterScore {
  playerId: string;
  name: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOnStrike: boolean;
}

interface BowlerScore {
  playerId: string;
  name: string;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  maidens: number;
}

interface DeliveryBall {
  sequenceNumber: number;
  label: string;
  runsBatter: number;
  runsExtra: number;
  deliveryType: string;
  isWicket: boolean;
}

interface PublicScoreboardData {
  match: {
    matchId: string;
    publicToken: string;
    tournamentId?: string | null;
    tournamentName: string;
    matchNumber?: number;
    stage: string;
    venue?: string;
    matchDate?: string;
    status: string;
    oversPerInnings: number;
    team1: { id: string; name: string; shortName?: string };
    team2: { id: string; name: string; shortName?: string };
    result?: string | null;
    winnerId?: string | null;
    winnerName?: string | null;
    winMargin?: string | null;
    tossWinnerId?: string | null;
    tossDecision?: string | null;
    playerOfTheMatch?: {
      id: string;
      name: string;
      teamName: string;
      summary: string;
    } | null;
    pomPlayerId?: string | null;
  };
  currentInnings?: {
    inningsId: string;
    inningsNumber: number;
    battingTeam: { id: string; name: string };
    bowlingTeam: { id: string; name: string };
    totalRuns: number;
    wicketsCount: number;
    legalBallsCount: number;
    displayOvers: string;
    currentRunRate: string;
    status: string;
    targetRuns: number | null;
    runsRequired: number | null;
    ballsRemaining: number | null;
    requiredRunRate: string | null;
    striker: BatterScore | null;
    nonStriker: BatterScore | null;
    currentBowler: BowlerScore | null;
    recentBalls: DeliveryBall[];
    lastOverDeliveries: DeliveryBall[];
    extras: {
      total: number;
      wides: number;
      noBalls: number;
      byes: number;
      legByes: number;
    };
    currentPartnership?: {
      runs: number;
      balls: number;
    } | null;
    ballEvents?: BallEventItem[];
    playerNames?: Record<string, string>;
  } | null;
  inningsSummary: Array<{
    inningsNumber: number;
    battingTeamName: string;
    totalRuns: number;
    wicketsCount: number;
    displayOvers: string;
    status: string;
  }>;
  scorecard?: {
    match: any;
    innings: ScorecardInningsData[];
    summary?: any;
  } | null;
}

export default function PublicLiveScoreboardPage() {
  const params = useParams();
  const router = useRouter();
  const publicToken = (params?.publicToken as string) || '';

  const [data, setData] = useState<PublicScoreboardData | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'LIVE' | 'RECONNECTING' | 'STALE'>('LIVE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  // Top Tabs: Live, Scorecard, Momentum Map, AI Insights, Info
  const [mainTab, setMainTab] = useState<'LIVE' | 'SCORECARD' | 'MOMENTUM_MAP' | 'AI_INSIGHTS' | 'INFO'>('LIVE');
  const [momentumData, setMomentumData] = useState<MomentumMapData | null>(null);
  const [aiSummary, setAiSummary] = useState<MatchSummaryData | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<MomentumPhase | null>(null);
  const [isPhaseModalOpen, setIsPhaseModalOpen] = useState(false);
  const [selectedPlayerInsight, setSelectedPlayerInsight] = useState<PlayerInsightData | null>(null);
  const [isPlayerInsightOpen, setIsPlayerInsightOpen] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isPlayerInsightLoading, setIsPlayerInsightLoading] = useState(false);

  const isMountedRef = useRef(true);

  const fetchPublicAiData = useCallback(async () => {
    if (!publicToken) return;
    setIsAiLoading(true);
    try {
      const [sumRes, momRes] = await Promise.allSettled([
        api.post<MatchSummaryData>(`/public/matches/${publicToken}/summary`, {}),
        api.get<MomentumMapData>(`/public/matches/${publicToken}/momentum`),
      ]);

      if (isMountedRef.current) {
        if (sumRes.status === 'fulfilled' && sumRes.value.success && sumRes.value.data) {
          setAiSummary(sumRes.value.data);
        }
        if (momRes.status === 'fulfilled' && momRes.value.success && momRes.value.data) {
          setMomentumData(momRes.value.data);
        }
      }
    } catch {
      // Safe catch for spectator view
    } finally {
      if (isMountedRef.current) {
        setIsAiLoading(false);
      }
    }
  }, [publicToken]);

  useEffect(() => {
    if (mainTab === 'AI_INSIGHTS' || mainTab === 'MOMENTUM_MAP') {
      void fetchPublicAiData();
    }
  }, [mainTab, fetchPublicAiData]);

  const handleSelectPhase = async (phase: MomentumPhase) => {
    setSelectedPhase(phase);
    setIsPhaseModalOpen(true);
    try {
      const res = await api.get<MomentumPhase>(
        `/public/matches/${publicToken}/momentum/phases/${phase.phaseId}`
      );
      if (isMountedRef.current && res.success && res.data) {
        setSelectedPhase(res.data);
      }
    } catch {
      // Use local phase details
    }
  };

  const handleViewPlayerInsight = async (playerId: string) => {
    setIsPlayerInsightLoading(true);
    setIsPlayerInsightOpen(true);
    try {
      const res = await api.post<PlayerInsightData>(`/public/matches/${publicToken}/insights`, {
        playerId,
      });
      if (isMountedRef.current && res.success && res.data) {
        setSelectedPlayerInsight(res.data);
      }
    } catch {
      // Handled in modal
    } finally {
      if (isMountedRef.current) {
        setIsPlayerInsightLoading(false);
      }
    }
  };

  // Fetch authoritative state from backend
  const fetchAuthoritativeState = useCallback(async (isManual = false) => {
    if (!publicToken) {
      if (isMountedRef.current) {
        setError('No public match token provided.');
        setLoading(false);
      }
      return;
    }

    if (isManual) setIsRefreshing(true);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const res = await api.get<PublicScoreboardData>(`/public/matches/${publicToken}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (isMountedRef.current && res.success && res.data) {
        setData(res.data);
        setError(null);
        setConnectionStatus('LIVE');
        setSecondsAgo(0);
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        setData((current) => {
          if (!current) {
            setError(err instanceof Error ? err.message : 'Match could not be loaded.');
          }
          return current;
        });
        setConnectionStatus('STALE');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [publicToken]);

  // Initial load, Supabase Realtime subscription & polling setup
  useEffect(() => {
    isMountedRef.current = true;
    void fetchAuthoritativeState();

    let supabaseChannel: RealtimeChannel | null = null;
    const client = getSupabaseClient();

    if (client && publicToken) {
      const channelName = `match_${publicToken}`;
      supabaseChannel = client
        .channel(channelName)
        .on(
          'broadcast',
          { event: 'score_update' },
          (message: { type: string; event: string; payload: PublicScoreboardData }) => {
            if (isMountedRef.current && message?.payload) {
              setData(message.payload);
              setConnectionStatus('LIVE');
              setSecondsAgo(0);
            }
          }
        )
        .subscribe((status: string) => {
          if (isMountedRef.current) {
            if (status === 'SUBSCRIBED') {
              setConnectionStatus('LIVE');
            } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              setConnectionStatus('RECONNECTING');
            }
          }
        });
    }

    // Polling fallback every 2.5s for spectator updates
    const pollInterval = setInterval(() => {
      if (autoRefresh) {
        void fetchAuthoritativeState();
      }
    }, 2500);

    // Seconds-ago counter
    const tickInterval = setInterval(() => {
      setSecondsAgo((prev) => prev + 1);
    }, 1000);

    return () => {
      isMountedRef.current = false;
      clearInterval(pollInterval);
      clearInterval(tickInterval);
      if (supabaseChannel && client) {
        void client.removeChannel(supabaseChannel);
      }
    };
  }, [publicToken, autoRefresh, fetchAuthoritativeState]);

  // Aggregate player names across innings
  const playerNamesMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!data) return map;

    if (data.scorecard?.innings) {
      for (const inn of data.scorecard.innings) {
        for (const b of inn.batting || []) {
          if (b.playerId && b.playerName) map.set(b.playerId, b.playerName);
        }
        for (const bowl of inn.bowling || []) {
          if (bowl.playerId && bowl.playerName) map.set(bowl.playerId, bowl.playerName);
        }
      }
    }

    if (data.currentInnings?.striker) {
      map.set(data.currentInnings.striker.playerId, data.currentInnings.striker.name);
    }
    if (data.currentInnings?.nonStriker) {
      map.set(data.currentInnings.nonStriker.playerId, data.currentInnings.nonStriker.name);
    }
    if (data.currentInnings?.currentBowler) {
      map.set(data.currentInnings.currentBowler.playerId, data.currentInnings.currentBowler.name);
    }
    if (data.currentInnings?.playerNames) {
      Object.entries(data.currentInnings.playerNames).forEach(([id, name]) => {
        if (id && name) map.set(id, name);
      });
    }

    return map;
  }, [data]);

  const playerNamesObj = useMemo(() => {
    const obj: Record<string, string> = {};
    playerNamesMap.forEach((v, k) => (obj[k] = v));
    return obj;
  }, [playerNamesMap]);

  // Share functionality with native navigator.share or clipboard fallback
  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({
          title: data ? `${data.match.team1.name} vs ${data.match.team2.name} - Live Scorecard` : 'Live Scorecard',
          text: 'Follow live ball-by-ball score and commentary on Cricket Scorecard!',
          url,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } else {
      setIsQrOpen(true);
    }
  };

  // Helper for short team code
  const getShortName = (name?: string) => {
    if (!name) return 'TEAM';
    const words = name.split(' ');
    if (words.length > 1) {
      return words.map((w) => w[0]).join('').slice(0, 5).toUpperCase();
    }
    return name.slice(0, 4).toUpperCase();
  };

  // 1. Loading State Screen
  if (loading && !data) {
    return (
      <div
        className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center antialiased"
        style={{
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", "Inter", sans-serif',
        }}
      >
        <div className="relative mb-6">
          <div className="w-14 h-14 rounded-full border-3 border-emerald-500/20 border-t-emerald-500 animate-spin" />
        </div>
        <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
          Connecting to Live Scoreboard...
        </h2>
        <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">
          Loading live ball-by-ball updates and verified match statistics.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchAuthoritativeState(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white transition-all duration-200 shadow-sm"
          >
            Retry Connection
          </button>
          <Link
            href="/live"
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white active:scale-95 transition-all duration-200 bg-slate-900 border border-slate-800"
          >
            Back to Match List
          </Link>
        </div>
      </div>
    );
  }

  // 2. Error / Not Found Screen
  if (error || !data) {
    return (
      <div
        className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center antialiased"
        style={{
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", "Inter", sans-serif',
        }}
      >
        <div className="max-w-md w-full p-6 sm:p-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-400 mx-auto mb-4 border border-slate-700/50">
            <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white mb-2">Match Not Found</h2>
          <p className="text-xs sm:text-sm text-slate-400 mb-6 leading-relaxed">
            {error || 'This live match token is invalid, has expired, or the match has not been scheduled yet.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => void fetchAuthoritativeState(true)}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white transition-all duration-200 shadow-sm"
            >
              Try Again
            </button>
            <Link
              href="/live"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 transition-all duration-200 border border-slate-700"
            >
              Browse Public Matches
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { match, currentInnings, inningsSummary, scorecard } = data;
  const isScheduled = match.status === 'UPCOMING';

  const inn1 = scorecard?.innings?.find((i) => i.inningsNumber === 1);
  const inn2 = scorecard?.innings?.find((i) => i.inningsNumber === 2);
  const isSecondInnings = currentInnings?.inningsNumber === 2 || (currentInnings?.targetRuns !== null && currentInnings?.targetRuns !== undefined);
  const isInn1Completed = inn1 && inn1.status === 'COMPLETED';
  const hasInn2Started = isSecondInnings && currentInnings?.inningsNumber === 2 && ((currentInnings.ballEvents?.length ?? 0) > 0 || currentInnings.legalBallsCount > 0);
  const isInningsBreak = isInn1Completed && !hasInn2Started && match.status !== 'COMPLETED';
  const isCompleted = match.status === 'COMPLETED' && (hasInn2Started || (inn2 && inn2.status === 'COMPLETED'));
  const isLive = (match.status === 'LIVE' || (!isScheduled && !isCompleted)) && !isInningsBreak;

  // Toss details text
  const tossText = match.tossWinnerId
    ? `${match.tossWinnerId === match.team1?.id ? match.team1?.name : match.team2?.name} (${
        match.tossDecision === 'BAT' ? 'Batting' : 'Bowling'
      })`
    : 'Not Recorded';

  return (
    <div
      className="dark min-h-screen bg-[#060b13] text-slate-100 flex flex-col antialiased selection:bg-emerald-500 selection:text-white"
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", "Inter", sans-serif',
      }}
    >
      {/* 1. Header (Sticky) */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-xl border-b border-slate-800/80 px-3 sm:px-6 py-2.5 sm:py-3 transition-all duration-200">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          {/* Left: Back Link & Match Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/live"
              className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white hover:border-slate-700 hover:bg-slate-800/80 active:scale-95 transition-all duration-200 shrink-0"
              title="Back to Live Scores List"
            >
              ←
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-xs sm:text-sm text-white tracking-tight truncate max-w-[180px] sm:max-w-[280px]">
                  {match.tournamentName || 'Cricket Match'}
                </span>
                {match.stage && (
                  <span className="hidden xs:inline-block text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/60">
                    {match.stage}
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400 truncate">
                {match.venue || `Match #${match.matchNumber || 1}`}
              </p>
            </div>
          </div>

          {/* Right: Status Pill & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Live Indicator Pill */}
            <div
              className={`px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold tracking-wider uppercase flex items-center gap-1.5 transition-all duration-200 ${
                isCompleted
                  ? 'bg-slate-900 border border-slate-700 text-slate-300'
                  : isLive
                  ? 'bg-emerald-950/80 border border-emerald-500/50 text-emerald-400 shadow-xs'
                  : 'bg-amber-950/80 border border-amber-500/50 text-amber-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCompleted
                    ? 'bg-slate-400'
                    : isLive
                    ? 'bg-emerald-400 animate-ping'
                    : 'bg-amber-400'
                }`}
              />
              <span>{isCompleted ? 'FINAL' : isInningsBreak ? 'INNINGS BREAK' : isLive ? 'LIVE' : 'UPCOMING'}</span>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => void fetchAuthoritativeState(true)}
              disabled={isRefreshing}
              className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800/80 text-slate-200 hover:text-white active:scale-95 transition-all duration-200 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
              title="Refresh live score"
            >
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-500 ${isRefreshing ? 'animate-spin text-emerald-400' : 'text-slate-300'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span className="hidden sm:inline font-medium">Refresh</span>
            </button>

            {/* Share / QR Button */}
            <button
              type="button"
              onClick={handleShare}
              className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 text-white transition-all duration-200 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
              title="Share or Scan QR"
            >
              {copiedLink ? (
                <svg className="w-3.5 h-3.5 text-white animate-in zoom-in-75 duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
              )}
              <span className="hidden sm:inline font-medium">{copiedLink ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Cricinfo/Cricbuzz Tabs: Live, Scorecard, Momentum, AI Insights, Info */}
      <nav className="bg-slate-900/70 border-b border-slate-800/80 sticky top-[53px] sm:top-[57px] z-30 backdrop-blur-md transition-all duration-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 flex items-center justify-between">
          <div className="flex space-x-1 sm:space-x-1.5 py-2">
            <button
              type="button"
              onClick={() => setMainTab('LIVE')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold tracking-normal transition-all duration-200 ease-out active:scale-95 flex items-center ${
                mainTab === 'LIVE'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              Live Match
            </button>
            <button
              type="button"
              onClick={() => setMainTab('SCORECARD')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold tracking-normal transition-all duration-200 ease-out active:scale-95 flex items-center ${
                mainTab === 'SCORECARD'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              Scorecard
            </button>
            <button
              type="button"
              onClick={() => setMainTab('MOMENTUM_MAP')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold tracking-normal transition-all duration-200 ease-out active:scale-95 flex items-center ${
                mainTab === 'MOMENTUM_MAP'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              Momentum
            </button>
            <button
              type="button"
              onClick={() => setMainTab('AI_INSIGHTS')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold tracking-normal transition-all duration-200 ease-out active:scale-95 flex items-center ${
                mainTab === 'AI_INSIGHTS'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              AI Insights
            </button>
            <button
              type="button"
              onClick={() => setMainTab('INFO')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold tracking-normal transition-all duration-200 ease-out active:scale-95 flex items-center ${
                mainTab === 'INFO'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              Info
            </button>
          </div>

          {/* Sync indicator */}
          <div className="hidden sm:flex items-center text-[10px] text-slate-400 font-mono">
            {autoRefresh ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync (2s)
              </span>
            ) : (
              <span>Paused</span>
            )}
            <span className="mx-1.5 text-slate-600">•</span>
            <span>{secondsAgo < 5 ? 'Just updated' : `${secondsAgo}s ago`}</span>
          </div>
        </div>
      </nav>

      {/* 3. Main Content Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 pb-24 overflow-x-hidden">
        {/* COMPLETED MATCH RESULT SCREEN */}
        {isCompleted && (
          <MatchResultCard
            match={{
              matchId: match.matchId,
              tournamentName: match.tournamentName,
              team1: match.team1,
              team2: match.team2,
              winnerId: match.winnerId,
              winnerName: match.winnerName,
              winMargin: match.winMargin,
              result: match.result,
              status: match.status,
              playerOfTheMatch: match.playerOfTheMatch || scorecard?.summary?.playerOfTheMatch,
            }}
            inningsSummary={inningsSummary}
            summary={scorecard?.summary}
            onViewScorecard={() => setMainTab('SCORECARD')}
          />
        )}

        {/* TAB 1: LIVE MATCH OVERVIEW (Matching Screenshot 1 & 2) */}
        {mainTab === 'LIVE' && currentInnings && (
          <div className="space-y-6">
            {/* Premium Stadium Hero Live Score Card */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#0e1726]/95 via-[#09111e]/98 to-[#060b13] border border-[#1b2b44] shadow-[0_16px_48px_rgba(0,0,0,0.65)] p-5 sm:p-7 space-y-5 transition-all duration-300 hover:border-[#223758] group">
              {/* Top ambient highlight line */}
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400/60 to-transparent" />
              
              {/* Subtle ambient lighting glows behind score */}
              <div className="pointer-events-none absolute -top-24 -left-20 w-80 h-80 rounded-full bg-blue-600/10 blur-[100px]" />
              <div className="pointer-events-none absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-emerald-600/10 blur-[100px]" />

              {/* Line 1: Previous Innings Muted Score */}
              {isSecondInnings && inn1 && (
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-400 tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                  <span>1st Innings:</span>
                  <span className="text-slate-200 font-mono font-bold">
                    {getShortName(inn1.battingTeam.name)} {inn1.totalRuns} - {inn1.wicketsCount} ({inn1.displayOvers})
                  </span>
                </div>
              )}

              {/* Line 2: Prominent Active Innings Score + CRR + REQ */}
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-sky-200 tracking-tight drop-shadow-sm font-sans tabular-nums transition-all">
                    {getShortName(currentInnings.battingTeam.name)} {currentInnings.totalRuns} - {currentInnings.wicketsCount}{' '}
                    <span className="text-xl sm:text-2xl md:text-3xl font-semibold text-slate-400 font-sans">
                      ({currentInnings.displayOvers})
                    </span>
                  </h2>
                </div>

                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
                  <div className="px-3.5 py-1.5 rounded-xl bg-[#111e30]/90 border border-[#1e3452] shadow-xs flex items-center gap-1.5 backdrop-blur-xs">
                    <span className="text-slate-400 uppercase text-[10px] sm:text-[11px] tracking-wider font-semibold">CRR</span>
                    <span className="text-white font-mono font-bold text-sm sm:text-base tabular-nums">{currentInnings.currentRunRate}</span>
                  </div>
                  {currentInnings.requiredRunRate && currentInnings.requiredRunRate !== 'N/A' && (
                    <div className="px-3.5 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 shadow-xs flex items-center gap-1.5 backdrop-blur-xs">
                      <span className="text-emerald-400 uppercase text-[10px] sm:text-[11px] tracking-wider font-semibold">REQ</span>
                      <span className="text-emerald-300 font-mono font-bold text-sm sm:text-base tabular-nums">{currentInnings.requiredRunRate}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Line 3: Match Won / Chasing Equation / Innings Break Banner */}
              {isInningsBreak ? (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-950/60 border border-amber-500/60 text-amber-300 font-extrabold text-xs sm:text-sm shadow-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                  <span className="tracking-wider uppercase font-black">FIRST INNINGS COMPLETED — READY FOR SECOND INNINGS</span>
                </div>
              ) : currentInnings.targetRuns !== null && (
                (currentInnings.runsRequired !== null && currentInnings.runsRequired <= 0) || isCompleted ? (
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/60 text-emerald-300 font-extrabold text-xs sm:text-sm shadow-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    <span className="tracking-wider uppercase font-black">MATCH WON</span>
                    {match.winnerName && (
                      <span className="text-slate-200 font-bold ml-1">
                        • {match.winnerName} won {match.winMargin ? `by ${match.winMargin}` : ''}
                      </span>
                    )}
                  </div>
                ) : currentInnings.runsRequired !== null ? (
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-300 font-bold text-xs sm:text-sm shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                    <span>
                      {currentInnings.battingTeam.name} need <strong className="text-white font-mono">{currentInnings.runsRequired}</strong> runs
                      {currentInnings.ballsRemaining && currentInnings.ballsRemaining > 0
                        ? ` in ${currentInnings.ballsRemaining} balls`
                        : ''}
                    </span>
                  </div>
                ) : null
              )}

              {/* Two-Column Section: Tables on Left, Key Stats on Right */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
                {/* Left Column (Span 2): Batters & Bowler Tables */}
                <div className="lg:col-span-2 space-y-4">
                  {/* Batters Table */}
                  <div className="border border-[#1b2b44] rounded-2xl overflow-hidden shadow-xs bg-[#09111e]/90 backdrop-blur-sm">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e1b2d] text-slate-300 font-bold border-b border-[#1b2b44] text-[11px] sm:text-xs uppercase tracking-wider">
                          <th className="py-2.5 px-3 sm:px-4">Batter</th>
                          <th className="py-2.5 px-2 text-right">R</th>
                          <th className="py-2.5 px-2 text-right">B</th>
                          <th className="py-2.5 px-2 text-right">4s</th>
                          <th className="py-2.5 px-2 text-right">6s</th>
                          <th className="py-2.5 px-3 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1b2b44]/70 bg-transparent">
                        {/* Striker */}
                        {currentInnings.striker && (
                          <tr className="bg-gradient-to-r from-emerald-950/30 via-[#0d1c2d]/40 to-transparent transition-colors hover:bg-slate-800/40">
                            <td className="py-2.5 px-3 sm:px-4">
                              <span className="font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1 truncate transition-colors">
                                <span>{currentInnings.striker.name}</span>
                                <span className="text-emerald-400 font-black text-sm drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]">*</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-white font-mono tabular-nums text-xs sm:text-sm">
                              {currentInnings.striker.runs}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.striker.ballsFaced}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.striker.fours}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.striker.sixes}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.striker.strikeRate?.toFixed(2) || '0.00'}
                            </td>
                          </tr>
                        )}

                        {/* Non-Striker */}
                        {currentInnings.nonStriker && (
                          <tr className="transition-colors hover:bg-slate-800/30">
                            <td className="py-2.5 px-3 sm:px-4">
                              <span className="font-medium text-slate-200 hover:text-white truncate transition-colors">
                                {currentInnings.nonStriker.name}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-white font-mono tabular-nums text-xs sm:text-sm">
                              {currentInnings.nonStriker.runs}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.nonStriker.ballsFaced}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.nonStriker.fours}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.nonStriker.sixes}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-300 font-mono tabular-nums">
                              {currentInnings.nonStriker.strikeRate?.toFixed(2) || '0.00'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Bowler Table */}
                  {currentInnings.currentBowler && (
                    <div className="border border-[#1b2b44] rounded-2xl overflow-hidden shadow-xs bg-[#09111e]/90 backdrop-blur-sm">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#0e1b2d] text-slate-300 font-bold border-b border-[#1b2b44] text-[11px] sm:text-xs uppercase tracking-wider">
                            <th className="py-2.5 px-3 sm:px-4">Bowler</th>
                            <th className="py-2.5 px-2 text-right">O</th>
                            <th className="py-2.5 px-2 text-right">M</th>
                            <th className="py-2.5 px-2 text-right">R</th>
                            <th className="py-2.5 px-2 text-right">W</th>
                            <th className="py-2.5 px-3 text-right">ECO</th>
                          </tr>
                        </thead>
                        <tbody className="bg-transparent">
                          <tr className="bg-gradient-to-r from-blue-950/20 via-transparent to-transparent transition-colors hover:bg-slate-800/40">
                            <td className="py-2.5 px-3 sm:px-4">
                              <span className="font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1 truncate transition-colors">
                                <span>{currentInnings.currentBowler.name}</span>
                                <span className="text-sky-400 font-black text-sm">*</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                              {currentInnings.currentBowler.overs}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                              {currentInnings.currentBowler.maidens || 0}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                              {currentInnings.currentBowler.runsConceded}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-white text-xs sm:text-sm">
                              {currentInnings.currentBowler.wickets}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                              {currentInnings.currentBowler.economy?.toFixed(2) || '0.00'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Recent Deliveries Line */}
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold pt-2">
                    <span className="text-slate-400 uppercase tracking-wider text-[11px] font-bold">Recent :</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {currentInnings.recentBalls.slice(-10).map((b) => {
                        const isWicket = b.isWicket;
                        const isFour = b.runsBatter === 4;
                        const isSix = b.runsBatter === 6;
                        const isWide = b.deliveryType === 'WIDE';
                        const isNb = b.deliveryType === 'NO_BALL';

                        let badgeStyle = 'bg-slate-800/90 text-slate-200 border-slate-700/80 hover:border-slate-500';
                        if (isWicket) badgeStyle = 'bg-gradient-to-br from-rose-600 to-rose-700 text-white font-black border-rose-500 shadow-[0_2px_10px_rgba(244,63,94,0.35)] animate-pulse';
                        else if (isFour) badgeStyle = 'bg-gradient-to-br from-amber-500 to-yellow-500 text-slate-950 font-black border-amber-400 shadow-[0_2px_10px_rgba(245,158,11,0.35)]';
                        else if (isSix) badgeStyle = 'bg-gradient-to-br from-purple-600 via-indigo-600 to-purple-500 text-white font-black border-purple-400 shadow-[0_2px_10px_rgba(168,85,247,0.35)]';
                        else if (isWide || isNb) badgeStyle = 'bg-gradient-to-br from-sky-600 to-cyan-600 text-white font-bold border-sky-400 shadow-[0_2px_10px_rgba(14,165,233,0.3)]';

                        let label = `${b.runsBatter}`;
                        if (isWicket) label = 'W';
                        else if (isWide) label = b.runsExtra > 1 ? `${b.runsExtra}Wd` : 'Wd';
                        else if (isNb) label = 'Nb';

                        return (
                          <span
                            key={b.sequenceNumber}
                            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs border font-mono tabular-nums shadow-xs transition-transform hover:scale-110 cursor-default select-none ${badgeStyle}`}
                          >
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column: Key Stats Card */}
                <div className="lg:col-span-1 space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0e1a2c]/90 via-[#0a1424]/90 to-[#070e1a]/90 border border-[#1b2b44] shadow-xs space-y-3.5 backdrop-blur-sm">
                    <div className="flex items-center justify-between border-b border-[#1b2b44] pb-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        Key Stats
                      </h4>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    </div>

                    <div className="space-y-3 text-xs sm:text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-400">Partnership</span>
                        <strong className="text-white font-mono bg-[#111e30] px-2.5 py-1 rounded-lg border border-[#1e3452]">
                          {currentInnings.currentPartnership
                            ? `${currentInnings.currentPartnership.runs} (${currentInnings.currentPartnership.balls}b)`
                            : '0 (0b)'}
                        </strong>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-400">Toss</span>
                        <span className="text-slate-200 text-right max-w-[65%] truncate font-medium">{tossText}</span>
                      </div>

                      <div className="flex items-start justify-between gap-2 pt-1 border-t border-[#1b2b44]/60">
                        <span className="font-medium text-slate-400 shrink-0">Extras</span>
                        <span className="text-slate-300 font-mono text-right text-xs">
                          <strong className="text-white">{currentInnings.extras.total}</strong>{' '}
                          <span className="text-slate-400">(w {currentInnings.extras.wides}, nb {currentInnings.extras.noBalls}, b {currentInnings.extras.byes}, lb {currentInnings.extras.legByes})</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Over-by-Over Timeline Component */}
            {currentInnings.ballEvents && currentInnings.ballEvents.length > 0 && (
              <div className="rounded-3xl bg-gradient-to-b from-[#0e1726]/95 via-[#09111e]/98 to-[#060b13] border border-[#1b2b44] shadow-xl p-5 sm:p-6 space-y-4 backdrop-blur-sm transition-all duration-300 hover:border-[#223758]">
                <div className="flex items-center justify-between border-b border-[#1b2b44]/80 pb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Over-by-Over Timeline
                  </h4>
                  <span className="text-[11px] text-slate-400 font-medium">Ball by Ball</span>
                </div>
                <OverTimeline
                  ballEvents={currentInnings.ballEvents}
                  playerNames={playerNamesObj}
                  currentBowlerId={currentInnings.currentBowler?.playerId}
                  isDarkMode={true}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SCORECARD VIEW (Matching Reference Screenshot 2) */}
        {mainTab === 'SCORECARD' && scorecard?.innings && (
          <ScorecardFullView
            innings={scorecard.innings}
            targetRuns={currentInnings?.targetRuns}
            chasingTeamName={currentInnings?.battingTeam.name}
            runsRequired={currentInnings?.runsRequired}
            ballsRemaining={currentInnings?.ballsRemaining}
            requiredRunRate={currentInnings?.requiredRunRate}
            playerNames={playerNamesObj}
            defaultInningsNumber={currentInnings?.inningsNumber || 1}
            isDarkMode={true}
            onSelectPlayer={(playerId) => void handleViewPlayerInsight(playerId)}
          />
        )}

        {/* TAB 3: CRICKET MOMENTUM MAP */}
        {mainTab === 'MOMENTUM_MAP' && (
          <div className="space-y-6">
            <CricketMomentumMap
              data={momentumData}
              isLoading={isAiLoading}
              onSelectPhase={(phase) => void handleSelectPhase(phase)}
            />
          </div>
        )}

        {/* TAB 4: AI INSIGHTS */}
        {mainTab === 'AI_INSIGHTS' && (
          <div className="space-y-6">
            <AiMatchAnalystCard
              summary={aiSummary}
              isLoading={isAiLoading}
              onRefresh={() => void fetchPublicAiData()}
            />
            <AskYourScorecard matchIdOrToken={publicToken} isPublic={true} />
          </div>
        )}

        {/* TAB 5: MATCH INFO */}
        {mainTab === 'INFO' && (
          <BentoCard variant="default" className="p-6 shadow-xl space-y-5">
            <h3 className="text-base font-bold text-white border-b border-slate-800 pb-3">
              Match Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="space-y-1">
                <span className="text-slate-500 uppercase text-[10px] font-bold">Tournament</span>
                <p className="font-semibold text-white">{match.tournamentName || 'Standalone Match'}</p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 uppercase text-[10px] font-bold">Venue</span>
                <p className="font-semibold text-white">{match.venue || 'National Cricket Ground'}</p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 uppercase text-[10px] font-bold">Toss</span>
                <p className="font-semibold text-white">{tossText}</p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 uppercase text-[10px] font-bold">Format</span>
                <p className="font-semibold text-white">{match.oversPerInnings} Overs Per Side</p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 uppercase text-[10px] font-bold">Teams</span>
                <p className="font-semibold text-white">
                  {match.team1.name} vs {match.team2.name}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 uppercase text-[10px] font-bold">Status</span>
                <p className="font-semibold text-emerald-400">{match.status}</p>
              </div>
            </div>
          </BentoCard>
        )}
      </main>

      {/* AI Phase Breakdown Modal */}
      <PhaseBreakdownModal
        isOpen={isPhaseModalOpen}
        onClose={() => setIsPhaseModalOpen(false)}
        phase={selectedPhase}
        overs={momentumData?.overs}
      />

      {/* Player Performance Insights Modal */}
      <PlayerInsightsModal
        isOpen={isPlayerInsightOpen}
        onClose={() => setIsPlayerInsightOpen(false)}
        player={selectedPlayerInsight}
        isLoading={isPlayerInsightLoading}
      />

      {/* QR Code Modal */}
      {isQrOpen && (
        <QrModal
          publicToken={publicToken}
          matchTitle={`${match.team1.name} vs ${match.team2.name}`}
          isOpen={isQrOpen}
          onClose={() => setIsQrOpen(false)}
        />
      )}
    </div>
  );
}
