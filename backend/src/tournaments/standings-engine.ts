import {
  TournamentStanding,
  CompletedMatchResult,
  TournamentPointsConfig,
} from './tournament.types.js';
import {
  calculateEffectiveBallsFaced,
  calculateNRR,
} from './nrr-engine.js';

export const DEFAULT_POINTS_CONFIG: TournamentPointsConfig = {
  winPoints: 2,
  lossPoints: 0,
  tiePoints: 1,
  noResultPoints: 1,
};

/**
 * Calculates current standings deterministically for all teams in a tournament.
 * Consumes completed league matches only.
 * Is completely idempotent — running this on the same set of matches always produces identical standings.
 */
export function calculateTournamentStandings(
  tournamentId: string,
  teamIds: string[],
  completedMatches: CompletedMatchResult[],
  pointsConfig: TournamentPointsConfig = DEFAULT_POINTS_CONFIG,
  teamNames: Record<string, string> = {}
): TournamentStanding[] {
  // Initialize standings map for every team in tournament
  const standingsMap = new Map<string, TournamentStanding>();

  for (const teamId of teamIds) {
    standingsMap.set(teamId, {
      tournamentId,
      teamId,
      teamName: teamNames[teamId] || `Team ${teamId.slice(0, 8)}`,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,
      runsFor: 0,
      runsAgainst: 0,
      legalBallsFaced: 0,
      legalBallsBowled: 0,
      effectiveLegalBallsFaced: 0,
      effectiveLegalBallsBowled: 0,
      netRunRate: 0.0,
    });
  }

  // Process only completed LEAGUE stage matches
  const leagueMatches = completedMatches.filter(
    (m) => m.tournamentId === tournamentId && m.stage === 'LEAGUE' && m.status === 'COMPLETED'
  );

  for (const match of leagueMatches) {
    const { team1Id, team2Id, winnerId, resultType, team1Innings, team2Innings, oversPerInnings } = match;

    const team1Standing = standingsMap.get(team1Id);
    const team2Standing = standingsMap.get(team2Id);

    if (!team1Standing || !team2Standing) continue;

    team1Standing.played += 1;
    team2Standing.played += 1;

    if (resultType === 'NO_RESULT' || match.status === 'ABANDONED') {
      team1Standing.noResult += 1;
      team2Standing.noResult += 1;
      team1Standing.points += pointsConfig.noResultPoints;
      team2Standing.points += pointsConfig.noResultPoints;
      continue;
    }

    if (resultType === 'TIE') {
      team1Standing.tied += 1;
      team2Standing.tied += 1;
      team1Standing.points += pointsConfig.tiePoints;
      team2Standing.points += pointsConfig.tiePoints;
    } else if (winnerId === team1Id) {
      team1Standing.won += 1;
      team2Standing.lost += 1;
      team1Standing.points += pointsConfig.winPoints;
      team2Standing.points += pointsConfig.lossPoints;
    } else if (winnerId === team2Id) {
      team2Standing.won += 1;
      team1Standing.lost += 1;
      team2Standing.points += pointsConfig.winPoints;
      team1Standing.points += pointsConfig.lossPoints;
    }

    // Accumulate NRR totals if innings details are present
    if (team1Innings && team2Innings) {
      const t1EffectiveFaced = calculateEffectiveBallsFaced(
        team1Innings.legalBallsFaced,
        team1Innings.wickets,
        team1Innings.isAllOut,
        oversPerInnings
      );

      const t2EffectiveFaced = calculateEffectiveBallsFaced(
        team2Innings.legalBallsFaced,
        team2Innings.wickets,
        team2Innings.isAllOut,
        oversPerInnings
      );

      // Team 1 runs & balls
      team1Standing.runsFor += team1Innings.runs;
      team1Standing.legalBallsFaced += team1Innings.legalBallsFaced;
      team1Standing.effectiveLegalBallsFaced += t1EffectiveFaced;

      team1Standing.runsAgainst += team2Innings.runs;
      team1Standing.legalBallsBowled += team2Innings.legalBallsFaced;
      team1Standing.effectiveLegalBallsBowled += t2EffectiveFaced;

      // Team 2 runs & balls
      team2Standing.runsFor += team2Innings.runs;
      team2Standing.legalBallsFaced += team2Innings.legalBallsFaced;
      team2Standing.effectiveLegalBallsFaced += t2EffectiveFaced;

      team2Standing.runsAgainst += team1Innings.runs;
      team2Standing.legalBallsBowled += team1Innings.legalBallsFaced;
      team2Standing.effectiveLegalBallsBowled += t1EffectiveFaced;
    }
  }

  // Calculate NRR for each team
  const standings = Array.from(standingsMap.values()).map((standing) => {
    const nrr = calculateNRR(
      standing.runsFor,
      standing.effectiveLegalBallsFaced,
      standing.runsAgainst,
      standing.effectiveLegalBallsBowled
    );

    return {
      ...standing,
      netRunRate: nrr,
    };
  });

  // Sort deterministically: Points desc -> NRR desc -> Won desc -> Team Name asc
  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.netRunRate !== a.netRunRate) return b.netRunRate - a.netRunRate;
    if (b.won !== a.won) return b.won - a.won;
    return (a.teamName || a.teamId).localeCompare(b.teamName || b.teamId);
  });

  // Assign 1-based ranks
  return standings.map((item, index) => ({
    ...item,
    rank: index + 1,
  }));
}
