export type TournamentFormat = 'LEAGUE' | 'KNOCKOUT' | 'T20';
export type TournamentStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'DRAFT';
export type TournamentStage = 'LEAGUE' | 'KNOCKOUT' | 'COMPLETED';

export type MatchStage = 'LEAGUE' | 'SEMI_FINAL' | 'FINAL';
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'ABANDONED';
export type MatchResultType = 'WIN_RUNS' | 'WIN_WICKETS' | 'TIE' | 'NO_RESULT';

export interface TournamentPointsConfig {
  winPoints: number;
  lossPoints: number;
  tiePoints: number;
  noResultPoints: number;
}

export interface TournamentConfig {
  id: string;
  name: string;
  description?: string;
  format: TournamentFormat;
  maxTeams: number;
  oversPerInnings: number;
  status: TournamentStatus;
  stage: TournamentStage;
  startDate?: string;
  endDate?: string;
  venue?: string;
  pointsConfig: TournamentPointsConfig;
  qualificationCount: number;
  championTeamId?: string | null;
}

export interface TeamInningsResult {
  teamId: string;
  runs: number;
  legalBallsFaced: number;
  wickets: number;
  isAllOut: boolean;
}

export interface CompletedMatchResult {
  matchId: string;
  tournamentId?: string | null;
  stage: MatchStage;
  matchNumber: number;
  team1Id: string;
  team2Id: string;
  status: MatchStatus;
  venue?: string;
  matchDate?: string;
  winnerId?: string | null;
  resultType?: MatchResultType | null;
  winMargin?: string | null;
  team1Innings?: TeamInningsResult | null;
  team2Innings?: TeamInningsResult | null;
  oversPerInnings: number;
  publicToken?: string;
  tossWinnerId?: string | null;
  tossDecision?: 'BAT' | 'BOWL' | null;
  scorerName?: string | null;
  playingXI?: {
    team1PlayerIds: string[];
    team1CaptainId?: string | null;
    team1WkId?: string | null;
    team2PlayerIds: string[];
    team2CaptainId?: string | null;
    team2WkId?: string | null;
  } | null;
  pomPlayerId?: string | null;
}


export interface TournamentStanding {
  tournamentId: string;
  teamId: string;
  teamName?: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  runsAgainst: number;
  legalBallsFaced: number;
  legalBallsBowled: number;
  effectiveLegalBallsFaced: number;
  effectiveLegalBallsBowled: number;
  netRunRate: number;
  rank?: number;
}

export interface GeneratedFixture {
  matchNumber: number;
  team1Id: string;
  team2Id: string;
  stage: MatchStage;
  venue?: string;
  matchDate?: string;
}

export interface QualificationSeed {
  seed: number;
  teamId: string;
  teamName?: string;
  points: number;
  netRunRate: number;
}

export interface KnockoutBracket {
  semiFinal1: GeneratedFixture & { matchId?: string; winnerId?: string };
  semiFinal2: GeneratedFixture & { matchId?: string; winnerId?: string };
  final?: (GeneratedFixture & { matchId?: string; winnerId?: string }) | null;
  championId?: string | null;
}
