export interface DeliveryDetail {
  sequenceNumber: number;
  label: string;
  runsBatter: number;
  runsExtra: number;
  deliveryType: string;
  extraType?: string | null;
  isWicket: boolean;
  dismissalType?: string | null;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  bowlerId: string;
  bowlerName: string;
}

export interface OverMetrics {
  overNumber: number;
  legalBalls: number;
  runsScored: number;
  wickets: number;
  fours: number;
  sixes: number;
  extras: number;
  runRate: number;
  cumulativeRuns: number;
  cumulativeWickets: number;
  cumulativeRunRate: number;
  bowlerId: string;
  bowlerName: string;
  deliveries: DeliveryDetail[];
  targetRuns?: number | null;
  runsRequired?: number | null;
  ballsRemaining?: number | null;
  requiredRunRate?: number | null;
  momentumScore: number;
  isCompleted: boolean;
}

export type PhaseType = 'BATTING_ADVANTAGE' | 'BOWLING_RECOVERY' | 'BALANCED_STABILITY';

export interface MomentumPhase {
  phaseId: string;
  inningsNumber: 1 | 2;
  startOver: number;
  endOver: number;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  extras: number;
  legalBalls: number;
  runRate: number;
  phaseType: PhaseType;
  title: string;
  description: string;
  prePhaseScore: {
    runs: number;
    wickets: number;
    displayOvers: string;
  };
  postPhaseScore: {
    runs: number;
    wickets: number;
    displayOvers: string;
  };
  keyBatters: Array<{
    playerId: string;
    name: string;
    runs: number;
    balls: number;
  }>;
  keyBowlers: Array<{
    playerId: string;
    name: string;
    overs: string;
    runs: number;
    wickets: number;
  }>;
  aiExplanation?: string | null;
  confidence: 'HIGH' | 'MEDIUM';
}

export interface MomentumMapData {
  matchId: string;
  inningsNumber: 1 | 2;
  battingTeamId: string;
  battingTeamName: string;
  bowlingTeamId: string;
  bowlingTeamName: string;
  totalRuns: number;
  totalWickets: number;
  displayOvers: string;
  overs: OverMetrics[];
  phases: MomentumPhase[];
  matchSituation: string;
  isLive: boolean;
  targetRuns?: number | null;
  cacheKey: string;
}

export interface MatchSummaryData {
  matchId: string;
  status: string;
  summary: string;
  situation: string;
  battingPerformance: string;
  bowlingPerformance: string;
  turningPoints: Array<{ title: string; description: string; phaseType: string }>;
  isAiGenerated: boolean;
  provider?: string;
}

export interface PlayerInsightData {
  playerId: string;
  playerName: string;
  teamName?: string;
  role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER';
  batting?: {
    runs: number;
    ballsFaced: number;
    strikeRate: number;
    fours: number;
    sixes: number;
    dots: number;
    dotBallPercentage: number;
    boundaryPercentage: number;
    isOut: boolean;
    dismissalType?: string | null;
    phaseScores: {
      powerplay: { runs: number; balls: number };
      middle: { runs: number; balls: number };
      death: { runs: number; balls: number };
    };
  } | null;
  bowling?: {
    overs: string;
    legalBalls: number;
    maidens: number;
    runsConceded: number;
    wickets: number;
    economy: number;
    dots: number;
    dotBallPercentage: number;
    boundaryRuns: number;
    phaseFigures: {
      powerplay: { overs: string; runs: number; wickets: number };
      middle: { overs: string; runs: number; wickets: number };
      death: { overs: string; runs: number; wickets: number };
    };
  } | null;
  aiNarrative?: string | null;
}

export interface AskScorecardResponse {
  answer: string;
  citations: string[];
  confidence: 'HIGH' | 'MEDIUM' | 'LIMITED';
  provider?: string;
  isAiGenerated: boolean;
}
