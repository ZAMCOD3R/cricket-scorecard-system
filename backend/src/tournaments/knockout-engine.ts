import {
  TournamentStanding,
  QualificationSeed,
  GeneratedFixture,
  KnockoutBracket,
  CompletedMatchResult,
} from './tournament.types.js';

/**
 * Extracts qualified teams from sorted tournament standings.
 */
export function extractQualifiedTeams(
  standings: TournamentStanding[],
  qualificationCount: number = 4
): QualificationSeed[] {
  const sorted = [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.netRunRate !== a.netRunRate) return b.netRunRate - a.netRunRate;
    if (b.won !== a.won) return b.won - a.won;
    return (a.teamName || a.teamId).localeCompare(b.teamName || b.teamId);
  });

  return sorted.slice(0, qualificationCount).map((standing, index) => ({
    seed: index + 1,
    teamId: standing.teamId,
    teamName: standing.teamName,
    points: standing.points,
    netRunRate: standing.netRunRate,
  }));
}

/**
 * Generates initial knockout semi-final fixtures for Top 4 qualified seeds.
 * Seed 1 vs Seed 4 (Semi Final 1)
 * Seed 2 vs Seed 3 (Semi Final 2)
 */
export function generateKnockoutSemiFinals(
  seeds: QualificationSeed[],
  startMatchNumber: number = 100,
  venue?: string
): { semiFinal1: GeneratedFixture; semiFinal2: GeneratedFixture } {
  if (seeds.length < 4) {
    throw new Error('At least 4 qualified seeds are required for knockout semi-finals');
  }

  const s1 = seeds.find((s) => s.seed === 1) || seeds[0];
  const s2 = seeds.find((s) => s.seed === 2) || seeds[1];
  const s3 = seeds.find((s) => s.seed === 3) || seeds[2];
  const s4 = seeds.find((s) => s.seed === 4) || seeds[3];

  const semiFinal1: GeneratedFixture = {
    matchNumber: startMatchNumber,
    team1Id: s1.teamId,
    team2Id: s4.teamId,
    stage: 'SEMI_FINAL',
    venue,
  };

  const semiFinal2: GeneratedFixture = {
    matchNumber: startMatchNumber + 1,
    team1Id: s2.teamId,
    team2Id: s3.teamId,
    stage: 'SEMI_FINAL',
    venue,
  };

  return { semiFinal1, semiFinal2 };
}

/**
 * Checks knockout progress from completed semi-finals and final match.
 */
export function buildKnockoutStatus(
  semiFinal1Fixture: GeneratedFixture & { matchId?: string },
  semiFinal2Fixture: GeneratedFixture & { matchId?: string },
  completedKnockoutMatches: CompletedMatchResult[]
): KnockoutBracket {
  const match1Result = completedKnockoutMatches.find(
    (m) => m.matchId === semiFinal1Fixture.matchId || m.matchNumber === semiFinal1Fixture.matchNumber
  );

  const match2Result = completedKnockoutMatches.find(
    (m) => m.matchId === semiFinal2Fixture.matchId || m.matchNumber === semiFinal2Fixture.matchNumber
  );

  const sf1WinnerId = match1Result?.winnerId || null;
  const sf2WinnerId = match2Result?.winnerId || null;

  let finalFixture: (GeneratedFixture & { matchId?: string; winnerId?: string }) | null = null;
  let championId: string | null = null;

  if (sf1WinnerId && sf2WinnerId) {
    const finalNumber = Math.max(semiFinal1Fixture.matchNumber, semiFinal2Fixture.matchNumber) + 1;
    
    const finalMatchResult = completedKnockoutMatches.find(
      (m) => m.stage === 'FINAL' || m.matchNumber === finalNumber
    );

    finalFixture = {
      matchNumber: finalNumber,
      team1Id: sf1WinnerId,
      team2Id: sf2WinnerId,
      stage: 'FINAL',
      matchId: finalMatchResult?.matchId,
      winnerId: finalMatchResult?.winnerId || undefined,
    };

    if (finalMatchResult?.winnerId) {
      championId = finalMatchResult.winnerId;
    }
  }

  return {
    semiFinal1: {
      ...semiFinal1Fixture,
      winnerId: sf1WinnerId || undefined,
    },
    semiFinal2: {
      ...semiFinal2Fixture,
      winnerId: sf2WinnerId || undefined,
    },
    final: finalFixture,
    championId,
  };
}
