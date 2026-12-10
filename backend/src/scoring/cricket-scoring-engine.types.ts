export type DeliveryType = 'LEGAL' | 'WIDE' | 'NO_BALL' | 'DEAD_BALL';
export type ExtraType = 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | 'PENALTY';
export type DismissalType =
  | 'BOWLED'
  | 'CAUGHT'
  | 'LBW'
  | 'STUMPED'
  | 'RUN_OUT'
  | 'HIT_WICKET'
  | 'RETIRED_OUT'
  | 'OBSTRUCTING_FIELD'
  | 'HIT_THE_BALL_TWICE'
  | 'TIMED_OUT';

export interface BallEventInput {
  id?: string;
  inningsId: string;
  overNumber: number;
  ballNumber: number;
  legalBallNumber: number;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  runsBatter: number;
  runsExtra: number;
  deliveryType: DeliveryType;
  extraType?: ExtraType | null;
  isWicket: boolean;
  dismissalType?: DismissalType | null;
  dismissedPlayerId?: string | null;
  fielderId?: string | null;
  sequenceNumber: number;
  incomingBatterId?: string | null;
  nextBowlerId?: string | null;
  createdAt?: string;
}

export interface BatterStats {
  playerId: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  dots: number;
  ones: number;
  twos: number;
  threes: number;
  isOut: boolean;
  dismissalType?: DismissalType | null;
  bowlerId?: string | null;
  fielderId?: string | null;
  strikeRate: number;
}

export interface BowlerStats {
  playerId: string;
  overs: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  dots: number;
  wides: number;
  noBalls: number;
  economy: number;
  bowlingAverage: number | null;
  bowlingStrikeRate: number | null;
}

export interface FallOfWicket {
  wicketNumber: number;
  dismissedPlayerId: string;
  runs: number;
  overs: string;
  overNumber: number;
  ballNumber: number;
}

export interface PartnershipState {
  player1Id: string;
  player2Id: string;
  runs: number;
  balls: number;
  isActive: boolean;
}

export interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalty: number;
  total: number;
}

export interface InningsInitialConfig {
  inningsId: string;
  matchId: string;
  inningsNumber: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  maxOvers: number;
  targetRuns?: number | null;
  initialStrikerId: string;
  initialNonStrikerId: string;
  initialBowlerId: string;
}

export interface InningsState {
  inningsId: string;
  matchId: string;
  inningsNumber: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  maxOvers: number;
  targetRuns?: number | null;
  totalRuns: number;
  wicketsCount: number;
  legalBallsCount: number;
  displayOvers: string;
  currentOverNumber: number;
  currentLegalBallNumber: number;
  currentStrikerId: string;
  currentNonStrikerId: string;
  currentBowlerId: string;
  lastCompletedBowlerId?: string | null;
  pendingNextBowler?: boolean;
  pendingIncomingBatter?: boolean;
  dismissedBatterPosition?: 'STRIKER' | 'NON_STRIKER' | null;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  isTargetReached: boolean;
  extras: ExtrasBreakdown;
  battingStats: Record<string, BatterStats>;
  bowlingStats: Record<string, BowlerStats>;
  fallOfWickets: FallOfWicket[];
  currentPartnership: PartnershipState;
  completedPartnerships: PartnershipState[];
  ballEvents: BallEventInput[];
  playerNames?: Record<string, string>;
}
