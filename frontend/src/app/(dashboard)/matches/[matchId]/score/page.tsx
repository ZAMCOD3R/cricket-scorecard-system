'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Alert } from '@/components/ui/alert';
import { QrModal } from '@/components/qr-modal';
import { OverTimeline, BallEventItem } from '@/components/over-timeline';
import { WicketModal } from '@/components/wicket-modal';
import { SelectBowlerModal, EligibleBowler } from '@/components/select-bowler-modal';
import { SelectBatterModal } from '@/components/select-batter-modal';
import { EditBallModal } from '@/components/edit-ball-modal';
import { KeyboardShortcutsModal } from '@/components/keyboard-shortcuts-modal';
import { StartInnings2Modal } from '@/components/start-innings2-modal';
import { ScorecardFullView, ScorecardInningsData } from '@/components/scorecard-full-view';
import { MatchResultCard } from '@/components/match-result-card';
import { resolvePlayerName } from '@/lib/player-resolver';
import { api } from '@/lib/api';
import { CricketMomentumMap } from '@/components/ai/CricketMomentumMap';
import { PhaseBreakdownModal } from '@/components/ai/PhaseBreakdownModal';
import { AiMatchAnalystCard } from '@/components/ai/AiMatchAnalystCard';
import { PlayerInsightsModal } from '@/components/ai/PlayerInsightsModal';
import { AskYourScorecard } from '@/components/ai/AskYourScorecard';
import { MomentumMapData, MomentumPhase, MatchSummaryData, PlayerInsightData } from '@/types/ai';

interface InningsState {
  inningsId: string;
  inningsNumber?: number;
  matchId?: string;
  battingTeamId?: string;
  bowlingTeamId?: string;
  totalRuns: number;
  wicketsCount: number;
  legalBallsCount: number;
  displayOvers: string;
  currentOverNumber?: number;
  currentLegalBallNumber?: number;
  status: string;
  targetRuns?: number | null;
  currentStrikerId: string;
  currentNonStrikerId: string;
  currentBowlerId: string;
  lastCompletedBowlerId?: string | null;
  pendingNextBowler?: boolean;
  pendingIncomingBatter?: boolean;
  dismissedBatterPosition?: 'STRIKER' | 'NON_STRIKER' | null;
  playerNames?: Record<string, string>;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    total: number;
  };
  battingStats: Record<
    string,
    { playerId: string; runs: number; ballsFaced: number; fours: number; sixes: number; isOut: boolean; strikeRate: number }
  >;
  bowlingStats: Record<
    string,
    { playerId: string; overs: string; runsConceded: number; wickets: number; economy: number; maidens?: number }
  >;
  fallOfWickets: Array<{ wicketNumber: number; runs: number; overs: string; dismissedPlayerId: string }>;
  ballEvents: BallEventItem[];
  currentPartnership?: {
    runs: number;
    balls: number;
  } | null;
}

interface MatchDetails {
  matchId: string;
  publicToken?: string;
  tournamentId?: string | null;
  tournamentName?: string;
  status: string;
  team1?: { id: string; name: string };
  team2?: { id: string; name: string };
  winnerId?: string | null;
  winnerName?: string | null;
  winMargin?: string | null;
  result?: string | null;
  tossWinnerId?: string | null;
  tossDecision?: string | null;
  oversPerInnings?: number;
  currentInningsId?: string;
  playerOfTheMatch?: {
    id: string;
    name: string;
    teamName: string;
    summary: string;
  } | null;
  pomPlayerId?: string | null;
}

export default function MatchScoringPage() {
  const params = useParams();
  const matchIdParam = (params?.matchId as string) || 'inn-demo';
  const [currentInningsId, setCurrentInningsId] = useState<string>(
    matchIdParam.includes('-inn') ? matchIdParam : `${matchIdParam}-inn1`
  );

  const [activeTab, setActiveTab] = useState<'SCORING' | 'SCORECARD' | 'AI_INSIGHTS' | 'MOMENTUM_MAP'>('SCORING');
  const [state, setState] = useState<InningsState | null>(null);
  const [matchData, setMatchData] = useState<MatchDetails | null>(null);
  const [scorecardInnings, setScorecardInnings] = useState<ScorecardInningsData[]>([]);
  const [matchSummary, setMatchSummary] = useState<any>(null);

  // AI Intelligence Suite State
  const [momentumData, setMomentumData] = useState<MomentumMapData | null>(null);
  const [aiSummary, setAiSummary] = useState<MatchSummaryData | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<MomentumPhase | null>(null);
  const [isPhaseModalOpen, setIsPhaseModalOpen] = useState(false);
  const [selectedPlayerInsight, setSelectedPlayerInsight] = useState<PlayerInsightData | null>(null);
  const [isPlayerInsightOpen, setIsPlayerInsightOpen] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isPlayerInsightLoading, setIsPlayerInsightLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedExtra, setSelectedExtra] = useState<'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE'>('NONE');

  // Squad and Team data
  const [team1Players, setTeam1Players] = useState<Array<{ id: string; name: string }>>([]);
  const [team2Players, setTeam2Players] = useState<Array<{ id: string; name: string }>>([]);
  const [squadNames, setSquadNames] = useState<Record<string, string>>({});

  // Modals
  const [isWicketModalOpen, setIsWicketModalOpen] = useState(false);
  const [isBowlerModalOpen, setIsBowlerModalOpen] = useState(false);
  const [isBatterModalOpen, setIsBatterModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isStartInnings2ModalOpen, setIsStartInnings2ModalOpen] = useState(false);

  // Match & Public URL state
  const [publicToken, setPublicToken] = useState<string | null>(null);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Subtle non-blocking score pulse animation
  const prevRunsRef = useRef<number | null>(null);
  const [scorePulse, setScorePulse] = useState(false);

  useEffect(() => {
    if (state?.totalRuns !== undefined) {
      if (prevRunsRef.current !== null && prevRunsRef.current !== state.totalRuns) {
        setScorePulse(true);
        const timer = setTimeout(() => setScorePulse(false), 600);
        return () => clearTimeout(timer);
      }
      prevRunsRef.current = state.totalRuns;
    }
  }, [state?.totalRuns]);

  const fetchAiData = useCallback(async () => {
    setIsAiLoading(true);
    try {
      const [sumRes, momRes] = await Promise.allSettled([
        api.post<MatchSummaryData>(`/ai/matches/${matchIdParam}/summary`, {}),
        api.get<MomentumMapData>(`/ai/matches/${matchIdParam}/momentum`),
      ]);

      if (sumRes.status === 'fulfilled' && sumRes.value.success && sumRes.value.data) {
        setAiSummary(sumRes.value.data);
      }
      if (momRes.status === 'fulfilled' && momRes.value.success && momRes.value.data) {
        setMomentumData(momRes.value.data);
      }
    } catch {
      // Safe catch: AI loading error should never block scoring console
    } finally {
      setIsAiLoading(false);
    }
  }, [matchIdParam]);

  useEffect(() => {
    if (activeTab === 'AI_INSIGHTS' || activeTab === 'MOMENTUM_MAP') {
      void fetchAiData();
    }
  }, [activeTab, fetchAiData]);

  const handleSelectPhase = async (phase: MomentumPhase) => {
    setSelectedPhase(phase);
    setIsPhaseModalOpen(true);
    try {
      const res = await api.get<MomentumPhase>(
        `/ai/matches/${matchIdParam}/momentum/phases/${phase.phaseId}`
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
      const res = await api.post<PlayerInsightData>(`/ai/matches/${matchIdParam}/insights`, {
        playerId,
        inningsNumber: state?.inningsNumber,
      });
      if (res.success && res.data) {
        setSelectedPlayerInsight(res.data);
      }
    } catch {
      // Error handled inside modal
    } finally {
      setIsPlayerInsightLoading(false);
    }
  };

  const loadData = useCallback(async () => {
    let targetInningsId = currentInningsId;

    try {
      const matchRes = await api.get<MatchDetails>(`/matches/${matchIdParam}`);

      if (matchRes.success && matchRes.data) {
        setMatchData(matchRes.data);
        if (matchRes.data.publicToken) {
          setPublicToken(matchRes.data.publicToken);
        }
        if (matchRes.data.currentInningsId) {
          targetInningsId = matchRes.data.currentInningsId;
          setCurrentInningsId(targetInningsId);
        }

        // Fetch team squads to ensure full player rosters are available
        if (matchRes.data.team1?.id && matchRes.data.team2?.id) {
          try {
            const [t1Res, t2Res] = await Promise.all([
              api.get<Array<{ id: string; name: string; firstName?: string; lastName?: string }>>(
                `/teams/${matchRes.data.team1.id}/players`
              ),
              api.get<Array<{ id: string; name: string; firstName?: string; lastName?: string }>>(
                `/teams/${matchRes.data.team2.id}/players`
              ),
            ]);

            const names: Record<string, string> = {};
            if (t1Res.success && t1Res.data) {
              const formattedT1 = t1Res.data.map((p) => ({
                id: p.id,
                name: p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.id,
              }));
              setTeam1Players(formattedT1);
              formattedT1.forEach((p) => (names[p.id] = p.name));
            }
            if (t2Res.success && t2Res.data) {
              const formattedT2 = t2Res.data.map((p) => ({
                id: p.id,
                name: p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.id,
              }));
              setTeam2Players(formattedT2);
              formattedT2.forEach((p) => (names[p.id] = p.name));
            }
            setSquadNames((prev) => ({ ...prev, ...names }));
          } catch {
            // Ignore squad fetch errors
          }
        }
      } else {
        setPublicToken(matchIdParam);
      }
    } catch {
      setPublicToken(matchIdParam);
    }

    // Fetch full scorecard
    try {
      const scRes = await api.get<{ match: any; innings: ScorecardInningsData[]; summary: any }>(
        `/matches/${matchIdParam}/scorecard`
      );
      if (scRes.success && scRes.data) {
        setScorecardInnings(scRes.data.innings || []);
        setMatchSummary(scRes.data.summary || null);
      }
    } catch {
      // Scorecard not yet available
    }

    try {
      const res = await api.get<InningsState>(`/innings/${targetInningsId}`);
      if (res.success && res.data) {
        setState((prev) => {
          // If switching innings (e.g. from inn1 to inn2), always accept the new innings!
          if (prev && prev.inningsId !== res.data.inningsId) {
            return res.data;
          }
          // If same innings had valid runs/wickets and incoming is empty 0/0 placeholder, keep previous
          if (
            prev &&
            prev.inningsId === res.data.inningsId &&
            prev.totalRuns > 0 &&
            res.data.totalRuns === 0 &&
            (res.data.status === 'COMPLETED' || prev.status === 'COMPLETED')
          ) {
            return prev;
          }
          return res.data;
        });
        if (res.data.pendingNextBowler && res.data.status !== 'COMPLETED') {
          setIsBowlerModalOpen(true);
        }
        if (res.data.pendingIncomingBatter && res.data.status !== 'COMPLETED') {
          setIsBatterModalOpen(true);
        }
      }
    } catch {
      // Do NOT overwrite existing valid score with 0/0 on catch!
      setState((prev) => {
        if (prev && (prev.totalRuns > 0 || prev.ballEvents.length > 0)) {
          return prev;
        }
        return prev || {
          inningsId: targetInningsId,
          inningsNumber: targetInningsId.endsWith('2') ? 2 : 1,
          totalRuns: 0,
          wicketsCount: 0,
          legalBallsCount: 0,
          displayOvers: '0.0',
          status: 'IN_PROGRESS',
          currentStrikerId: 'player-1',
          currentNonStrikerId: 'player-2',
          currentBowlerId: 'player-3',
          playerNames: {
            'player-1': 'Rohit Sharma',
            'player-2': 'Virat Kohli',
            'player-3': 'Jasprit Bumrah',
          },
          extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
          battingStats: {
            'player-1': { playerId: 'player-1', runs: 0, ballsFaced: 0, fours: 0, sixes: 0, isOut: false, strikeRate: 0 },
            'player-2': { playerId: 'player-2', runs: 0, ballsFaced: 0, fours: 0, sixes: 0, isOut: false, strikeRate: 0 },
          },
          bowlingStats: {
            'player-3': { playerId: 'player-3', overs: '0.0', runsConceded: 0, wickets: 0, economy: 0 },
          },
          fallOfWickets: [],
          ballEvents: [],
        };
      });
    }
  }, [matchIdParam, currentInningsId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Determine Batting Team & Bowling Team Players for active innings
  const { battingTeamPlayers, bowlingTeamPlayers } = useMemo(() => {
    if (!state || !matchData) {
      const all = Object.entries(squadNames).map(([id, name]) => ({ id, name }));
      return { battingTeamPlayers: all, bowlingTeamPlayers: all };
    }

    const isTeam1Batting = state.battingTeamId === matchData.team1?.id;
    const batting = isTeam1Batting ? team1Players : team2Players;
    const bowling = isTeam1Batting ? team2Players : team1Players;

    if (batting.length === 0 || bowling.length === 0) {
      const merged = { ...squadNames, ...state.playerNames };
      const fallbackList = Object.entries(merged).map(([id, name]) => ({ id, name }));
      return { battingTeamPlayers: fallbackList, bowlingTeamPlayers: fallbackList };
    }

    return { battingTeamPlayers: batting, bowlingTeamPlayers: bowling };
  }, [state, matchData, team1Players, team2Players, squadNames]);

  // Formatted bowling team players with statistics
  const eligibleBowlersWithStats: EligibleBowler[] = useMemo(() => {
    if (!state) return [];
    return bowlingTeamPlayers.map((p) => {
      const stats = state.bowlingStats[p.id];
      return {
        id: p.id,
        name: p.name,
        overs: stats?.overs || '0.0',
        runsConceded: stats?.runsConceded || 0,
        wickets: stats?.wickets || 0,
        economy: stats?.economy || 0.0,
        maidens: stats?.maidens || 0,
      };
    });
  }, [state, bowlingTeamPlayers]);

  const handleCopyLink = () => {
    if (!publicToken) return;
    const url = typeof window !== 'undefined' ? `${window.location.origin}/live/${publicToken}` : `/live/${publicToken}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Record a delivery (regular, extra, or wicket)
  const handleRecordBall = async (
    runs: number,
    isWicket: boolean,
    dismissalDetails?: {
      dismissalType?: string;
      dismissedPlayerId?: string;
      fielderId?: string;
      incomingBatterId?: string;
    }
  ) => {
    if (loading || state?.status === 'COMPLETED' || isMatchCompleted || (isInn1Completed && !isSecondInnings)) return;
    setLoading(true);

    let runsBatter = runs;
    let runsExtra = 0;
    let deliveryType: 'LEGAL' | 'WIDE' | 'NO_BALL' = 'LEGAL';
    let extraType: 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' = 'NONE';

    if (selectedExtra === 'WIDE') {
      deliveryType = 'WIDE';
      extraType = 'WIDE';
      runsExtra = 1 + runsBatter;
      runsBatter = 0;
    } else if (selectedExtra === 'NO_BALL') {
      deliveryType = 'NO_BALL';
      extraType = 'NO_BALL';
      runsExtra = 1;
    } else if (selectedExtra === 'BYE') {
      extraType = 'BYE';
      runsExtra = runsBatter;
      runsBatter = 0;
    } else if (selectedExtra === 'LEG_BYE') {
      extraType = 'LEG_BYE';
      runsExtra = runsBatter;
      runsBatter = 0;
    }

    try {
      const res = await api.post<InningsState>(`/innings/${currentInningsId}/balls`, {
        runsBatter,
        runsExtra,
        deliveryType,
        extraType,
        isWicket,
        dismissalType: isWicket ? dismissalDetails?.dismissalType || 'BOWLED' : undefined,
        dismissedPlayerId: dismissalDetails?.dismissedPlayerId,
        fielderId: dismissalDetails?.fielderId,
        incomingBatterId: dismissalDetails?.incomingBatterId,
      });

      if (res.success && res.data) {
        setState(res.data);
        setError(null);

        // Check if an incoming batter or next bowler is pending
        if (res.data.pendingIncomingBatter && res.data.status !== 'COMPLETED') {
          setIsBatterModalOpen(true);
        } else if (res.data.pendingNextBowler && res.data.status !== 'COMPLETED') {
          setIsBowlerModalOpen(true);
        }

        // If innings or match completed, refresh match details
        if (res.data.status === 'COMPLETED') {
          void loadData();
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to record this delivery. Your current score has been preserved. Please retry.'
      );
    } finally {
      setLoading(false);
      setSelectedExtra('NONE');
      setIsWicketModalOpen(false);
    }
  };

  // Select next bowler at end of an over
  const handleSelectBowler = async (bowlerId: string) => {
    setLoading(true);
    try {
      const res = await api.post<InningsState>(`/innings/${currentInningsId}/select-bowler`, {
        bowlerId,
      });
      if (res.success && res.data) {
        setState(res.data);
        setError(null);
        setIsBowlerModalOpen(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select bowler');
    } finally {
      setLoading(false);
    }
  };

  // Select incoming batter after a wicket
  const handleSelectBatter = async (playerId: string) => {
    setLoading(true);
    try {
      const res = await api.post<InningsState>(`/innings/${currentInningsId}/select-batter`, {
        playerId,
      });
      if (res.success && res.data) {
        setState(res.data);
        setError(null);
        setIsBatterModalOpen(false);

        if (res.data.pendingNextBowler && res.data.status !== 'COMPLETED') {
          setIsBowlerModalOpen(true);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select incoming batsman');
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.post<InningsState>(`/innings/${currentInningsId}/undo`, {});
      if (res.success && res.data) {
        setState(res.data);
        setError(null);
        void loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to undo ball');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmEdit = async (
    ballId: string,
    patch: { runsBatter?: number; runsExtra?: number; deliveryType?: string; extraType?: string | null; isWicket?: boolean }
  ) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.patch<InningsState>(`/innings/${currentInningsId}/balls/${ballId}`, patch);
      if (res.success && res.data) {
        setState(res.data);
        setError(null);
        setIsEditModalOpen(false);
        void loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to edit ball');
    } finally {
      setLoading(false);
    }
  };

  const handleChangeStrike = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.post<InningsState>(`/innings/${currentInningsId}/change-strike`, {});
      if (res.success && res.data) {
        setState(res.data);
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change strike');
    } finally {
      setLoading(false);
    }
  };

  // Complete / End current innings early (e.g. declaration or wrap-up)
  const handleCompleteInnings = async () => {
    if (!window.confirm('Are you sure you want to declare or conclude this innings?')) return;
    setLoading(true);
    try {
      const res = await api.post<{ success: boolean }>(`/matches/${matchIdParam}/complete-innings`, {
        inningsNumber: state?.inningsNumber || 1,
      });
      if (res.success) {
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete innings');
    } finally {
      setLoading(false);
    }
  };

  // Start 2nd Innings
  const handleStartInnings2 = async (setup: { strikerId: string; nonStrikerId: string; bowlerId: string }) => {
    setLoading(true);
    try {
      const res = await api.post<{ success: boolean; inningsId: string }>(
        `/matches/${matchIdParam}/start-innings`,
        {
          inningsNumber: 2,
          strikerId: setup.strikerId,
          nonStrikerId: setup.nonStrikerId,
          bowlerId: setup.bowlerId,
        }
      );
      if (res.success) {
        setIsStartInnings2ModalOpen(false);
        const newInnId = `${matchIdParam}-inn2`;
        setCurrentInningsId(newInnId);
        try {
          const inn2Res = await api.get<InningsState>(`/innings/${newInnId}`);
          if (inn2Res.success && inn2Res.data) {
            setState(inn2Res.data);
          }
        } catch {
          // Fallback handled in loadData
        }
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start 2nd innings');
    } finally {
      setLoading(false);
    }
  };

  // Override Player of the Match
  const handleOverridePom = async (playerId: string) => {
    try {
      const res = await api.patch<{ success: boolean }>(`/matches/${matchIdParam}/pom`, { playerId });
      if (res.success) {
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update Player of the Match');
    }
  };

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setIsWicketModalOpen(false);
        setIsBowlerModalOpen(false);
        setIsBatterModalOpen(false);
        setIsEditModalOpen(false);
        setIsShortcutsOpen(false);
        setIsQrOpen(false);
        setIsStartInnings2ModalOpen(false);
        return;
      }

      // Record runs: 0, 1, 2, 3, 4, 6
      if (['0', '1', '2', '3', '4', '6'].includes(e.key)) {
        if (state?.status === 'COMPLETED' || isMatchCompleted || (isInn1Completed && !isSecondInnings)) return;
        e.preventDefault();
        const runs = parseInt(e.key, 10);
        void handleRecordBall(runs, false);
      } else if (e.key === 'w' || e.key === 'W') {
        if (state?.status === 'COMPLETED' || isMatchCompleted || (isInn1Completed && !isSecondInnings)) return;
        e.preventDefault();
        setIsWicketModalOpen(true);
      } else if (e.key === 'b' || e.key === 'B') {
        if (state?.status === 'COMPLETED' || isMatchCompleted) return;
        e.preventDefault();
        setIsBowlerModalOpen(true);
      } else if (e.key === 'u' || e.key === 'U') {
        if (isMatchCompleted) return;
        e.preventDefault();
        void handleUndo();
      } else if (e.key === 's' || e.key === 'S') {
        if (state?.status === 'COMPLETED' || isMatchCompleted) return;
        e.preventDefault();
        void handleChangeStrike();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, state]);

  if (!state) return null;

  // Calculate Run Rate
  const parts = (state.displayOvers || '0.0').split('.');
  const oversCompleted = parseInt(parts[0], 10) || 0;
  const legalBalls = parseInt(parts[1], 10) || 0;
  const totalOversDec = oversCompleted + legalBalls / 6;
  const crr = totalOversDec > 0 ? (state.totalRuns / totalOversDec).toFixed(2) : '0.00';

  // Target and Chase Equation
  const isSecondInnings =
    state.inningsNumber === 2 ||
    currentInningsId.endsWith('2') ||
    (state.targetRuns !== undefined && state.targetRuns !== null && state.targetRuns > 0);

  const inn1 = scorecardInnings.find((i) => i.inningsNumber === 1);
  const inn2 = scorecardInnings.find((i) => i.inningsNumber === 2);

  const targetRuns =
    state.targetRuns ??
    (inn1 ? inn1.totalRuns + 1 : scorecardInnings[0] ? scorecardInnings[0].totalRuns + 1 : null);
  const runsNeeded = targetRuns !== null ? Math.max(0, targetRuns - state.totalRuns) : null;
  const maxBalls = (matchData?.oversPerInnings || 20) * 6;
  const ballsRemaining = Math.max(0, maxBalls - state.legalBallsCount);
  const reqRunRate =
    targetRuns !== null && ballsRemaining > 0 && runsNeeded !== null
      ? ((runsNeeded / ballsRemaining) * 6).toFixed(2)
      : runsNeeded === 0
      ? '0.00'
      : 'N/A';

  const mergedPlayerNames = { ...squadNames, ...state.playerNames };
  const strikerName = resolvePlayerName(state.currentStrikerId, mergedPlayerNames);
  const nonStrikerName = resolvePlayerName(state.currentNonStrikerId, mergedPlayerNames);
  const bowlerName = resolvePlayerName(state.currentBowlerId, mergedPlayerNames);

  const strikerStats = state.battingStats[state.currentStrikerId] || { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, strikeRate: 0 };
  const nonStrikerStats = state.battingStats[state.currentNonStrikerId] || { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, strikeRate: 0 };
  const bowlerStats = state.bowlingStats[state.currentBowlerId] || { overs: '0.0', runsConceded: 0, wickets: 0, economy: 0, maidens: 0 };

  const isInn1Completed =
    (inn1 && inn1.status === 'COMPLETED') ||
    (!isSecondInnings && state.status === 'COMPLETED' && state.inningsNumber === 1);

  // 2nd innings has actually been started with players at crease
  const hasInn2Started =
    isSecondInnings &&
    (state.inningsNumber === 2 || currentInningsId.endsWith('2')) &&
    (state.status === 'IN_PROGRESS' || state.ballEvents.length > 0 || state.status === 'COMPLETED');

  // 2nd innings completed ONLY when target reached or all out or overs done or explicit COMPLETED
  const targetReached =
    hasInn2Started && targetRuns !== null && state.totalRuns >= targetRuns;
  const inn2AllOut = hasInn2Started && state.wicketsCount >= 10;
  const inn2OversDone = hasInn2Started && state.legalBallsCount >= maxBalls;
  const isInn2Completed =
    hasInn2Started &&
    (targetReached ||
      inn2AllOut ||
      inn2OversDone ||
      state.status === 'COMPLETED' ||
      (inn2 && inn2.status === 'COMPLETED' && inn2.legalBallsCount > 0));

  // True innings break: 1st innings is finished, 2nd innings has not started yet
  const isInningsBreak = isInn1Completed && !hasInn2Started && !isInn2Completed;

  // True match completion: ONLY when 2nd innings has genuinely finished!
  const isMatchCompleted =
    (hasInn2Started && isInn2Completed) ||
    matchData?.status === 'FINALIZED' ||
    (matchData?.status === 'COMPLETED' && hasInn2Started && isInn2Completed);

  // Batting and Bowling team objects
  const battingTeam = {
    id: state.battingTeamId || matchData?.team1?.id || 't1',
    name:
      state.battingTeamId === matchData?.team1?.id
        ? matchData?.team1?.name || 'Team 1'
        : matchData?.team2?.name || 'Team 2',
  };
  const bowlingTeam = {
    id: state.bowlingTeamId || matchData?.team2?.id || 't2',
    name:
      state.bowlingTeamId === matchData?.team1?.id
        ? matchData?.team1?.name || 'Team 1'
        : matchData?.team2?.name || 'Team 2',
  };

  // Toss details string
  const tossText = matchData?.tossWinnerId
    ? `${matchData.tossWinnerId === matchData.team1?.id ? matchData.team1?.name : matchData.team2?.name} (${
        matchData.tossDecision === 'BAT' ? 'Batting' : 'Bowling'
      })`
    : 'Not Recorded';

  // Yet to bat players list
  const dismissedOrBattingIds = new Set([
    state.currentStrikerId,
    state.currentNonStrikerId,
    ...Object.entries(state.battingStats)
      .filter(([_, b]) => b.isOut || b.ballsFaced > 0)
      .map(([id]) => id),
  ]);
  const yetToBatPlayers = battingTeamPlayers.filter((p) => !dismissedOrBattingIds.has(p.id));

  // Eligible players list for POM override
  const allEligiblePlayers = [...team1Players, ...team2Players];

  // Helper for team short code
  const getShortName = (name?: string) => {
    if (!name) return 'TEAM';
    const words = name.split(' ');
    if (words.length > 1) {
      return words.map((w) => w[0]).join('').slice(0, 5).toUpperCase();
    }
    return name.slice(0, 4).toUpperCase();
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 max-w-7xl mx-auto pb-10 antialiased">
      {/* Section 1: Refined Match Header with Clean Text-Only Navigation & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 sm:pb-3.5 border-b border-slate-200/80 dark:border-slate-800">
        {/* Left: Breadcrumbs & Heading */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href={`/matches/${matchIdParam}`}
            className="text-sm font-semibold text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 motion-safe:transition-colors inline-flex items-center gap-1.5"
          >
            <span>←</span>
            <span>Match</span>
          </Link>
          <span className="text-slate-300 dark:text-slate-700">/</span>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc]">
              Live Scorer
            </h1>
            <StatusBadge status={isInningsBreak ? 'INNINGS_BREAK' : isMatchCompleted ? 'COMPLETED' : matchData?.status || state.status} />
          </div>
        </div>

        {/* Right: Clean, Text-Only Navigation & Utility Actions */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Navigation Views Segmented Control */}
          <div className="bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg flex items-center gap-0.5 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab('SCORING')}
              className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap motion-safe:transition-all motion-safe:duration-150 cursor-pointer flex items-center justify-center ${
                activeTab === 'SCORING'
                  ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
              }`}
            >
              Scorer Console
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SCORECARD')}
              className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap motion-safe:transition-all motion-safe:duration-150 cursor-pointer flex items-center justify-center ${
                activeTab === 'SCORECARD'
                  ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
              }`}
            >
              Full Scorecard
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('AI_INSIGHTS')}
              className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap motion-safe:transition-all motion-safe:duration-150 cursor-pointer flex items-center justify-center ${
                activeTab === 'AI_INSIGHTS'
                  ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
              }`}
            >
              AI Insights
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('MOMENTUM_MAP')}
              className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap motion-safe:transition-all motion-safe:duration-150 cursor-pointer flex items-center justify-center ${
                activeTab === 'MOMENTUM_MAP'
                  ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
              }`}
            >
              Momentum Map
            </button>
          </div>

          {/* Action & Utility Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {publicToken && (
              <>
                <button
                  type="button"
                  onClick={() => setIsQrOpen(true)}
                  className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 motion-safe:transition-all motion-safe:duration-150 active:scale-[0.98] shadow-2xs cursor-pointer"
                >
                  QR Code
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 motion-safe:transition-all motion-safe:duration-150 active:scale-[0.98] shadow-2xs cursor-pointer"
                >
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
                <a
                  href={`/live/${publicToken}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 motion-safe:transition-all motion-safe:duration-150 active:scale-[0.98] shadow-2xs inline-flex items-center justify-center"
                >
                  Spectator View
                </a>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 motion-safe:transition-all motion-safe:duration-150 active:scale-[0.98] shadow-2xs cursor-pointer"
            >
              Shortcuts
            </button>
          </div>
        </div>
      </div>

      {error && (
        <Alert type="error">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{error}</span>
            <div className="flex items-center gap-2 shrink-0">
              {error.toLowerCase().includes('token') && (
                <Link
                  href="/login"
                  className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs transition shadow-2xs"
                >
                  Log In Again →
                </Link>
              )}
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-xs text-rose-700 dark:text-rose-400 underline ml-2 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </Alert>
      )}

      {/* SECTION 2: INNINGS BREAK / READY FOR SECOND INNINGS BANNER */}
      {isInningsBreak && (
        <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-emerald-950/40 via-emerald-900/30 to-slate-900 border-2 border-emerald-500/60 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs uppercase font-extrabold tracking-widest text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                First Innings Completed — Ready for Second Innings
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {inn1?.battingTeam.name || battingTeam.name} scored {inn1?.totalRuns ?? state.totalRuns}/{inn1?.wicketsCount ?? state.wicketsCount} ({inn1?.displayOvers ?? state.displayOvers} ov)
              </h2>
              <p className="text-sm font-semibold text-emerald-300">
                Target for {inn1?.bowlingTeam.name || bowlingTeam.name}:{' '}
                <strong className="text-white text-base">{(inn1?.totalRuns ?? state.totalRuns) + 1} Runs</strong>{' '}
                ({matchData?.oversPerInnings || 20} ov)
              </p>
            </div>

            <Button
              variant="primary"
              size="md"
              onClick={() => setIsStartInnings2ModalOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-6 py-3 shadow-md shrink-0 self-start sm:self-auto cursor-pointer"
            >
              Start Second Innings Run Chase →
            </Button>
          </div>
        </div>
      )}

      {/* Over End / Pending Bowler Action Banner */}
      {state.pendingNextBowler && state.status !== 'COMPLETED' && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-500/60 flex items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" strokeWidth={2} />
                <path strokeLinecap="round" strokeWidth={2} d="M12 6v6l4 2" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Over Completed! Please select the next bowler.
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Rule: {bowlerName} cannot bowl consecutive overs.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsBowlerModalOpen(true)}
            className="bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0"
          >
            Select Bowler Now
          </Button>
        </div>
      )}

      {/* VIEW MODE: FULL SCORECARD TAB */}
      {activeTab === 'SCORECARD' && (
        <ScorecardFullView
          innings={scorecardInnings}
          targetRuns={targetRuns}
          chasingTeamName={battingTeam.name}
          runsRequired={runsNeeded}
          ballsRemaining={ballsRemaining}
          requiredRunRate={reqRunRate}
          playerNames={mergedPlayerNames}
          defaultInningsNumber={state.inningsNumber || 1}
          onSelectPlayer={(playerId) => void handleViewPlayerInsight(playerId)}
        />
      )}

      {/* VIEW MODE: AI INSIGHTS TAB */}
      {activeTab === 'AI_INSIGHTS' && (
        <div className="space-y-6">
          <AiMatchAnalystCard
            summary={aiSummary}
            isLoading={isAiLoading}
            onRefresh={() => void fetchAiData()}
          />
          <AskYourScorecard matchIdOrToken={matchIdParam} isPublic={false} />
        </div>
      )}

      {/* VIEW MODE: CRICKET MOMENTUM MAP TAB */}
      {activeTab === 'MOMENTUM_MAP' && (
        <div className="space-y-6">
          <CricketMomentumMap
            data={momentumData}
            isLoading={isAiLoading}
            onSelectPhase={(phase) => void handleSelectPhase(phase)}
          />
        </div>
      )}

      {/* VIEW MODE: LIVE SCORER CONSOLE */}
      {activeTab === 'SCORING' && (
        <div className="space-y-3.5 sm:space-y-4">
          {/* =========================================================================
              CRICINFO/CRICBUZZ LIVE SCORE HERO CARD (Bento Grid Elevated)
              ========================================================================= */}
          <BentoCard colSpan={12} variant="default" className="p-4 sm:p-5 space-y-3 sm:space-y-3.5">
            {/* Top Score Strip: Score, CRR, REQ, Target, and Key Stats */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 sm:pb-3.5 border-b border-slate-100 dark:border-[#1a293e]">
              <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3.5">
                {isSecondInnings && inn1 && (
                  <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {getShortName(inn1.battingTeam.name)} {inn1.totalRuns}-{inn1.wicketsCount} ({inn1.displayOvers}) ·
                  </span>
                )}
                <h2
                  className={`text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight motion-safe:transition-all motion-safe:duration-200 ${
                    scorePulse ? 'text-emerald-600 dark:text-emerald-400 scale-[1.02]' : ''
                  }`}
                >
                  {getShortName(battingTeam.name)} {state.totalRuns} - {state.wicketsCount}{' '}
                  <span className="text-base sm:text-lg font-bold text-slate-600 dark:text-slate-400">
                    ({state.displayOvers} ov)
                  </span>
                </h2>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium">
                    CRR: <strong className="font-mono font-bold">{crr}</strong>
                  </span>
                  {isSecondInnings && reqRunRate !== 'N/A' && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-medium">
                      REQ: <strong className="font-mono font-bold">{reqRunRate}</strong>
                    </span>
                  )}
                </div>
                {isInningsBreak ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-amber-500 text-white shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    First Innings Completed · Target: {(inn1?.totalRuns ?? state.totalRuns) + 1} runs
                  </span>
                ) : isSecondInnings && (
                  (runsNeeded !== null && runsNeeded <= 0) || isMatchCompleted ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-emerald-600 text-white shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      MATCH WON {matchData?.winnerName ? `· ${matchData.winnerName}` : ''} {matchData?.winMargin ? `(${matchData.winMargin})` : ''}
                    </span>
                  ) : runsNeeded !== null ? (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60">
                      Need {runsNeeded} runs{ballsRemaining > 0 ? ` (${ballsRemaining}b)` : ''}
                    </span>
                  ) : null
                )}
              </div>

              {/* Quick Key Stats in Top Strip */}
              <div className="flex items-center gap-3 sm:gap-3.5 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300">
                <span className="truncate">
                  <strong className="text-slate-500 dark:text-slate-400 font-semibold">Partnership:</strong>{' '}
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {state.currentPartnership ? `${state.currentPartnership.runs} (${state.currentPartnership.balls}b)` : '0 (0b)'}
                  </span>
                </span>
                <span className="hidden md:inline text-slate-300 dark:text-slate-700">·</span>
                <span className="hidden md:inline truncate">
                  <strong className="text-slate-500 dark:text-slate-400 font-semibold">Extras:</strong>{' '}
                  <span className="font-mono font-medium">
                    {state.extras.total} (w{state.extras.wides}, nb{state.extras.noBalls}, b{state.extras.byes}, lb{state.extras.legByes})
                  </span>
                </span>
                {tossText && (
                  <>
                    <span className="hidden lg:inline text-slate-300 dark:text-slate-700">·</span>
                    <span className="hidden lg:inline truncate text-xs text-slate-500 max-w-[220px]" title={tossText}>
                      {tossText}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Players Area: Batters at Crease (Left) & Current Bowler + Recent Balls (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5">
              {/* Batters Table (Span 7 on desktop) */}
              <div className="lg:col-span-7 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs sm:text-[13px]">
                  <thead>
                    <tr className="bg-slate-50/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs">
                      <th className="py-2 px-3">Batter</th>
                      <th className="py-2 px-2.5 text-right">R</th>
                      <th className="py-2 px-2.5 text-right">B</th>
                      <th className="py-2 px-2.5 text-right">4s</th>
                      <th className="py-2 px-2.5 text-right">6s</th>
                      <th className="py-2 px-3 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-[#0e1726]">
                    {/* Striker */}
                    <tr className="bg-emerald-50/50 dark:bg-emerald-950/20">
                      <td className="py-2 sm:py-2.5 px-3">
                        <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                          <span className="truncate max-w-[130px] sm:max-w-none">{strikerName}</span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-600 text-white font-black tracking-wider">
                            * STRIKER
                          </span>
                        </span>
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                        {strikerStats.runs}
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {strikerStats.ballsFaced}
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {strikerStats.fours}
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {strikerStats.sixes}
                      </td>
                      <td className="py-2 sm:py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                        {strikerStats.strikeRate?.toFixed(1) || '0.0'}
                      </td>
                    </tr>

                    {/* Non-Striker */}
                    <tr>
                      <td className="py-2 sm:py-2.5 px-3">
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[130px] sm:max-w-none">
                          {nonStrikerName}
                        </span>
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                        {nonStrikerStats.runs}
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {nonStrikerStats.ballsFaced}
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {nonStrikerStats.fours}
                      </td>
                      <td className="py-2 sm:py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {nonStrikerStats.sixes}
                      </td>
                      <td className="py-2 sm:py-2.5 px-3 text-right text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {nonStrikerStats.strikeRate?.toFixed(1) || '0.0'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Bowler Table + Recent Deliveries (Span 5 on desktop) */}
              <div className="lg:col-span-5 space-y-2 flex flex-col justify-between">
                <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs sm:text-[13px]">
                    <thead>
                      <tr className="bg-slate-50/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs">
                        <th className="py-2 px-3">Bowler</th>
                        <th className="py-2 px-2 text-right">O</th>
                        <th className="py-2 px-2 text-right">M</th>
                        <th className="py-2 px-2 text-right">R</th>
                        <th className="py-2 px-2 text-right">W</th>
                        <th className="py-2 px-3 text-right">ECO</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#0e1726]">
                      <tr>
                        <td className="py-2 sm:py-2.5 px-3">
                          <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                            <span className="truncate max-w-[110px] sm:max-w-none">{bowlerName}</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-sky-600 text-white font-black tracking-wider">
                              * BOWLING
                            </span>
                          </span>
                        </td>
                        <td className="py-2 sm:py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {bowlerStats.overs}
                        </td>
                        <td className="py-2 sm:py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {bowlerStats.maidens || 0}
                        </td>
                        <td className="py-2 sm:py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {bowlerStats.runsConceded}
                        </td>
                        <td className="py-2 sm:py-2.5 px-2 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                          {bowlerStats.wickets}
                        </td>
                        <td className="py-2 sm:py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400 font-semibold">
                          {bowlerStats.economy?.toFixed(2) || '0.00'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Recent Deliveries */}
                <div className="flex items-center justify-between gap-2 text-xs font-semibold px-1 py-0.5">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider shrink-0 font-bold">Recent:</span>
                  <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                    {state.ballEvents.length === 0 ? (
                      <span className="text-slate-400 text-xs italic">Ready for first ball</span>
                    ) : (
                      state.ballEvents.slice(-8).map((b) => {
                        const isWicket = b.isWicket;
                        const isFour = b.runsBatter === 4;
                        const isSix = b.runsBatter === 6;
                        const isWide = b.deliveryType === 'WIDE';
                        const isNb = b.deliveryType === 'NO_BALL';

                        let badgeStyle =
                          'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700';
                        if (isWicket) badgeStyle = 'bg-rose-600 text-white font-black border-rose-600';
                        else if (isFour) badgeStyle = 'bg-emerald-600 text-white font-black border-emerald-600';
                        else if (isSix) badgeStyle = 'bg-purple-600 text-white font-black border-purple-600';
                        else if (isWide || isNb) badgeStyle = 'bg-amber-500 text-white font-bold border-amber-500';

                        let label = `${b.runsBatter}`;
                        if (isWicket) label = 'W';
                        else if (isWide) label = b.runsExtra > 1 ? `${b.runsExtra}Wd` : 'Wd';
                        else if (isNb) label = 'Nb';

                        return (
                          <span
                            key={b.sequenceNumber}
                            className={`w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full flex items-center justify-center text-xs border font-mono tabular-nums shadow-2xs shrink-0 ${badgeStyle}`}
                          >
                            {label}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Yet to Bat (compact horizontal strip) */}
            {yetToBatPlayers.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 pt-2 px-1 border-t border-slate-100 dark:border-slate-800/80 overflow-hidden">
                <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0 uppercase tracking-wider text-[11px]">
                  Yet to bat ({yetToBatPlayers.length}):
                </span>
                <span className="truncate font-medium">
                  {yetToBatPlayers.map((p) => p.name).join(', ')}
                </span>
              </div>
            )}
          </BentoCard>

          {/* SECTION 4: MATCH COMPLETE VIEW / INNINGS BREAK / LIVE SCORING CONSOLE */}
          {isMatchCompleted ? (
            <div className="space-y-4">
              <MatchResultCard
                match={{
                  matchId: matchData?.matchId || matchIdParam,
                  tournamentName: matchData?.tournamentName,
                  team1: matchData?.team1 || { id: 't1', name: 'Team 1' },
                  team2: matchData?.team2 || { id: 't2', name: 'Team 2' },
                  winnerId: matchData?.winnerId,
                  winnerName: matchData?.winnerName,
                  winMargin: matchData?.winMargin,
                  result: matchData?.result,
                  status: matchData?.status || 'COMPLETED',
                  playerOfTheMatch: matchData?.playerOfTheMatch || matchSummary?.playerOfTheMatch,
                }}
                inningsSummary={scorecardInnings.map((inn) => ({
                  inningsNumber: inn.inningsNumber,
                  battingTeamName: inn.battingTeam.name,
                  totalRuns: inn.totalRuns,
                  wicketsCount: inn.wicketsCount,
                  displayOvers: inn.displayOvers,
                }))}
                summary={matchSummary}
                isScorer={true}
                eligiblePlayers={allEligiblePlayers}
                onOverridePom={(pId) => void handleOverridePom(pId)}
                onViewScorecard={() => setActiveTab('SCORECARD')}
              />
            </div>
          ) : isInningsBreak ? (
            <BentoCard colSpan={12} variant="default" className="p-6 sm:p-8 text-center border border-emerald-500/30 shadow-md">
              <div className="max-w-md mx-auto space-y-4">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-black text-2xl shadow-inner">
                  ✓
                </div>
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-1.5">
                    First Innings Completed — Ready for Second Innings
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    {inn1?.battingTeam.name || battingTeam.name} scored {inn1?.totalRuns ?? state.totalRuns}/{inn1?.wicketsCount ?? state.wicketsCount}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Completed in {inn1?.displayOvers ?? state.displayOvers} overs (CRR: {crr})
                  </p>
                  <div className="mt-3.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                    🎯 Target: <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">{(inn1?.totalRuns ?? state.totalRuns) + 1} runs</span> for {inn1?.bowlingTeam.name || bowlingTeam.name} to win ({matchData?.oversPerInnings || 20} ov)
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => setIsStartInnings2ModalOpen(true)}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md py-3 text-sm cursor-pointer active:scale-[0.99] motion-safe:transition-transform"
                >
                  Start Second Innings Run Chase →
                </Button>
              </div>
            </BentoCard>
          ) : (
            <BentoCard
              colSpan={12}
              variant="default"
              className="overflow-hidden antialiased"
              style={{
                fontFamily:
                  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", "Inter", sans-serif',
              }}
            >
              <BentoCardHeader
                tag="CONSOLE"
                badge={
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                    ACTIVE
                  </span>
                }
                title="Scoring Console"
                subtitle="Primary ball recording controls with instant tactile feedback"
                action={
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
                    Shortcuts active (0-6, W, U, S, B)
                  </span>
                }
              />
              <BentoCardContent className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
                {/* 1. EXTRA DELIVERY MODIFIER BAR */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Extra Delivery Modifier:
                    </span>
                    {selectedExtra !== 'NONE' && (
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                        <span>{selectedExtra} ARMED — select runs off this delivery</span>
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
                    {[
                      { mode: 'NONE', label: 'Regular Ball', sub: 'Legal delivery' },
                      { mode: 'WIDE', label: 'WIDE (+1)', sub: 'Re-bowl + 1r' },
                      { mode: 'NO_BALL', label: 'NO BALL (+1)', sub: 'Free hit' },
                      { mode: 'BYE', label: 'BYE (B)', sub: 'Off body/bat' },
                      { mode: 'LEG_BYE', label: 'LEG BYE (LB)', sub: 'Off body' },
                    ].map(({ mode, label, sub }) => {
                      const isActive = selectedExtra === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setSelectedExtra(mode as any)}
                          className={`h-9 sm:h-10 px-3 rounded-lg text-left border motion-safe:transition-all motion-safe:duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-between gap-1.5 ${
                            isActive
                              ? 'bg-amber-500 text-white border-amber-600 shadow-xs font-bold ring-2 ring-amber-400/40'
                              : 'bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <span className="text-xs font-bold tracking-tight truncate">{label}</span>
                          <span className={`text-[10px] hidden md:inline truncate ${isActive ? 'text-amber-100 font-semibold' : 'text-slate-400 font-medium'}`}>
                            {sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. PRIMARY SCORING GRID (Runs + WICKET directly visible with uniform dimensions) */}
                <div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-2.5 lg:gap-3">
                    {/* Runs 0, 1, 2, 3 */}
                    {[
                      { runs: 0, label: '0', sub: 'DOT' },
                      { runs: 1, label: '1', sub: 'SINGLE' },
                      { runs: 2, label: '2', sub: 'TWO' },
                      { runs: 3, label: '3', sub: 'THREE' },
                    ].map(({ runs, label, sub }) => (
                      <button
                        key={runs}
                        disabled={loading}
                        onClick={() => void handleRecordBall(runs, false)}
                        className="h-14 sm:h-15 lg:h-16 rounded-xl font-bold motion-safe:transition-all motion-safe:duration-150 active:scale-[0.97] flex flex-col items-center justify-center select-none shadow-2xs border bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-700/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span className="text-2xl sm:text-3xl font-black font-mono leading-none tracking-tight">{label}</span>
                        <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">{sub}</span>
                      </button>
                    ))}

                    {/* Boundary 4 */}
                    <button
                      disabled={loading}
                      onClick={() => void handleRecordBall(4, false)}
                      className="h-14 sm:h-15 lg:h-16 rounded-xl font-bold motion-safe:transition-all motion-safe:duration-150 active:scale-[0.97] flex flex-col items-center justify-center select-none shadow-2xs border bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border-emerald-600 dark:border-emerald-500 hover:border-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="text-2xl sm:text-3xl font-black font-mono leading-none tracking-tight">4</span>
                      <span className="text-[10px] sm:text-[11px] text-emerald-100 font-extrabold uppercase tracking-wider mt-1">FOUR</span>
                    </button>

                    {/* Boundary 6 */}
                    <button
                      disabled={loading}
                      onClick={() => void handleRecordBall(6, false)}
                      className="h-14 sm:h-15 lg:h-16 rounded-xl font-bold motion-safe:transition-all motion-safe:duration-150 active:scale-[0.97] flex flex-col items-center justify-center select-none shadow-2xs border bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white border-indigo-600 dark:border-indigo-500 hover:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="text-2xl sm:text-3xl font-black font-mono leading-none tracking-tight">6</span>
                      <span className="text-[10px] sm:text-[11px] text-indigo-100 font-extrabold uppercase tracking-wider mt-1">SIX</span>
                    </button>

                    {/* WICKET BUTTON (Consistent sizing, centered, distinct accessible danger style) */}
                    <button
                      disabled={loading}
                      onClick={() => setIsWicketModalOpen(true)}
                      className="h-14 sm:h-15 lg:h-16 rounded-xl font-bold motion-safe:transition-all motion-safe:duration-150 active:scale-[0.97] flex flex-col items-center justify-center select-none shadow-2xs border bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white border-rose-600 dark:border-rose-500 hover:border-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50 col-span-2 sm:col-span-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="text-base sm:text-lg lg:text-xl font-black tracking-tight leading-none">WICKET</span>
                      <span className="text-[10px] sm:text-[11px] text-rose-100 font-extrabold uppercase tracking-wider mt-1">OUT [W]</span>
                    </button>
                  </div>
                </div>

                {/* 3. ESSENTIAL SCORER ACTION TOOLBAR (Comfortable height & spacing) */}
                <div className="pt-2.5 sm:pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={loading}
                      onClick={() => void handleUndo()}
                      className="w-full h-9 sm:h-9.5 text-xs font-semibold border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-amber-500 active:scale-[0.98] motion-safe:transition-all motion-safe:duration-150 flex items-center justify-center"
                      title="Undo last delivery (Key: U)"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M3 10h10a5 5 0 015 5v2m0 0l-4-4m4 4l4-4" />
                      </svg>
                      <span>Undo [U]</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={loading}
                      onClick={() => void handleChangeStrike()}
                      className="w-full h-9 sm:h-9.5 text-xs font-semibold border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-500 active:scale-[0.98] motion-safe:transition-all motion-safe:duration-150 flex items-center justify-center"
                      title="Switch active striker at crease (Key: S)"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5 shrink-0 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M7 16V4m0 0L3 8m4-4l4 4m6 4v12m0 0l4-4m-4 4l-4-4" />
                      </svg>
                      <span>Strike [S]</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={loading}
                      onClick={() => setIsBowlerModalOpen(true)}
                      className="w-full h-9 sm:h-9.5 text-xs font-semibold border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-sky-500 active:scale-[0.98] motion-safe:transition-all motion-safe:duration-150 flex items-center justify-center"
                      title="Select next bowler (Key: B)"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5 shrink-0 text-sky-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" strokeWidth={2} />
                        <path strokeLinecap="round" strokeWidth={1.8} d="M12 3a9 9 0 019 9M12 21a9 9 0 01-9-9" />
                      </svg>
                      <span>Bowler [B]</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={loading}
                      onClick={() => setIsEditModalOpen(true)}
                      className="w-full h-9 sm:h-9.5 text-xs font-semibold border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-purple-500 active:scale-[0.98] motion-safe:transition-all motion-safe:duration-150 flex items-center justify-center"
                      title="Modify any previous ball"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5 shrink-0 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      <span>Edit Ball</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={loading}
                      onClick={() => void handleCompleteInnings()}
                      className="w-full h-9 sm:h-9.5 text-xs font-semibold border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 active:scale-[0.98] motion-safe:transition-all motion-safe:duration-150 flex items-center justify-center"
                      title="Declare or end current innings"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5 shrink-0 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <rect x="5" y="5" width="14" height="14" rx="2" strokeWidth={2} />
                      </svg>
                      <span>End Innings</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsShortcutsOpen(true)}
                      className="w-full h-9 sm:h-9.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white active:scale-[0.98] motion-safe:transition-all motion-safe:duration-150 flex items-center justify-center"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <rect x="2" y="6" width="20" height="12" rx="2" strokeWidth={2} />
                        <path strokeLinecap="round" strokeWidth={2} d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
                      </svg>
                      <span>Shortcuts</span>
                    </Button>
                  </div>
                </div>
              </BentoCardContent>
            </BentoCard>
          )}

          {/* Section 5: Cricket-Aware Over Timeline */}
          <BentoCard colSpan={12} variant="default" className="overflow-hidden">
            <BentoCardHeader
              tag="DELIVERIES"
              title="Over-by-Over Delivery Timeline"
              subtitle="Full chronological delivery feed with bowler assignments and extras."
            />
            <BentoCardContent className="p-4 sm:p-5">
              <OverTimeline
                ballEvents={state.ballEvents}
                playerNames={mergedPlayerNames}
                currentBowlerId={state.currentBowlerId}
              />
            </BentoCardContent>
          </BentoCard>
        </div>
      )}

      {/* Wicket Confirmation Modal with Incoming Batter Selection */}
      <WicketModal
        isOpen={isWicketModalOpen}
        onClose={() => setIsWicketModalOpen(false)}
        onConfirm={(details) => void handleRecordBall(details.runsBatter, true, details)}
        strikerId={state.currentStrikerId}
        nonStrikerId={state.currentNonStrikerId}
        playerNames={mergedPlayerNames}
        battingTeamPlayers={battingTeamPlayers}
        bowlingTeamPlayers={bowlingTeamPlayers}
        battingStats={state.battingStats}
        wicketsCount={state.wicketsCount}
        isLoading={loading}
      />

      {/* Automatic & Manual Bowler Selection Modal */}
      <SelectBowlerModal
        isOpen={isBowlerModalOpen}
        onClose={() => setIsBowlerModalOpen(false)}
        onConfirm={(bowlerId) => void handleSelectBowler(bowlerId)}
        currentBowlerId={state.currentBowlerId}
        lastCompletedBowlerId={state.lastCompletedBowlerId}
        bowlingTeamPlayers={eligibleBowlersWithStats}
        overNumber={oversCompleted}
        isLoading={loading}
      />

      {/* Select Incoming Batter Modal (if pending) */}
      <SelectBatterModal
        isOpen={isBatterModalOpen}
        onClose={() => setIsBatterModalOpen(false)}
        onConfirm={(playerId) => void handleSelectBatter(playerId)}
        battingTeamPlayers={battingTeamPlayers}
        battingStats={state.battingStats}
        strikerId={state.currentStrikerId}
        nonStrikerId={state.currentNonStrikerId}
        dismissedBatterPosition={state.dismissedBatterPosition}
        isLoading={loading}
      />

      {/* Start 2nd Innings Modal */}
      <StartInnings2Modal
        isOpen={isStartInnings2ModalOpen}
        onClose={() => setIsStartInnings2ModalOpen(false)}
        onConfirm={handleStartInnings2}
        targetRuns={targetRuns || 0}
        inn1Score={
          inn1
            ? {
                runs: inn1.totalRuns,
                wickets: inn1.wicketsCount,
                overs: inn1.displayOvers,
                teamName: inn1.battingTeam.name,
              }
            : undefined
        }
        battingTeam={bowlingTeam}
        bowlingTeam={battingTeam}
        battingPlayers={bowlingTeamPlayers}
        bowlingPlayers={battingTeamPlayers}
        isLoading={loading}
      />

      {/* Edit Ball Modal */}
      <EditBallModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        ballEvents={state.ballEvents}
        onConfirmEdit={(ballId, patch) => void handleConfirmEdit(ballId, patch)}
        isLoading={loading}
      />

      {/* Keyboard Shortcuts Help Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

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
      {isQrOpen && publicToken && (
        <QrModal
          publicToken={publicToken}
          matchTitle={`${battingTeam.name} vs ${bowlingTeam.name}`}
          isOpen={isQrOpen}
          onClose={() => setIsQrOpen(false)}
        />
      )}
    </div>
  );
}
