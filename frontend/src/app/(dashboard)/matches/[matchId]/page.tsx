'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { api } from '@/lib/api';
import { generateScorecardPdf, ScorecardPdfData } from '@/lib/scorecard-pdf';

// Lazy-load QR Modal to keep initial page bundle lean
const QrModal = dynamic(() => import('@/components/qr-modal').then((mod) => mod.QrModal), {
  ssr: false,
});

interface Player {
  id: string;
  name: string;
  role?: string;
  jerseyNumber?: number;
}

interface MatchDetail {
  matchId: string;
  publicToken: string;
  matchNumber?: number;
  tournamentId: string;
  tournamentName?: string;
  stage?: string;
  team1: { id: string; name: string };
  team2: { id: string; name: string };
  oversPerInnings: number;
  venue?: string;
  matchDate?: string;
  scorerName?: string;
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'FINALIZED' | 'SCHEDULED';
  tossWinnerId?: string | null;
  tossDecision?: 'BAT' | 'BOWL' | null;
  playingXI?: {
    team1?: { playerIds: string[]; captainId?: string; wicketKeeperId?: string };
    team2?: { playerIds: string[]; captainId?: string; wicketKeeperId?: string };
  };
  winnerId?: string | null;
  winMargin?: string | null;
  result?: string | null;
}

export default function MatchCenterPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const resolvedParams = use(params);
  const matchId = resolvedParams.matchId;
  const router = useRouter();

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [team1Players, setTeam1Players] = useState<Player[]>([]);
  const [team2Players, setTeam2Players] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Setup state
  const [overs, setOvers] = useState<number>(20);
  const [venue, setVenue] = useState('');
  const [matchDate, setMatchDate] = useState('');
  const [scorerName, setScorerName] = useState('');
  const [savingSetup, setSavingSetup] = useState(false);
  const [setupSuccessMessage, setSetupSuccessMessage] = useState<string | null>(null);

  // Toss state
  const [tossWinner, setTossWinner] = useState<string>('');
  const [tossDecision, setTossDecision] = useState<'BAT' | 'BOWL'>('BAT');
  const [recordingToss, setRecordingToss] = useState(false);

  // Playing XI state
  const [team1Selected, setTeam1Selected] = useState<string[]>([]);
  const [team1Captain, setTeam1Captain] = useState<string>('');
  const [team1Keeper, setTeam1Keeper] = useState<string>('');
  const [team2Selected, setTeam2Selected] = useState<string[]>([]);
  const [team2Captain, setTeam2Captain] = useState<string>('');
  const [team2Keeper, setTeam2Keeper] = useState<string>('');
  const [savingXI, setSavingXI] = useState(false);

  // Innings Start state
  const [openingStriker, setOpeningStriker] = useState<string>('');
  const [nonStriker, setNonStriker] = useState<string>('');
  const [openingBowler, setOpeningBowler] = useState<string>('');
  const [startingInnings, setStartingInnings] = useState(false);

  // QR Modal
  const [showQRModal, setShowQRModal] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleDownloadScorecardPdf = async () => {
    if (!match) return;
    setDownloadingPdf(true);
    try {
      const res = await api.get<ScorecardPdfData>(`/matches/${match.matchId}/scorecard`);
      if (res.success && res.data) {
        generateScorecardPdf(res.data);
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to generate scorecard PDF. Please try again.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const loadMatchAndSquads = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.get<MatchDetail>(`/matches/${matchId}`);
      if (res.success && res.data) {
        const m = res.data;
        setMatch(m);
        setOvers(m.oversPerInnings || 20);
        setVenue(m.venue || '');
        setMatchDate(m.matchDate || '');
        setScorerName(m.scorerName || '');
        if (m.tossWinnerId) setTossWinner(m.tossWinnerId);
        if (m.tossDecision) setTossDecision(m.tossDecision);

        // Fetch squads for team1 and team2
        const [t1Res, t2Res] = await Promise.all([
          api.get<Player[]>(`/teams/${m.team1.id}/players`),
          api.get<Player[]>(`/teams/${m.team2.id}/players`),
        ]);

        const t1List = t1Res.success && t1Res.data ? t1Res.data : [];
        const t2List = t2Res.success && t2Res.data ? t2Res.data : [];
        setTeam1Players(t1List);
        setTeam2Players(t2List);

        // Populate existing Playing XI if present
        if (m.playingXI?.team1?.playerIds) {
          setTeam1Selected(m.playingXI.team1.playerIds);
          if (m.playingXI.team1.captainId) setTeam1Captain(m.playingXI.team1.captainId);
          if (m.playingXI.team1.wicketKeeperId) setTeam1Keeper(m.playingXI.team1.wicketKeeperId);
        } else if (t1List.length > 0) {
          setTeam1Selected(t1List.slice(0, 11).map((p) => p.id));
        }

        if (m.playingXI?.team2?.playerIds) {
          setTeam2Selected(m.playingXI.team2.playerIds);
          if (m.playingXI.team2.captainId) setTeam2Captain(m.playingXI.team2.captainId);
          if (m.playingXI.team2.wicketKeeperId) setTeam2Keeper(m.playingXI.team2.wicketKeeperId);
        } else if (t2List.length > 0) {
          setTeam2Selected(t2List.slice(0, 11).map((p) => p.id));
        }
      } else {
        setError('Match not found');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load match center');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void loadMatchAndSquads();
  }, [matchId]);

  // 1. Save Match Setup
  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingSetup(true);
      const res = await api.patch(`/matches/${matchId}/setup`, {
        oversPerInnings: Number(overs),
        venue: venue.trim() || undefined,
        matchDate: matchDate.trim() || undefined,
        scorerName: scorerName.trim() || undefined,
      });

      if (res.success) {
        setSetupSuccessMessage('Match Setup Saved Successfully!');
        setTimeout(() => setSetupSuccessMessage(null), 5000);
        await loadMatchAndSquads(true);
      } else {
        setFeedback({ type: 'error', message: res.error.message || 'Failed to save setup' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Error saving setup' });
    } finally {
      setSavingSetup(false);
    }
  };

  // 2. Record Toss
  const handleRecordToss = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tossWinner) {
      setFeedback({ type: 'error', message: 'Please select a toss winner' });
      return;
    }

    try {
      setRecordingToss(true);
      const res = await api.post(`/matches/${matchId}/toss`, {
        tossWinnerId: tossWinner,
        decision: tossDecision,
      });

      if (res.success) {
        setFeedback({ type: 'success', message: 'Toss recorded successfully!' });
        setTimeout(() => setFeedback(null), 5000);
        await loadMatchAndSquads(true);
      } else {
        setFeedback({ type: 'error', message: res.error.message || 'Failed to record toss' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Error recording toss' });
    } finally {
      setRecordingToss(false);
    }
  };

  // 3. Confirm Playing XI
  const handleConfirmPlayingXI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (team1Selected.length === 0 || team2Selected.length === 0) {
      setFeedback({ type: 'error', message: 'Please select squad members for both teams' });
      return;
    }

    try {
      setSavingXI(true);
      const payload = {
        team1PlayerIds: team1Selected,
        team1CaptainId: team1Captain || null,
        team1WkId: team1Keeper || null,
        team2PlayerIds: team2Selected,
        team2CaptainId: team2Captain || null,
        team2WkId: team2Keeper || null,
      };

      const res = await api.post(`/matches/${matchId}/playing-xi`, payload);
      if (res.success) {
        setFeedback({ type: 'success', message: 'Playing XI confirmed!' });
        setTimeout(() => setFeedback(null), 5000);
        await loadMatchAndSquads(true);
      } else {
        setFeedback({ type: 'error', message: res.error.message || 'Failed to set Playing XI' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Error setting Playing XI' });
    } finally {
      setSavingXI(false);
    }
  };

  // 4. Start Innings
  const handleStartInnings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!match) return;

    if (!openingStriker || !nonStriker || !openingBowler) {
      setFeedback({ type: 'error', message: 'Please select opening striker, non-striker, and opening bowler' });
      return;
    }

    if (openingStriker === nonStriker) {
      setFeedback({ type: 'error', message: 'Opening striker and non-striker cannot be the same player' });
      return;
    }

    try {
      setStartingInnings(true);
      const res = await api.post(`/matches/${matchId}/start-innings`, {
        strikerId: openingStriker,
        nonStrikerId: nonStriker,
        bowlerId: openingBowler,
      });

      if (res.success) {
        router.push(`/matches/${matchId}/score`);
      } else {
        setFeedback({ type: 'error', message: res.error.message || 'Failed to start innings' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Error starting innings' });
    } finally {
      setStartingInnings(false);
    }
  };

  const handleFinalize = async () => {
    if (!confirm('Are you sure you want to finalize this match?')) return;
    try {
      const res = await api.post(`/matches/${matchId}/finalize`, {});
      if (res.success) {
        setFeedback({ type: 'success', message: 'Match successfully finalized!' });
        await loadMatchAndSquads();
      } else {
        alert(res.error.message || 'Failed to finalize');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error finalizing match');
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-emerald-600 border-t-transparent mb-3" />
        <p className="text-slate-400 text-sm">Opening Match Center...</p>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center">
        <Alert type="error">{error || 'Match not found'}</Alert>
        <Link href="/matches" className="inline-block mt-4 text-emerald-400 hover:underline text-sm">
          ← Back to Matches
        </Link>
      </div>
    );
  }

  // Derive batting & bowling team names for innings setup
  const isTeam1Batting =
    (match.tossWinnerId === match.team1.id && match.tossDecision === 'BAT') ||
    (match.tossWinnerId === match.team2.id && match.tossDecision === 'BOWL');

  const battingTeam = isTeam1Batting ? match.team1 : match.team2;
  const bowlingTeam = isTeam1Batting ? match.team2 : match.team1;

  const battingSquad = isTeam1Batting
    ? team1Players.filter((p) => team1Selected.includes(p.id))
    : team2Players.filter((p) => team2Selected.includes(p.id));

  const bowlingSquad = isTeam1Batting
    ? team2Players.filter((p) => team2Selected.includes(p.id))
    : team1Players.filter((p) => team1Selected.includes(p.id));

  const publicLiveUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/live/${match.publicToken}`
    : `/live/${match.publicToken}`;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Navigation Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Link href="/matches" className="hover:text-emerald-600 transition-colors">Matches</Link>
        <span>/</span>
        <span className="font-medium text-slate-800 dark:text-slate-200">
          Match #{match.matchNumber || 1}: {match.team1.name} vs {match.team2.name}
        </span>
      </div>

      {/* Match Center Header (Bento Featured Hero) */}
      <BentoCard colSpan={12} variant="featured" className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-blue-700 dark:text-blue-300 font-extrabold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
                {match.stage || 'LEAGUE'} • MATCH #{match.matchNumber || 1}
              </span>
              <StatusBadge status={match.status} />
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 tracking-tight">
              {match.team1.name} <span className="text-slate-400 font-normal">vs</span> {match.team2.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mt-2">
              {match.tournamentName && (
                <span>Tournament: <strong className="text-slate-700 dark:text-slate-300">{match.tournamentName}</strong></span>
              )}
              <span>Overs: <strong className="text-slate-700 dark:text-slate-300">{match.oversPerInnings}</strong></span>
              {match.venue && (
                <span>Venue: <strong className="text-slate-700 dark:text-slate-300">{match.venue}</strong></span>
              )}
              {match.scorerName && (
                <span>Scorer: <strong className="text-slate-700 dark:text-slate-300">{match.scorerName}</strong></span>
              )}
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {match.publicToken && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowQRModal(true)}
                className="text-xs"
              >
                <span>📱</span> Live QR Scoreboard
              </Button>
            )}

            {match.status === 'LIVE' && (
              <Link href={`/matches/${matchId}/score`}>
                <Button variant="danger" size="sm" className="text-xs font-semibold">
                  ● Continue Scoring →
                </Button>
              </Link>
            )}

            {(match.status === 'COMPLETED' || match.status === 'FINALIZED') && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadScorecardPdf}
                  disabled={downloadingPdf}
                  className="border-blue-500/40 text-blue-400 hover:bg-blue-950/40 text-xs font-bold rounded-lg py-1.5 px-3 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Download Official Scorecard PDF"
                >
                  {downloadingPdf ? (
                    <>
                      <span className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                      <span>Exporting PDF...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>Download PDF</span>
                    </>
                  )}
                </Button>

                <Link href={`/matches/${matchId}/scorecard`}>
                  <Button variant="primary" size="sm" className="text-xs">
                    View Final Scorecard →
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div className="mt-4">
            <Alert type={feedback.type}>{feedback.message}</Alert>
          </div>
        )}
      </BentoCard>

      {/* Workflow Progress Indicator (Bento Inset Card) */}
      <BentoCard colSpan={12} variant="inset" className="p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[500px] text-xs">
          {[
            { num: 1, label: 'Setup', done: true },
            { num: 2, label: 'Toss', done: !!match.tossWinnerId, active: !match.tossWinnerId },
            { num: 3, label: 'Playing XI', done: !!match.playingXI, active: !!match.tossWinnerId && !match.playingXI },
            { num: 4, label: 'Start', done: match.status === 'LIVE' || match.status === 'COMPLETED', active: !!match.playingXI && match.status !== 'LIVE' && match.status !== 'COMPLETED' },
            { num: 5, label: 'Live Score', done: match.status === 'COMPLETED', active: match.status === 'LIVE' },
            { num: 6, label: 'Result', done: match.status === 'COMPLETED', active: match.status === 'COMPLETED' },
          ].map((step, idx) => (
            <div key={step.num} className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center font-semibold text-xs ${
                  step.done
                    ? 'bg-emerald-600 text-white'
                    : step.active
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold ring-2 ring-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}
              >
                {step.done ? '✓' : step.num}
              </span>
              <span
                className={`font-medium ${
                  step.active
                    ? 'text-slate-900 dark:text-white font-semibold'
                    : step.done
                    ? 'text-slate-700 dark:text-slate-300'
                    : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
              {idx < 5 && <span className="text-slate-300 dark:text-slate-700 mx-2">→</span>}
            </div>
          ))}
        </div>
      </BentoCard>

      {/* COMPLETED OR FINALIZED STATE */}
      {(match.status === 'COMPLETED' || match.status === 'FINALIZED') && (
        <BentoCard colSpan={12} variant="featured" className="p-8 text-center space-y-4">
          <div className="inline-block p-3 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-3xl">
            🏆
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">Match Concluded</h2>
          {match.result && (
            <p className="text-base text-emerald-700 dark:text-emerald-400 font-semibold">{match.result}</p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Link href={`/matches/${matchId}/scorecard`}>
              <Button variant="primary" size="sm">
                Open Full Scorecard
              </Button>
            </Link>
            <Link href={`/live/${match.publicToken}`} target="_blank">
              <Button variant="outline" size="sm">
                View Public Spectator Page
              </Button>
            </Link>
            {match.status !== 'FINALIZED' && (
              <Button variant="secondary" size="sm" onClick={handleFinalize}>
                Finalize Match Results
              </Button>
            )}
          </div>
        </BentoCard>
      )}

      {/* PRE-MATCH / SCHEDULED WORKFLOW (Bento Grid) */}
      {(match.status === 'UPCOMING' || match.status === 'SCHEDULED') && (
        <BentoGrid columns={12} gap="md">
          {/* STEP 1: MATCH SETUP (colSpan 6) */}
          <BentoCard colSpan={6} variant="default">
            <BentoCardHeader
              tag="STEP 1"
              title="Match Setup"
              subtitle="Host, Visitor, Overs & Scorer configuration"
            />
            <BentoCardContent>
              <form onSubmit={handleSaveSetup} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Host Team</label>
                  <div className="h-10 px-3 flex items-center bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-slate-900 dark:text-white">
                    {match.team1.name}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Visitor Team</label>
                  <div className="h-10 px-3 flex items-center bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-slate-900 dark:text-white">
                    {match.team2.name}
                  </div>
                </div>

                <div>
                  <Input
                    label="Overs Per Innings *"
                    type="number"
                    min={1}
                    max={50}
                    value={overs}
                    onChange={(e) => setOvers(Number(e.target.value))}
                    required
                  />
                </div>

                <div>
                  <Input
                    label="Official Scorer Name"
                    placeholder="e.g. Scorer John"
                    value={scorerName}
                    onChange={(e) => setScorerName(e.target.value)}
                  />
                </div>

                <div className="sm:col-span-2">
                  <Input
                    label="Ground / Venue"
                    placeholder="e.g. Academy Main Ground"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                  />
                </div>

                <div className="sm:col-span-2 flex flex-col items-end gap-2 pt-1">
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    disabled={savingSetup}
                    className="font-semibold"
                  >
                    {savingSetup ? 'Saving...' : 'Save Match Setup'}
                  </Button>
                  {setupSuccessMessage && (
                    <div className="w-full flex items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 font-bold text-xs motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{setupSuccessMessage}</span>
                      </div>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Saved</span>
                    </div>
                  )}
                </div>
              </form>
            </BentoCardContent>
          </BentoCard>

          {/* STEP 2: TOSS (colSpan 6) */}
          <BentoCard colSpan={6} variant="default">
            <BentoCardHeader
              tag="STEP 2"
              badge={
                match.tossWinnerId ? (
                  <Badge variant="success">Toss Recorded</Badge>
                ) : undefined
              }
              title="Official Toss"
              subtitle="Toss winner and batting or bowling decision"
            />
            <BentoCardContent>
              {match.tossWinnerId ? (
                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/90 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="text-sm">
                    <span className="text-slate-600 dark:text-slate-400">Toss Result: </span>
                    <strong className="text-slate-900 dark:text-white font-bold">
                      {match.tossWinnerId === match.team1.id ? match.team1.name : match.team2.name}
                    </strong>{' '}
                    won the toss and elected to{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400 uppercase font-black">{match.tossDecision || 'BAT'}</strong> first.
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTossWinner('');
                    }}
                    className="text-xs shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    Re-record Toss
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleRecordToss} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 mb-2 font-semibold uppercase tracking-wider">
                        Who won the toss? *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setTossWinner(match.team1.id)}
                          className={`p-3 rounded-lg border text-xs font-semibold text-center transition-all ${
                            tossWinner === match.team1.id
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {match.team1.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTossWinner(match.team2.id)}
                          className={`p-3 rounded-lg border text-xs font-semibold text-center transition-all ${
                            tossWinner === match.team2.id
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {match.team2.name}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 mb-2 font-semibold uppercase tracking-wider">
                        Decision *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setTossDecision('BAT')}
                          className={`p-3 rounded-lg border text-xs font-semibold text-center transition-all ${
                            tossDecision === 'BAT'
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                          }`}
                        >
                          BAT
                        </button>
                        <button
                          type="button"
                          onClick={() => setTossDecision('BOWL')}
                          className={`p-3 rounded-lg border text-xs font-semibold text-center transition-all ${
                            tossDecision === 'BOWL'
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                          }`}
                        >
                          BOWL
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-slate-500 text-xs">
                      {tossWinner
                        ? `${tossWinner === match.team1.id ? match.team1.name : match.team2.name} elected to ${tossDecision.toLowerCase()} first`
                        : 'Select toss winner and decision'}
                    </p>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={recordingToss || !tossWinner}
                    >
                      {recordingToss ? 'Recording...' : 'Confirm Toss'}
                    </Button>
                  </div>
                </form>
              )}
            </BentoCardContent>
          </BentoCard>

          {/* STEP 3: PLAYING XI (colSpan 12) */}
          <BentoCard colSpan={12} variant="default">
            <BentoCardHeader
              tag="STEP 3"
              badge={
                match.playingXI ? (
                  <Badge variant="success">Playing XI Confirmed</Badge>
                ) : undefined
              }
              title="Playing XI Selection"
              subtitle="Squad lineup, Captain (C), and Wicketkeeper (WK) designation"
            />
            <BentoCardContent>
              <form onSubmit={handleConfirmPlayingXI} className="space-y-6 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* TEAM 1 SQUAD */}
                  <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{match.team1.name}</h4>
                      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        Selected: {team1Selected.length} / {Math.min(11, team1Players.length || 11)}
                      </span>
                    </div>

                    {team1Players.length === 0 ? (
                      <div className="py-4 text-center text-slate-500">
                        No players added to {match.team1.name}.{' '}
                        <Link href={`/teams/${match.team1.id}`} className="text-emerald-600 underline">
                          Add players
                        </Link>
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-2">
                        {team1Players.map((p) => {
                          const checked = team1Selected.includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50'
                                  : 'hover:bg-white dark:hover:bg-slate-800/80'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setTeam1Selected([...team1Selected, p.id]);
                                    } else {
                                      setTeam1Selected(team1Selected.filter((id) => id !== p.id));
                                    }
                                  }}
                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                />
                                <span className="font-medium text-slate-900 dark:text-white">{p.name}</span>
                              </div>
                              <span className="text-slate-500 text-[10px]">{p.role || 'Player'}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 text-[11px] mb-1 font-medium">Captain (C)</label>
                        <select
                          value={team1Captain}
                          onChange={(e) => setTeam1Captain(e.target.value)}
                          className="w-full h-8 px-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white text-[11px]"
                        >
                          <option value="">Select Captain</option>
                          {team1Players
                            .filter((p) => team1Selected.includes(p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 text-[11px] mb-1 font-medium">Wicketkeeper (WK)</label>
                        <select
                          value={team1Keeper}
                          onChange={(e) => setTeam1Keeper(e.target.value)}
                          className="w-full h-8 px-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white text-[11px]"
                        >
                          <option value="">Select Wicketkeeper</option>
                          {team1Players
                            .filter((p) => team1Selected.includes(p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* TEAM 2 SQUAD */}
                  <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{match.team2.name}</h4>
                      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        Selected: {team2Selected.length} / {Math.min(11, team2Players.length || 11)}
                      </span>
                    </div>

                    {team2Players.length === 0 ? (
                      <div className="py-4 text-center text-slate-500">
                        No players added to {match.team2.name}.{' '}
                        <Link href={`/teams/${match.team2.id}`} className="text-emerald-600 underline">
                          Add players
                        </Link>
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-2">
                        {team2Players.map((p) => {
                          const checked = team2Selected.includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50'
                                  : 'hover:bg-white dark:hover:bg-slate-800/80'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setTeam2Selected([...team2Selected, p.id]);
                                    } else {
                                      setTeam2Selected(team2Selected.filter((id) => id !== p.id));
                                    }
                                  }}
                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                />
                                <span className="font-medium text-slate-900 dark:text-white">{p.name}</span>
                              </div>
                              <span className="text-slate-500 text-[10px]">{p.role || 'Player'}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 text-[11px] mb-1 font-medium">Captain (C)</label>
                        <select
                          value={team2Captain}
                          onChange={(e) => setTeam2Captain(e.target.value)}
                          className="w-full h-8 px-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white text-[11px]"
                        >
                          <option value="">Select Captain</option>
                          {team2Players
                            .filter((p) => team2Selected.includes(p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 text-[11px] mb-1 font-medium">Wicketkeeper (WK)</label>
                        <select
                          value={team2Keeper}
                          onChange={(e) => setTeam2Keeper(e.target.value)}
                          className="w-full h-8 px-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white text-[11px]"
                        >
                          <option value="">Select Wicketkeeper</option>
                          {team2Players
                            .filter((p) => team2Selected.includes(p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={savingXI || team1Selected.length === 0 || team2Selected.length === 0}
                  >
                    {savingXI ? 'Saving XI...' : 'Confirm Playing XI'}
                  </Button>
                </div>
              </form>
            </BentoCardContent>
          </BentoCard>

          {/* STEP 4: INNINGS START SCREEN (colSpan 12) */}
          {match.tossWinnerId && match.playingXI && (
            <BentoCard colSpan={12} variant="featured">
              <BentoCardHeader
                tag="STEP 4"
                title="Start 1st Innings"
                subtitle={`${battingTeam.name} Batting • ${bowlingTeam.name} Bowling`}
              />
              <BentoCardContent>
                <form onSubmit={handleStartInnings} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5 uppercase tracking-wider">
                        Opening Batter (Striker) *
                      </label>
                      <select
                        value={openingStriker}
                        onChange={(e) => setOpeningStriker(e.target.value)}
                        required
                        className="w-full h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                      >
                        <option value="">-- Select Striker --</option>
                        {battingSquad.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.jerseyNumber ? `(#${p.jerseyNumber})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5 uppercase tracking-wider">
                        Non-Striker *
                      </label>
                      <select
                        value={nonStriker}
                        onChange={(e) => setNonStriker(e.target.value)}
                        required
                        className="w-full h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                      >
                        <option value="">-- Select Non-Striker --</option>
                        {battingSquad
                          .filter((p) => p.id !== openingStriker)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} {p.jerseyNumber ? `(#${p.jerseyNumber})` : ''}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5 uppercase tracking-wider">
                        Opening Bowler *
                      </label>
                      <select
                        value={openingBowler}
                        onChange={(e) => setOpeningBowler(e.target.value)}
                        required
                        className="w-full h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                      >
                        <option value="">-- Select Bowler --</option>
                        {bowlingSquad.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.jerseyNumber ? `(#${p.jerseyNumber})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 text-xs">
                      Scoring interface will open immediately with official deterministic engine.
                    </span>
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={startingInnings || !openingStriker || !nonStriker || !openingBowler}
                    >
                      {startingInnings ? 'Starting...' : '⚡ Start Match & Open Scorer'}
                    </Button>
                  </div>
                </form>
              </BentoCardContent>
            </BentoCard>
          )}
        </BentoGrid>
      )}

      {/* QR Code Modal for Public Scoreboard */}
      {showQRModal && (
        <QrModal
          isOpen={showQRModal}
          onClose={() => setShowQRModal(false)}
          publicToken={match.publicToken}
          matchTitle={`${match.team1.name} vs ${match.team2.name}`}
        />
      )}
    </div>
  );
}
