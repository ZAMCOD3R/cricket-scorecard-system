import { DismissalType } from '../scoring/cricket-scoring-engine.types.js';
import { convertLegalBallsToOvers } from '../scoring/cricket-scoring-engine.js';

export interface PlayerProfile {
  id: string;
  academyId?: string;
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

export interface BatterMatchRecord {
  playerId: string;
  matchId: string;
  tournamentId: string;
  tournamentName?: string;
  matchNumber?: number;
  date?: string;
  teamId: string;
  teamName?: string;
  opponentId: string;
  opponentName?: string;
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

export interface BowlerMatchRecord {
  playerId: string;
  matchId: string;
  tournamentId: string;
  tournamentName?: string;
  matchNumber?: number;
  date?: string;
  teamId: string;
  teamName?: string;
  opponentId: string;
  opponentName?: string;
  overs: string;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  dots: number;
  wides: number;
  noBalls: number;
  economy: number;
  bowlingAverage: number | null;
  bowlingStrikeRate: number | null;
}

export interface BattingAnalyticsSummary {
  matches: number;
  innings: number;
  runs: number;
  ballsFaced: number;
  notOuts: number;
  highestScore: number;
  isHighestScoreNotOut: boolean;
  average: number | null; // runs / dismissals. null if 0 dismissals
  strikeRate: number; // (runs / ballsFaced) * 100
  fours: number;
  sixes: number;
  dots: number;
  ones: number;
  twos: number;
  threes: number;
  fifties: number;
  hundreds: number;
}

export interface BowlingAnalyticsSummary {
  matches: number;
  innings: number; // spells bowled
  overs: string;
  legalBalls: number;
  runsConceded: number;
  wickets: number; // credited wickets
  maidens: number;
  economy: number;
  dots: number;
  wides: number;
  noBalls: number;
  bestBowling: string;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  bowlingAverage: number | null; // runsConceded / wickets
  bowlingStrikeRate: number | null; // legalBalls / wickets
}

export interface CareerAnalytics {
  playerId: string;
  batting: BattingAnalyticsSummary;
  bowling: BowlingAnalyticsSummary;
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
    dismissalType?: DismissalType | null;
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

export interface PlayerHistoryFilters {
  tournamentId?: string;
  teamId?: string;
  opponentId?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
  teamName: string;
  primaryValue: number | string;
  secondaryValue: string;
  metricLabel: string;
  isQualified: boolean;
  qualificationNote: string;
}

export interface TournamentLeaderboards {
  mostRuns: LeaderboardEntry[];
  highestScores: LeaderboardEntry[];
  bestBattingAverage: LeaderboardEntry[];
  bestStrikeRate: LeaderboardEntry[];
  mostFours: LeaderboardEntry[];
  mostSixes: LeaderboardEntry[];
  mostWickets: LeaderboardEntry[];
  bestBowling: LeaderboardEntry[];
  bestEconomy: LeaderboardEntry[];
  mostDotBalls: LeaderboardEntry[];
}

export interface LeaderboardQualificationRules {
  minBattingAverageBalls?: number;
  minBattingAverageInnings?: number;
  minStrikeRateBalls?: number;
  minBowlingEconomyBalls?: number;
}

export const DEFAULT_QUALIFICATION_RULES: LeaderboardQualificationRules = {
  minBattingAverageBalls: 20,
  minBattingAverageInnings: 1,
  minStrikeRateBalls: 20,
  minBowlingEconomyBalls: 12, // 2 overs
};

/**
 * Aggregates batting statistics across verified innings/match records
 */
export function aggregateBattingAnalytics(
  records: BatterMatchRecord[],
  totalParticipatedMatches?: number
): BattingAnalyticsSummary {
  const innings = records.length;
  // If totalParticipatedMatches is not provided, fallback to distinct matches in records
  const distinctMatches = new Set(records.map((r) => r.matchId));
  const matches = totalParticipatedMatches !== undefined ? totalParticipatedMatches : distinctMatches.size;

  let totalRuns = 0;
  let totalBalls = 0;
  let totalFours = 0;
  let totalSixes = 0;
  let totalDots = 0;
  let totalOnes = 0;
  let totalTwos = 0;
  let totalThrees = 0;
  let dismissals = 0;
  let fifties = 0;
  let hundreds = 0;
  let highestScore = 0;
  let isHighestScoreNotOut = false;

  for (const record of records) {
    totalRuns += record.runs;
    totalBalls += record.ballsFaced;
    totalFours += record.fours;
    totalSixes += record.sixes;
    totalDots += record.dots;
    totalOnes += record.ones;
    totalTwos += record.twos;
    totalThrees += record.threes;

    if (record.isOut) {
      dismissals += 1;
    }

    if (record.runs >= 100) {
      hundreds += 1;
    } else if (record.runs >= 50) {
      fifties += 1;
    }

    // Determine highest score
    if (record.runs > highestScore) {
      highestScore = record.runs;
      isHighestScoreNotOut = !record.isOut;
    } else if (record.runs === highestScore && !record.isOut) {
      // If equal runs, not out takes precedence
      isHighestScoreNotOut = true;
    }
  }

  const notOuts = innings - dismissals;
  // Batting average = Runs / dismissals (NOT Runs / innings). Handle 0 dismissals safely.
  const average = dismissals > 0 ? Number((totalRuns / dismissals).toFixed(2)) : null;
  const strikeRate = totalBalls > 0 ? Number(((totalRuns / totalBalls) * 100).toFixed(2)) : 0.0;

  return {
    matches,
    innings,
    runs: totalRuns,
    ballsFaced: totalBalls,
    notOuts,
    highestScore,
    isHighestScoreNotOut,
    average,
    strikeRate,
    fours: totalFours,
    sixes: totalSixes,
    dots: totalDots,
    ones: totalOnes,
    twos: totalTwos,
    threes: totalThrees,
    fifties,
    hundreds,
  };
}

/**
 * Aggregates bowling statistics across verified match records
 */
export function aggregateBowlingAnalytics(
  records: BowlerMatchRecord[],
  totalParticipatedMatches?: number
): BowlingAnalyticsSummary {
  const innings = records.length; // Spells bowled
  const distinctMatches = new Set(records.map((r) => r.matchId));
  const matches = totalParticipatedMatches !== undefined ? totalParticipatedMatches : distinctMatches.size;

  let totalLegalBalls = 0;
  let totalRunsConceded = 0;
  let totalWickets = 0;
  let totalMaidens = 0;
  let totalDots = 0;
  let totalWides = 0;
  let totalNoBalls = 0;

  let bestWickets = 0;
  let bestRuns = Infinity;

  for (const record of records) {
    totalLegalBalls += record.legalBalls;
    totalRunsConceded += record.runsConceded;
    totalWickets += record.wickets;
    totalMaidens += record.maidens;
    totalDots += record.dots;
    totalWides += record.wides;
    totalNoBalls += record.noBalls;

    // Best bowling evaluation: most wickets, then fewest runs
    if (record.wickets > bestWickets) {
      bestWickets = record.wickets;
      bestRuns = record.runsConceded;
    } else if (record.wickets === bestWickets && record.runsConceded < bestRuns) {
      bestRuns = record.runsConceded;
    }
  }

  const overs = convertLegalBallsToOvers(totalLegalBalls);
  const decimalOvers = totalLegalBalls / 6;
  const economy = decimalOvers > 0 ? Number((totalRunsConceded / decimalOvers).toFixed(2)) : 0.0;
  const bowlingAverage = totalWickets > 0 ? Number((totalRunsConceded / totalWickets).toFixed(2)) : null;
  const bowlingStrikeRate = totalWickets > 0 ? Number((totalLegalBalls / totalWickets).toFixed(2)) : null;

  const bestBowling =
    records.length > 0 && bestRuns !== Infinity ? `${bestWickets}/${bestRuns}` : '-';

  return {
    matches,
    innings,
    overs,
    legalBalls: totalLegalBalls,
    runsConceded: totalRunsConceded,
    wickets: totalWickets,
    maidens: totalMaidens,
    economy,
    dots: totalDots,
    wides: totalWides,
    noBalls: totalNoBalls,
    bestBowling,
    bestBowlingWickets: bestWickets,
    bestBowlingRuns: bestRuns === Infinity ? 0 : bestRuns,
    bowlingAverage,
    bowlingStrikeRate,
  };
}

/**
 * Filter match history by tournament, team, opponent, date range
 */
export function filterPlayerMatchHistory(
  records: PlayerMatchPerformance[],
  filters: PlayerHistoryFilters
): PlayerMatchPerformance[] {
  return records.filter((r) => {
    if (filters.tournamentId && r.tournamentId !== filters.tournamentId) {
      return false;
    }
    if (filters.teamId && r.teamId !== filters.teamId) {
      return false;
    }
    if (filters.opponentId && r.opponentId !== filters.opponentId) {
      return false;
    }
    if (filters.dateFrom && r.date && r.date < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && r.date && r.date > filters.dateTo) {
      return false;
    }
    return true;
  });
}

/**
 * Verifies mathematical consistency invariants between career aggregates and match records
 */
export function verifyAnalyticsInvariants(
  careerBatting: BattingAnalyticsSummary,
  careerBowling: BowlingAnalyticsSummary,
  battingRecords: BatterMatchRecord[],
  bowlingRecords: BowlerMatchRecord[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const expectedRuns = battingRecords.reduce((acc, r) => acc + r.runs, 0);
  if (careerBatting.runs !== expectedRuns) {
    errors.push(`Career runs (${careerBatting.runs}) does not equal sum of match runs (${expectedRuns})`);
  }

  const expectedBalls = battingRecords.reduce((acc, r) => acc + r.ballsFaced, 0);
  if (careerBatting.ballsFaced !== expectedBalls) {
    errors.push(`Career balls faced (${careerBatting.ballsFaced}) does not equal sum of match balls (${expectedBalls})`);
  }

  const expectedDismissals = battingRecords.filter((r) => r.isOut).length;
  const expectedNotOuts = battingRecords.length - expectedDismissals;
  if (careerBatting.notOuts !== expectedNotOuts) {
    errors.push(`Career not-outs (${careerBatting.notOuts}) does not equal expected (${expectedNotOuts})`);
  }

  const expectedWickets = bowlingRecords.reduce((acc, r) => acc + r.wickets, 0);
  if (careerBowling.wickets !== expectedWickets) {
    errors.push(`Career wickets (${careerBowling.wickets}) does not equal sum of match wickets (${expectedWickets})`);
  }

  const expectedConceded = bowlingRecords.reduce((acc, r) => acc + r.runsConceded, 0);
  if (careerBowling.runsConceded !== expectedConceded) {
    errors.push(`Career runs conceded (${careerBowling.runsConceded}) does not equal sum of match runs conceded (${expectedConceded})`);
  }

  const expectedLegalBalls = bowlingRecords.reduce((acc, r) => acc + r.legalBalls, 0);
  if (careerBowling.legalBalls !== expectedLegalBalls) {
    errors.push(`Career legal balls (${careerBowling.legalBalls}) does not equal sum of match legal balls (${expectedLegalBalls})`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Generates verified tournament leaderboards with explicit tie-breaking and qualification rules
 */
export function generateTournamentLeaderboards(
  playersData: {
    player: PlayerProfile;
    teamName: string;
    battingRecords: BatterMatchRecord[];
    bowlingRecords: BowlerMatchRecord[];
  }[],
  rules: LeaderboardQualificationRules = DEFAULT_QUALIFICATION_RULES
): TournamentLeaderboards {
  const minAvgBalls = rules.minBattingAverageBalls ?? DEFAULT_QUALIFICATION_RULES.minBattingAverageBalls!;
  const minSrBalls = rules.minStrikeRateBalls ?? DEFAULT_QUALIFICATION_RULES.minStrikeRateBalls!;
  const minEcoBalls = rules.minBowlingEconomyBalls ?? DEFAULT_QUALIFICATION_RULES.minBowlingEconomyBalls!;

  // 1. Most Runs
  // Tiebreak: Runs DESC, Innings ASC, Strike Rate DESC, Name ASC
  const battingAggregates = playersData
    .map((p) => {
      const bat = aggregateBattingAnalytics(p.battingRecords);
      const fullName = `${p.player.firstName} ${p.player.lastName}`.trim();
      return {
        playerId: p.player.id,
        playerName: fullName,
        teamName: p.teamName,
        bat,
        records: p.battingRecords,
      };
    })
    .filter((p) => p.bat.innings > 0);

  const mostRunsSorted = [...battingAggregates].sort((a, b) => {
    if (b.bat.runs !== a.bat.runs) return b.bat.runs - a.bat.runs;
    if (a.bat.innings !== b.bat.innings) return a.bat.innings - b.bat.innings;
    if (b.bat.strikeRate !== a.bat.strikeRate) return b.bat.strikeRate - a.bat.strikeRate;
    return a.playerName.localeCompare(b.playerName);
  });

  const mostRuns: LeaderboardEntry[] = mostRunsSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: entry.bat.runs,
    secondaryValue: `${entry.bat.innings} inn, SR ${entry.bat.strikeRate.toFixed(1)}`,
    metricLabel: 'Runs',
    isQualified: true,
    qualificationNote: 'No qualification threshold required',
  }));

  // 2. Highest Individual Score
  // Tiebreak: Runs DESC, Not Out DESC, Balls Faced ASC, Name ASC
  const individualScores: {
    playerId: string;
    playerName: string;
    teamName: string;
    score: number;
    isNotOut: boolean;
    ballsFaced: number;
    strikeRate: number;
  }[] = [];

  for (const p of playersData) {
    const fullName = `${p.player.firstName} ${p.player.lastName}`.trim();
    for (const b of p.battingRecords) {
      if (b.ballsFaced > 0 || b.runs > 0) {
        individualScores.push({
          playerId: p.player.id,
          playerName: fullName,
          teamName: p.teamName,
          score: b.runs,
          isNotOut: !b.isOut,
          ballsFaced: b.ballsFaced,
          strikeRate: b.strikeRate,
        });
      }
    }
  }

  const highestScoresSorted = [...individualScores].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.isNotOut !== b.isNotOut) return a.isNotOut ? -1 : 1;
    if (a.ballsFaced !== b.ballsFaced) return a.ballsFaced - b.ballsFaced;
    return a.playerName.localeCompare(b.playerName);
  });

  const highestScores: LeaderboardEntry[] = highestScoresSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: `${entry.score}${entry.isNotOut ? '*' : ''}`,
    secondaryValue: `(${entry.ballsFaced} balls, SR ${entry.strikeRate.toFixed(1)})`,
    metricLabel: 'Score',
    isQualified: true,
    qualificationNote: 'Highest single innings verified score',
  }));

  // 3. Best Batting Average
  // Qualification: minBattingAverageBalls balls faced
  // Tiebreak: Qualified first, Average DESC, Runs DESC, SR DESC, Name ASC
  const bestAvgSorted = [...battingAggregates].sort((a, b) => {
    const aQual = a.bat.ballsFaced >= minAvgBalls && a.bat.average !== null;
    const bQual = b.bat.ballsFaced >= minAvgBalls && b.bat.average !== null;
    if (aQual !== bQual) return aQual ? -1 : 1;

    const aAvg = a.bat.average ?? 0;
    const bAvg = b.bat.average ?? 0;
    if (bAvg !== aAvg) return bAvg - aAvg;
    if (b.bat.runs !== a.bat.runs) return b.bat.runs - a.bat.runs;
    if (b.bat.strikeRate !== a.bat.strikeRate) return b.bat.strikeRate - a.bat.strikeRate;
    return a.playerName.localeCompare(b.playerName);
  });

  const bestBattingAverage: LeaderboardEntry[] = bestAvgSorted.slice(0, 10).map((entry, index) => {
    const isQual = entry.bat.ballsFaced >= minAvgBalls && entry.bat.average !== null;
    return {
      rank: index + 1,
      playerId: entry.playerId,
      playerName: entry.playerName,
      teamName: entry.teamName,
      primaryValue: entry.bat.average !== null ? entry.bat.average.toFixed(2) : 'N/A (Not Out)',
      secondaryValue: `${entry.bat.runs} runs, ${entry.bat.ballsFaced} balls`,
      metricLabel: 'Batting Avg',
      isQualified: isQual,
      qualificationNote: isQual
        ? `Qualified (min ${minAvgBalls} balls faced)`
        : `Unqualified (faced ${entry.bat.ballsFaced}/${minAvgBalls} balls)`,
    };
  });

  // 4. Best Strike Rate
  // Qualification: minStrikeRateBalls balls faced
  // Tiebreak: Qualified first, SR DESC, Runs DESC, Name ASC
  const bestSrSorted = [...battingAggregates].sort((a, b) => {
    const aQual = a.bat.ballsFaced >= minSrBalls;
    const bQual = b.bat.ballsFaced >= minSrBalls;
    if (aQual !== bQual) return aQual ? -1 : 1;

    if (b.bat.strikeRate !== a.bat.strikeRate) return b.bat.strikeRate - a.bat.strikeRate;
    if (b.bat.runs !== a.bat.runs) return b.bat.runs - a.bat.runs;
    return a.playerName.localeCompare(b.playerName);
  });

  const bestStrikeRate: LeaderboardEntry[] = bestSrSorted.slice(0, 10).map((entry, index) => {
    const isQual = entry.bat.ballsFaced >= minSrBalls;
    return {
      rank: index + 1,
      playerId: entry.playerId,
      playerName: entry.playerName,
      teamName: entry.teamName,
      primaryValue: entry.bat.strikeRate.toFixed(2),
      secondaryValue: `${entry.bat.runs} runs, ${entry.bat.ballsFaced} balls`,
      metricLabel: 'Strike Rate',
      isQualified: isQual,
      qualificationNote: isQual
        ? `Qualified (min ${minSrBalls} balls faced)`
        : `Unqualified (faced ${entry.bat.ballsFaced}/${minSrBalls} balls)`,
    };
  });

  // 5. Most Fours
  // Tiebreak: Fours DESC, Runs DESC, Name ASC
  const mostFoursSorted = [...battingAggregates]
    .filter((p) => p.bat.fours > 0)
    .sort((a, b) => {
      if (b.bat.fours !== a.bat.fours) return b.bat.fours - a.bat.fours;
      if (b.bat.runs !== a.bat.runs) return b.bat.runs - a.bat.runs;
      return a.playerName.localeCompare(b.playerName);
    });

  const mostFours: LeaderboardEntry[] = mostFoursSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: entry.bat.fours,
    secondaryValue: `${entry.bat.runs} runs total`,
    metricLabel: '4s',
    isQualified: true,
    qualificationNote: 'Verified boundary count',
  }));

  // 6. Most Sixes
  // Tiebreak: Sixes DESC, Runs DESC, Name ASC
  const mostSixesSorted = [...battingAggregates]
    .filter((p) => p.bat.sixes > 0)
    .sort((a, b) => {
      if (b.bat.sixes !== a.bat.sixes) return b.bat.sixes - a.bat.sixes;
      if (b.bat.runs !== a.bat.runs) return b.bat.runs - a.bat.runs;
      return a.playerName.localeCompare(b.playerName);
    });

  const mostSixes: LeaderboardEntry[] = mostSixesSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: entry.bat.sixes,
    secondaryValue: `${entry.bat.runs} runs total`,
    metricLabel: '6s',
    isQualified: true,
    qualificationNote: 'Verified maximum count',
  }));

  // Bowling Aggregates
  const bowlingAggregates = playersData
    .map((p) => {
      const bowl = aggregateBowlingAnalytics(p.bowlingRecords);
      const fullName = `${p.player.firstName} ${p.player.lastName}`.trim();
      return {
        playerId: p.player.id,
        playerName: fullName,
        teamName: p.teamName,
        bowl,
        records: p.bowlingRecords,
      };
    })
    .filter((p) => p.bowl.innings > 0);

  // 7. Most Wickets
  // Tiebreak: Wickets DESC, Economy ASC, Runs Conceded ASC, Name ASC
  const mostWicketsSorted = [...bowlingAggregates].sort((a, b) => {
    if (b.bowl.wickets !== a.bowl.wickets) return b.bowl.wickets - a.bowl.wickets;
    if (a.bowl.economy !== b.bowl.economy) return a.bowl.economy - b.bowl.economy;
    if (a.bowl.runsConceded !== b.bowl.runsConceded) return a.bowl.runsConceded - b.bowl.runsConceded;
    return a.playerName.localeCompare(b.playerName);
  });

  const mostWickets: LeaderboardEntry[] = mostWicketsSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: entry.bowl.wickets,
    secondaryValue: `${entry.bowl.overs} ov, Eco ${entry.bowl.economy.toFixed(2)}`,
    metricLabel: 'Wickets',
    isQualified: true,
    qualificationNote: 'Credited dismissals only',
  }));

  // 8. Best Bowling in an innings
  // Tiebreak: Wickets DESC, Runs Conceded ASC, Legal Balls ASC, Name ASC
  const individualSpells: {
    playerId: string;
    playerName: string;
    teamName: string;
    wickets: number;
    runsConceded: number;
    overs: string;
    legalBalls: number;
  }[] = [];

  for (const p of playersData) {
    const fullName = `${p.player.firstName} ${p.player.lastName}`.trim();
    for (const b of p.bowlingRecords) {
      if (b.legalBalls > 0 || b.runsConceded > 0 || b.wickets > 0) {
        individualSpells.push({
          playerId: p.player.id,
          playerName: fullName,
          teamName: p.teamName,
          wickets: b.wickets,
          runsConceded: b.runsConceded,
          overs: b.overs,
          legalBalls: b.legalBalls,
        });
      }
    }
  }

  const bestBowlingSorted = [...individualSpells].sort((a, b) => {
    if (b.wickets !== a.wickets) return b.wickets - a.wickets;
    if (a.runsConceded !== b.runsConceded) return a.runsConceded - b.runsConceded;
    if (a.legalBalls !== b.legalBalls) return a.legalBalls - b.legalBalls;
    return a.playerName.localeCompare(b.playerName);
  });

  const bestBowling: LeaderboardEntry[] = bestBowlingSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: `${entry.wickets}/${entry.runsConceded}`,
    secondaryValue: `(${entry.overs} overs)`,
    metricLabel: 'Figures',
    isQualified: true,
    qualificationNote: 'Best innings spell figures',
  }));

  // 9. Best Economy
  // Qualification: minBowlingEconomyBalls legal balls bowled
  // Tiebreak: Qualified first, Economy ASC, Legal Balls DESC, Wickets DESC, Name ASC
  const bestEcoSorted = [...bowlingAggregates].sort((a, b) => {
    const aQual = a.bowl.legalBalls >= minEcoBalls;
    const bQual = b.bowl.legalBalls >= minEcoBalls;
    if (aQual !== bQual) return aQual ? -1 : 1;

    if (a.bowl.economy !== b.bowl.economy) return a.bowl.economy - b.bowl.economy;
    if (b.bowl.legalBalls !== a.bowl.legalBalls) return b.bowl.legalBalls - a.bowl.legalBalls;
    if (b.bowl.wickets !== a.bowl.wickets) return b.bowl.wickets - a.bowl.wickets;
    return a.playerName.localeCompare(b.playerName);
  });

  const bestEconomy: LeaderboardEntry[] = bestEcoSorted.slice(0, 10).map((entry, index) => {
    const isQual = entry.bowl.legalBalls >= minEcoBalls;
    return {
      rank: index + 1,
      playerId: entry.playerId,
      playerName: entry.playerName,
      teamName: entry.teamName,
      primaryValue: entry.bowl.economy.toFixed(2),
      secondaryValue: `${entry.bowl.overs} ov, ${entry.bowl.runsConceded} runs`,
      metricLabel: 'Economy',
      isQualified: isQual,
      qualificationNote: isQual
        ? `Qualified (min ${minEcoBalls} legal balls bowled)`
        : `Unqualified (bowled ${entry.bowl.legalBalls}/${minEcoBalls} legal balls)`,
    };
  });

  // 10. Most Dot Balls
  // Tiebreak: Dots DESC, Economy ASC, Legal Balls DESC, Name ASC
  const mostDotsSorted = [...bowlingAggregates].sort((a, b) => {
    if (b.bowl.dots !== a.bowl.dots) return b.bowl.dots - a.bowl.dots;
    if (a.bowl.economy !== b.bowl.economy) return a.bowl.economy - b.bowl.economy;
    if (b.bowl.legalBalls !== a.bowl.legalBalls) return b.bowl.legalBalls - a.bowl.legalBalls;
    return a.playerName.localeCompare(b.playerName);
  });

  const mostDotBalls: LeaderboardEntry[] = mostDotsSorted.slice(0, 10).map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    playerName: entry.playerName,
    teamName: entry.teamName,
    primaryValue: entry.bowl.dots,
    secondaryValue: `${entry.bowl.overs} ov, ${entry.bowl.wickets} wkts`,
    metricLabel: 'Dot Balls',
    isQualified: true,
    qualificationNote: 'Verified zero-run legal deliveries',
  }));

  return {
    mostRuns,
    highestScores,
    bestBattingAverage,
    bestStrikeRate,
    mostFours,
    mostSixes,
    mostWickets,
    bestBowling,
    bestEconomy,
    mostDotBalls,
  };
}
