'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  BentoGrid,
  BentoCard,
  BentoCardHeader,
  BentoCardContent,
} from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { generateScorecardPdf, ScorecardPdfData } from '@/lib/scorecard-pdf';
import { MomentumMapData, MomentumPhase, MatchSummaryData, PlayerInsightData } from '@/types/ai';

// Lazy-load heavy AI modules to optimize initial scorecard bundle and Time-to-Interactive (TTI)
const CricketMomentumMap = dynamic(
  () => import('@/components/ai/CricketMomentumMap').then((m) => m.CricketMomentumMap),
  { ssr: false, loading: () => <div className="p-8 text-center text-xs text-slate-400">Loading Momentum Map...</div> }
);
const PhaseBreakdownModal = dynamic(
  () => import('@/components/ai/PhaseBreakdownModal').then((m) => m.PhaseBreakdownModal),
  { ssr: false }
);
const AiMatchAnalystCard = dynamic(
  () => import('@/components/ai/AiMatchAnalystCard').then((m) => m.AiMatchAnalystCard),
  { ssr: false, loading: () => <div className="p-6 text-center text-xs text-slate-400">Loading AI Analyst...</div> }
);
const PlayerInsightsModal = dynamic(
  () => import('@/components/ai/PlayerInsightsModal').then((m) => m.PlayerInsightsModal),
  { ssr: false }
);
const AskYourScorecard = dynamic(
  () => import('@/components/ai/AskYourScorecard').then((m) => m.AskYourScorecard),
  { ssr: false, loading: () => <div className="p-6 text-center text-xs text-slate-400">Loading Scorecard Assistant...</div> }
);

interface ScorecardData {
  match: {
    matchId: string;
    matchNumber?: number;
    tournamentId: string;
    tournamentName: string;
    team1: { id: string; name: string };
    team2: { id: string; name: string };
    venue?: string;
    date?: string;
    status: string;
    result?: string | null;
    winnerName?: string | null;
    oversPerInnings?: number;
  };
  innings: Array<{
    inningsId: string;
    inningsNumber: number;
    battingTeam: { id: string; name: string };
    bowlingTeam: { id: string; name: string };
    totalRuns: number;
    wicketsCount: number;
    legalBallsCount: number;
    displayOvers: string;
    status: string;
    extras: {
      total: number;
      wides: number;
      noBalls: number;
      byes: number;
      legByes: number;
      penalty: number;
    };
    batting: Array<{
      playerId: string;
      playerName: string;
      runs: number;
      ballsFaced: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOut: boolean;
      dismissalType?: string;
      bowlerName?: string | null;
      fielderName?: string | null;
    }>;
    bowling: Array<{
      playerId: string;
      playerName: string;
      legalBalls: number;
      overs: string;
      maidens: number;
      runsConceded: number;
      wickets: number;
      economy: number;
      dotBalls: number;
      wides: number;
      noBalls: number;
    }>;
    fallOfWickets: Array<{
      wicketNumber: number;
      runsAtWicket: number;
      oversAtWicket: string;
      dismissedPlayerName: string;
    }>;
    partnerships?: Array<{
      runs: number;
      balls: number;
      batter1Name?: string;
      batter2Name?: string;
    }>;
  }>;
}

export default function MatchScorecardPage({ params }: { params: Promise<{ matchId: string }> }) {
  const resolvedParams = use(params);
  const matchId = resolvedParams.matchId;

  const [data, setData] = useState<ScorecardData | null>(null);
  const [selectedInningsIndex, setSelectedInningsIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'SCORECARD' | 'AI_INSIGHTS' | 'MOMENTUM_MAP' | 'ASK_AI'>('SCORECARD');
  const [selectedPhase, setSelectedPhase] = useState<MomentumPhase | null>(null);
  const [selectedPlayerInsight, setSelectedPlayerInsight] = useState<PlayerInsightData | null>(null);
  const [isPlayerInsightLoading, setIsPlayerInsightLoading] = useState(false);
  const [isPlayerInsightOpen, setIsPlayerInsightOpen] = useState(false);
  const [momentumData, setMomentumData] = useState<MomentumMapData | null>(null);
  const [matchSummary, setMatchSummary] = useState<MatchSummaryData | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    if (activeTab === 'AI_INSIGHTS' || activeTab === 'MOMENTUM_MAP') {
      if (!matchSummary || !momentumData) {
        setLoadingAi(true);
        Promise.allSettled([
          api.get<MatchSummaryData>(`/ai/matches/${matchId}/summary`),
          api.get<MomentumMapData>(`/ai/matches/${matchId}/momentum`),
        ]).then(([sumRes, momRes]) => {
          if (sumRes.status === 'fulfilled' && sumRes.value.success && sumRes.value.data) {
            setMatchSummary(sumRes.value.data);
          }
          if (momRes.status === 'fulfilled' && momRes.value.success && momRes.value.data) {
            setMomentumData(momRes.value.data);
          }
        }).finally(() => {
          setLoadingAi(false);
        });
      }
    }
  }, [activeTab, matchId, matchSummary, momentumData]);

  const handleSelectPhase = async (phase: MomentumPhase) => {
    setSelectedPhase(phase);
    try {
      const res = await api.get<MomentumPhase>(
        `/ai/matches/${matchId}/momentum/phases/${phase.phaseId}`
      );
      if (res.success && res.data) {
        setSelectedPhase(res.data);
      }
    } catch {
      // Retain local phase
    }
  };

  const handleViewPlayerInsight = async (playerId: string) => {
    setIsPlayerInsightLoading(true);
    setIsPlayerInsightOpen(true);
    try {
      const res = await api.post<PlayerInsightData>(`/ai/matches/${matchId}/insights`, {
        playerId,
      });
      if (res.success && res.data) {
        setSelectedPlayerInsight(res.data);
      }
    } catch {
      // Handled in modal
    } finally {
      setIsPlayerInsightLoading(false);
    }
  };

  useEffect(() => {
    async function loadScorecard() {
      setLoading(true);
      try {
        const res = await api.get<ScorecardData>(`/matches/${matchId}/scorecard`);
        if (res.success && res.data) {
          setData(res.data);
        } else {
          throw new Error('Failed to load scorecard');
        }
      } catch {
        // Demo fallback
        setData({
          match: {
            matchId,
            matchNumber: 1,
            tournamentId: 't-npl-2026',
            tournamentName: 'National League 2026',
            team1: { id: 't1', name: 'Alpha Strikers' },
            team2: { id: 't2', name: 'Beta Warriors' },
            venue: 'Academy Cricket Ground',
            date: '2026-03-01',
            status: 'COMPLETED',
            result: 'Alpha Strikers won by 24 runs',
            winnerName: 'Alpha Strikers',
            oversPerInnings: 20,
          },
          innings: [
            {
              inningsId: 'inn1',
              inningsNumber: 1,
              battingTeam: { id: 't1', name: 'Alpha Strikers' },
              bowlingTeam: { id: 't2', name: 'Beta Warriors' },
              totalRuns: 164,
              wicketsCount: 5,
              legalBallsCount: 120,
              displayOvers: '20.0',
              status: 'COMPLETED',
              extras: { total: 11, wides: 4, noBalls: 1, byes: 4, legByes: 2, penalty: 0 },
              batting: [
                { playerId: 'p1', playerName: 'Rohit Sharma', runs: 68, ballsFaced: 44, fours: 7, sixes: 3, strikeRate: 154.55, isOut: true, dismissalType: 'CAUGHT', bowlerName: 'Jasprit Bumrah', fielderName: 'Hardik Pandya' },
                { playerId: 'p2', playerName: 'Virat Kohli', runs: 52, ballsFaced: 38, fours: 4, sixes: 1, strikeRate: 136.84, isOut: true, dismissalType: 'BOWLED', bowlerName: 'Mitchell Starc' },
                { playerId: 'p3', playerName: 'Suryakumar Yadav', runs: 28, ballsFaced: 16, fours: 3, sixes: 1, strikeRate: 175.0, isOut: false },
                { playerId: 'p4', playerName: 'Hardik Pandya', runs: 5, ballsFaced: 12, fours: 0, sixes: 0, strikeRate: 41.67, isOut: true, dismissalType: 'LBW', bowlerName: 'Jasprit Bumrah' },
              ],
              bowling: [
                { playerId: 'p5', playerName: 'Jasprit Bumrah', legalBalls: 24, overs: '4.0', maidens: 1, runsConceded: 22, wickets: 3, economy: 5.5, dotBalls: 14, wides: 1, noBalls: 0 },
                { playerId: 'p6', playerName: 'Mitchell Starc', legalBalls: 24, overs: '4.0', maidens: 0, runsConceded: 38, wickets: 2, economy: 9.5, dotBalls: 9, wides: 2, noBalls: 1 },
                { playerId: 'p7', playerName: 'Rashid Khan', legalBalls: 24, overs: '4.0', maidens: 0, runsConceded: 31, wickets: 0, economy: 7.75, dotBalls: 8, wides: 1, noBalls: 0 },
              ],
              fallOfWickets: [
                { wicketNumber: 1, runsAtWicket: 85, oversAtWicket: '10.2', dismissedPlayerName: 'Rohit Sharma' },
                { wicketNumber: 2, runsAtWicket: 130, oversAtWicket: '16.1', dismissedPlayerName: 'Virat Kohli' },
                { wicketNumber: 3, runsAtWicket: 142, oversAtWicket: '17.5', dismissedPlayerName: 'Hardik Pandya' },
              ],
            },
            {
              inningsId: 'inn2',
              inningsNumber: 2,
              battingTeam: { id: 't2', name: 'Beta Warriors' },
              bowlingTeam: { id: 't1', name: 'Alpha Strikers' },
              totalRuns: 140,
              wicketsCount: 8,
              legalBallsCount: 120,
              displayOvers: '20.0',
              status: 'COMPLETED',
              extras: { total: 8, wides: 3, noBalls: 1, byes: 2, legByes: 2, penalty: 0 },
              batting: [
                { playerId: 'p8', playerName: 'David Warner', runs: 42, ballsFaced: 30, fours: 5, sixes: 1, strikeRate: 140.0, isOut: true, dismissalType: 'CAUGHT', bowlerName: 'Rashid Khan' },
                { playerId: 'p9', playerName: 'Kane Williamson', runs: 35, ballsFaced: 36, fours: 3, sixes: 0, strikeRate: 97.22, isOut: true, dismissalType: 'RUN_OUT' },
              ],
              bowling: [
                { playerId: 'p1', playerName: 'Rohit Sharma', legalBalls: 12, overs: '2.0', maidens: 0, runsConceded: 16, wickets: 1, economy: 8.0, dotBalls: 4, wides: 0, noBalls: 0 },
              ],
              fallOfWickets: [
                { wicketNumber: 1, runsAtWicket: 48, oversAtWicket: '6.4', dismissedPlayerName: 'David Warner' },
              ],
            },
          ],
        });
      } finally {
        setLoading(false);
      }
    }

    loadScorecard();
  }, [matchId]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <p className="text-base text-slate-300">Scorecard data unavailable</p>
        <Link href="/matches">
          <Button variant="secondary" size="sm">
            ← Return to Matches
          </Button>
        </Link>
      </div>
    );
  }

  const { match, innings } = data;
  const currentInnings = innings[selectedInningsIndex] || innings[0];

  const formatDismissal = (b: typeof currentInnings.batting[0]) => {
    if (!b.isOut) return <span className="text-emerald-400 font-medium">not out</span>;
    switch (b.dismissalType) {
      case 'BOWLED':
        return `b ${b.bowlerName || 'Bowler'}`;
      case 'CAUGHT':
        return `c ${b.fielderName || 'Fielder'} b ${b.bowlerName || 'Bowler'}`;
      case 'LBW':
        return `lbw b ${b.bowlerName || 'Bowler'}`;
      case 'RUN_OUT':
        return `run out (${b.fielderName || 'Fielder'})`;
      case 'STUMPED':
        return `st ${b.fielderName || 'Keeper'} b ${b.bowlerName || 'Bowler'}`;
      case 'HIT_WICKET':
        return `hit wicket b ${b.bowlerName || 'Bowler'}`;
      default:
        return b.dismissalType ? b.dismissalType.toLowerCase() : 'out';
    }
  };

  const handleDownloadPdf = () => {
    if (!data) return;
    generateScorecardPdf({
      match: {
        matchId: data.match.matchId,
        tournamentName: data.match.tournamentName,
        matchNumber: data.match.matchNumber,
        venue: data.match.venue,
        date: data.match.date,
        team1: data.match.team1,
        team2: data.match.team2,
        result: data.match.result,
        winnerName: data.match.winnerName,
        oversPerInnings: data.match.oversPerInnings,
      },
      innings: data.innings.map((inn) => ({
        inningsNumber: inn.inningsNumber,
        battingTeam: inn.battingTeam,
        bowlingTeam: inn.bowlingTeam,
        totalRuns: inn.totalRuns,
        wicketsCount: inn.wicketsCount,
        displayOvers: inn.displayOvers,
        extras: inn.extras,
        batting: inn.batting,
        bowling: inn.bowling.map((bw) => ({
          playerName: bw.playerName,
          overs: bw.overs,
          maidens: bw.maidens,
          runsConceded: bw.runsConceded,
          wickets: bw.wickets,
          economy: bw.economy,
        })),
        fallOfWickets: inn.fallOfWickets,
      })),
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Navigation & Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={`/matches/${match.matchId}`} className="text-xs text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
            ← Back to Match Center
          </Link>
          <span className="text-slate-600">•</span>
          <Link href="/history" className="text-xs text-blue-400 hover:text-blue-300 font-semibold transition-colors flex items-center gap-1">
            Match History
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadPdf}
            className="border-blue-500/40 text-blue-400 hover:bg-blue-950/40 text-xs font-bold rounded-xl py-1.5 px-3.5 flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Download Official Scorecard PDF"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Download PDF</span>
          </Button>

          {match.status === 'IN_PROGRESS' && (
            <Link href={`/matches/${match.matchId}/score`}>
              <Button variant="primary" size="sm">Resume Live Scoring</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Match Header */}
      <BentoCard variant="featured" className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Badge variant="outline" className="text-xs">
              {match.tournamentName}
            </Badge>
            {match.matchNumber && (
              <span className="text-xs text-slate-400">Match #{match.matchNumber}</span>
            )}
            {match.date && <span className="text-xs text-slate-500">• {match.date}</span>}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            {match.venue || 'Academy Ground'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {match.team1.name} <span className="text-slate-500 font-normal">vs</span> {match.team2.name}
              </h1>
              <StatusBadge status={match.status} />
            </div>
            {match.result && (
              <p className="mt-2 text-sm font-semibold text-emerald-400">
                {match.result}
              </p>
            )}
          </div>

          {/* Innings summary pills */}
          <div className="flex flex-col sm:flex-row gap-2.5 md:justify-end">
            {innings.map((inn) => (
              <div
                key={inn.inningsId}
                className="bg-slate-950/80 px-4 py-2.5 rounded-xl border border-slate-800 shadow-2xs"
              >
                <span className="text-xs text-slate-400 block font-medium">{inn.battingTeam.name}</span>
                <span className="text-lg font-bold text-white tabular-nums">
                  {inn.totalRuns}/{inn.wicketsCount}
                </span>
                <span className="text-xs text-slate-400 ml-1.5 tabular-nums">
                  ({inn.displayOvers} ov)
                </span>
              </div>
            ))}
          </div>
        </div>
      </BentoCard>

      {/* View Switcher Tabs: Scorecard, AI Insights, Momentum Map, Ask Scorecard */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-900/80 border border-slate-800 rounded-xl overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('SCORECARD')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'SCORECARD'
              ? 'bg-slate-800 text-white shadow-xs'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Full Scorecard
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('AI_INSIGHTS')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'AI_INSIGHTS'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-purple-400 hover:text-purple-300'
          }`}
        >
          AI Match Analyst
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('MOMENTUM_MAP')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'MOMENTUM_MAP'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-emerald-400 hover:text-emerald-300'
          }`}
        >
          Momentum Map
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ASK_AI')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'ASK_AI'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-blue-400 hover:text-blue-300'
          }`}
        >
          Ask Scorecard
        </button>
      </div>

      {/* VIEW 1: SCORECARD VIEW */}
      {activeTab === 'SCORECARD' && (
        <>
          {/* Innings Tabs */}
          {innings.length > 1 && (
            <div className="flex border-b border-slate-800">
              {innings.map((inn, idx) => (
                <button
                  key={inn.inningsId}
                  onClick={() => setSelectedInningsIndex(idx)}
                  className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                    selectedInningsIndex === idx
                      ? 'border-emerald-500 text-white font-semibold'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Innings {inn.inningsNumber}: {inn.battingTeam.name}
                </button>
              ))}
            </div>
          )}

          {/* Selected Innings Scorecard */}
          {currentInnings && (
            <div className="space-y-6">
              {/* Batting Table */}
              <BentoCard variant="default" className="overflow-hidden">
                <BentoCardHeader
                  title={`Batting — ${currentInnings.battingTeam.name}`}
                  subtitle={`${currentInnings.totalRuns}/${currentInnings.wicketsCount} (${currentInnings.displayOvers} Overs)`}
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-800/80">
                      <tr>
                        <th className="px-4 py-3">Batter</th>
                        <th className="px-4 py-3">Dismissal</th>
                        <th className="px-4 py-3 text-right">R</th>
                        <th className="px-4 py-3 text-right">B</th>
                        <th className="px-4 py-3 text-right">4s</th>
                        <th className="px-4 py-3 text-right">6s</th>
                        <th className="px-4 py-3 text-right">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 tabular-nums">
                      {currentInnings.batting.map((b) => (
                        <tr key={b.playerId} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3 font-medium text-white">
                            <Link href={`/players/${b.playerId}`} className="hover:text-emerald-400">
                              {b.playerName}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-slate-400">
                            {formatDismissal(b)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-white">{b.runs}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{b.ballsFaced}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{b.fours}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{b.sixes}</td>
                          <td className="px-4 py-3 text-right text-slate-300 font-medium">{b.strikeRate.toFixed(1)}</td>
                        </tr>
                      ))}

                      {/* Extras */}
                      <tr className="bg-slate-950/40 text-xs">
                        <td colSpan={2} className="px-4 py-2.5 font-medium text-slate-300">
                          Extras (w {currentInnings.extras.wides}, nb {currentInnings.extras.noBalls}, b {currentInnings.extras.byes}, lb {currentInnings.extras.legByes})
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-white">
                          {currentInnings.extras.total}
                        </td>
                        <td colSpan={4}></td>
                      </tr>

                      {/* Total */}
                      <tr className="bg-slate-950/80 font-bold text-xs border-t border-slate-800">
                        <td colSpan={2} className="px-4 py-3 text-white">
                          Total ({currentInnings.wicketsCount} wickets, {currentInnings.displayOvers} Overs)
                        </td>
                        <td className="px-4 py-3 text-right text-emerald-400 text-sm">
                          {currentInnings.totalRuns}
                        </td>
                        <td colSpan={4} className="px-4 py-3 text-right text-slate-400">
                          RR: {currentInnings.legalBallsCount > 0 ? ((currentInnings.totalRuns / currentInnings.legalBallsCount) * 6).toFixed(2) : '0.00'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </BentoCard>

              {/* Fall of Wickets */}
              {currentInnings.fallOfWickets && currentInnings.fallOfWickets.length > 0 && (
                <BentoCard variant="inset">
                  <BentoCardHeader
                    title="Fall of Wickets"
                    subtitle="Wicket milestones and partnership dismissals"
                  />
                  <BentoCardContent className="pt-2">
                    <div className="flex flex-wrap gap-2 text-xs">
                      {currentInnings.fallOfWickets.map((fow) => (
                        <div
                          key={fow.wicketNumber}
                          className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 tabular-nums"
                        >
                          <span className="font-bold text-white">
                            {fow.runsAtWicket}-{fow.wicketNumber}
                          </span>{' '}
                          <span className="text-slate-400">
                            ({fow.dismissedPlayerName}, {fow.oversAtWicket} ov)
                          </span>
                        </div>
                      ))}
                    </div>
                  </BentoCardContent>
                </BentoCard>
              )}

              {/* Bowling Table */}
              <BentoCard variant="default" className="overflow-hidden">
                <BentoCardHeader
                  title={`Bowling — ${currentInnings.bowlingTeam.name}`}
                  subtitle="Innings bowling figures, maidens, and economy rates"
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-800/80">
                      <tr>
                        <th className="px-4 py-3">Bowler</th>
                        <th className="px-4 py-3 text-right">O</th>
                        <th className="px-4 py-3 text-right">M</th>
                        <th className="px-4 py-3 text-right">R</th>
                        <th className="px-4 py-3 text-right">W</th>
                        <th className="px-4 py-3 text-right">Econ</th>
                        <th className="px-4 py-3 text-right">Dots</th>
                        <th className="px-4 py-3 text-right">WD</th>
                        <th className="px-4 py-3 text-right">NB</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 tabular-nums">
                      {currentInnings.bowling.map((bowl) => (
                        <tr key={bowl.playerId} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3 font-medium text-white">
                            <Link href={`/players/${bowl.playerId}`} className="hover:text-emerald-400">
                              {bowl.playerName}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-right text-slate-300">{bowl.overs}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{bowl.maidens}</td>
                          <td className="px-4 py-3 text-right text-slate-300">{bowl.runsConceded}</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-400">{bowl.wickets}</td>
                          <td className="px-4 py-3 text-right text-slate-300 font-medium">{bowl.economy.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{bowl.dotBalls}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{bowl.wides}</td>
                          <td className="px-4 py-3 text-right text-slate-400">{bowl.noBalls}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </BentoCard>
            </div>
          )}
        </>
      )}

      {/* VIEW 2: AI MATCH ANALYST */}
      {/* VIEW 2: AI MATCH ANALYST */}
      {activeTab === 'AI_INSIGHTS' && (
        <div className="space-y-6">
          <AiMatchAnalystCard
            summary={matchSummary}
            isLoading={loadingAi}
          />
        </div>
      )}

      {/* VIEW 3: MOMENTUM MAP */}
      {activeTab === 'MOMENTUM_MAP' && (
        <div className="space-y-6">
          <CricketMomentumMap
            data={momentumData}
            isLoading={loadingAi}
            onSelectPhase={(phase) => void handleSelectPhase(phase)}
          />
        </div>
      )}

      {/* VIEW 4: ASK SCORECARD */}
      {activeTab === 'ASK_AI' && (
        <div className="space-y-6">
          <AskYourScorecard matchIdOrToken={matchId} isPublic={false} />
        </div>
      )}

      {/* Phase Breakdown Modal */}
      <PhaseBreakdownModal
        isOpen={!!selectedPhase}
        onClose={() => setSelectedPhase(null)}
        phase={selectedPhase}
        overs={momentumData?.overs}
      />

      {/* Player Insights Modal */}
      <PlayerInsightsModal
        isOpen={isPlayerInsightOpen}
        onClose={() => setIsPlayerInsightOpen(false)}
        player={selectedPlayerInsight}
        isLoading={isPlayerInsightLoading}
      />
    </div>
  );
}
