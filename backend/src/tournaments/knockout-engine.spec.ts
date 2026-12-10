import { describe, it, expect } from 'vitest';
import {
  extractQualifiedTeams,
  generateKnockoutSemiFinals,
  buildKnockoutStatus,
} from './knockout-engine.js';
import { TournamentStanding, CompletedMatchResult } from './tournament.types.js';

describe('Knockout Engine', () => {
  const mockStandings: TournamentStanding[] = [
    {
      tournamentId: 't1',
      teamId: 'team-4',
      teamName: 'Delta XI',
      played: 3,
      won: 1,
      lost: 2,
      tied: 0,
      noResult: 0,
      points: 2,
      runsFor: 300,
      runsAgainst: 350,
      legalBallsFaced: 360,
      legalBallsBowled: 360,
      effectiveLegalBallsFaced: 360,
      effectiveLegalBallsBowled: 360,
      netRunRate: -0.833,
    },
    {
      tournamentId: 't1',
      teamId: 'team-1',
      teamName: 'Alpha XI',
      played: 3,
      won: 3,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 6,
      runsFor: 450,
      runsAgainst: 300,
      legalBallsFaced: 360,
      legalBallsBowled: 360,
      effectiveLegalBallsFaced: 360,
      effectiveLegalBallsBowled: 360,
      netRunRate: 2.500,
    },
    {
      tournamentId: 't1',
      teamId: 'team-2',
      teamName: 'Beta XI',
      played: 3,
      won: 2,
      lost: 1,
      tied: 0,
      noResult: 0,
      points: 4,
      runsFor: 400,
      runsAgainst: 320,
      legalBallsFaced: 360,
      legalBallsBowled: 360,
      effectiveLegalBallsFaced: 360,
      effectiveLegalBallsBowled: 360,
      netRunRate: 1.333,
    },
    {
      tournamentId: 't1',
      teamId: 'team-3',
      teamName: 'Gamma XI',
      played: 3,
      won: 2,
      lost: 1,
      tied: 0,
      noResult: 0,
      points: 4,
      runsFor: 380,
      runsAgainst: 350,
      legalBallsFaced: 360,
      legalBallsBowled: 360,
      effectiveLegalBallsFaced: 360,
      effectiveLegalBallsBowled: 360,
      netRunRate: 0.500,
    },
  ];

  it('extracts Top 4 qualified seeds in correct ranking order', () => {
    const qualified = extractQualifiedTeams(mockStandings, 4);

    expect(qualified).toHaveLength(4);
    expect(qualified[0].teamId).toBe('team-1'); // Seed 1: 6 pts
    expect(qualified[1].teamId).toBe('team-2'); // Seed 2: 4 pts, +1.333 NRR
    expect(qualified[2].teamId).toBe('team-3'); // Seed 3: 4 pts, +0.500 NRR
    expect(qualified[3].teamId).toBe('team-4'); // Seed 4: 2 pts
  });

  it('generates Semi Final 1 (1 vs 4) and Semi Final 2 (2 vs 3)', () => {
    const qualified = extractQualifiedTeams(mockStandings, 4);
    const { semiFinal1, semiFinal2 } = generateKnockoutSemiFinals(qualified, 10);

    expect(semiFinal1.team1Id).toBe('team-1'); // Seed 1
    expect(semiFinal1.team2Id).toBe('team-4'); // Seed 4

    expect(semiFinal2.team1Id).toBe('team-2'); // Seed 2
    expect(semiFinal2.team2Id).toBe('team-3'); // Seed 3
  });

  it('builds knockout status, final match fixture and derives champion', () => {
    const sf1 = { matchNumber: 10, team1Id: 'team-1', team2Id: 'team-4', stage: 'SEMI_FINAL' as const, matchId: 'm-sf1' };
    const sf2 = { matchNumber: 11, team1Id: 'team-2', team2Id: 'team-3', stage: 'SEMI_FINAL' as const, matchId: 'm-sf2' };

    const completedKnockouts: CompletedMatchResult[] = [
      {
        matchId: 'm-sf1',
        tournamentId: 't1',
        stage: 'SEMI_FINAL',
        matchNumber: 10,
        team1Id: 'team-1',
        team2Id: 'team-4',
        status: 'COMPLETED',
        winnerId: 'team-1',
        oversPerInnings: 20,
      },
      {
        matchId: 'm-sf2',
        tournamentId: 't1',
        stage: 'SEMI_FINAL',
        matchNumber: 11,
        team1Id: 'team-2',
        team2Id: 'team-3',
        status: 'COMPLETED',
        winnerId: 'team-2',
        oversPerInnings: 20,
      },
      {
        matchId: 'm-final',
        tournamentId: 't1',
        stage: 'FINAL',
        matchNumber: 12,
        team1Id: 'team-1',
        team2Id: 'team-2',
        status: 'COMPLETED',
        winnerId: 'team-1',
        oversPerInnings: 20,
      },
    ];

    const bracket = buildKnockoutStatus(sf1, sf2, completedKnockouts);

    expect(bracket.semiFinal1.winnerId).toBe('team-1');
    expect(bracket.semiFinal2.winnerId).toBe('team-2');
    expect(bracket.final?.team1Id).toBe('team-1');
    expect(bracket.final?.team2Id).toBe('team-2');
    expect(bracket.championId).toBe('team-1');
  });
});
