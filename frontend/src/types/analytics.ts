export interface PlayerProfile {
  id: string;
  firstName: string;
  lastName: string;
  jerseyNumber?: number | null;
  role: 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  nationality?: string | null;
  profileImageUrl?: string | null;
  teams?: { id: string; name: string; isActive?: boolean }[];
}

export interface BattingStatsSummary {
  matches: number;
  innings: number;
  runs: number;
  ballsFaced: number;
  notOuts: number;
  highestScore: number;
  highestScoreNotOut?: boolean;
  isHighestScoreNotOut?: boolean;
  average: number | null;
  strikeRate: number;
  fours: number;
  sixes: number;
  dots: number;
  dotBalls?: number;
  singles?: number;
  ones: number;
  twos: number;
  threes: number;
  fifties: number;
  hundreds: number;
}

export interface BowlingStatsSummary {
  matches: number;
  innings: number;
  overs: string;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  economy: number;
  dots: number;
  dotBalls?: number;
  wides: number;
  noBalls: number;
  bestBowling: string;
  bestBowlingText?: string;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  bowlingAverage: number | null;
  average?: number | null;
  bowlingStrikeRate: number | null;
  strikeRate?: number | null;
}

export interface CareerAnalytics {
  playerId: string;
  batting: BattingStatsSummary;
  bowling: BowlingStatsSummary;
}

export interface PlayerMatchPerformance {
  matchId: string;
  matchNumber?: number;
  tournamentId: string;
  tournamentName: string;
  date: string;
  teamId: string;
  teamName: string;
  opponentId: string;
  opponentName: string;
  venue: string;
  result: string;
  batting: {
    didBat: boolean;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    isOut: boolean;
    dismissalType?: string | null;
  } | null;
  bowling: {
    didBowl: boolean;
    overs: string;
    legalBalls: number;
    runs: number;
    wickets: number;
    economy: number;
    maidens: number;
    dots: number;
    wides: number;
    noBalls: number;
  } | null;
}

export interface PlayerTournamentStats {
  tournamentId: string;
  tournamentName: string;
  batting: BattingStatsSummary;
  bowling: BowlingStatsSummary;
}

export interface PlayerTournamentStatsItem {
  player: PlayerProfile;
  stats: {
    matchesCount: number;
    batting: BattingStatsSummary;
    bowling: BowlingStatsSummary;
  };
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
  teamName?: string;
  value: number | string;
  secondaryValue?: string;
  qualificationNote?: string;
}

export interface LeaderboardCategory {
  category: string;
  title: string;
  qualificationRule?: string;
  entries: LeaderboardEntry[];
}

export interface TournamentLeaderboardResponse {
  tournamentId: string;
  generatedAt: string;
  leaderboards: {
    mostRuns: LeaderboardCategory;
    highestScore: LeaderboardCategory;
    bestBattingAverage: LeaderboardCategory;
    bestStrikeRate: LeaderboardCategory;
    mostFours: LeaderboardCategory;
    mostSixes: LeaderboardCategory;
    mostWickets: LeaderboardCategory;
    bestBowling: LeaderboardCategory;
    bestEconomy: LeaderboardCategory;
    mostDotBalls: LeaderboardCategory;
    [key: string]: LeaderboardCategory;
  };
}
