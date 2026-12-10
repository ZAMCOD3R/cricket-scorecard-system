import { describe, it, expect } from 'vitest';
import { calculateTournamentStandings } from './standings-engine.js';
import { CompletedMatchResult } from './tournament.types.js';

describe('Standings Engine', () => {
  const teamIds = ['team-a', 'team-b', 'team-c', 'team-d'];
  const teamNames = {
    'team-a': 'Team A',
    'team-b': 'Team B',
    'team-c': 'Team C',
    'team-d': 'Team D',
  };

  it('calculates points and NRR correctly for Win, Loss, Tie, and No Result', () => {
    const completedMatches: CompletedMatchResult[] = [
      // Match 1: Team A vs Team B -> Team A wins
      {
        matchId: 'm1',
        tournamentId: 't1',
        stage: 'LEAGUE',
        matchNumber: 1,
        team1Id: 'team-a',
        team2Id: 'team-b',
        status: 'COMPLETED',
        winnerId: 'team-a',
        resultType: 'WIN_RUNS',
        oversPerInnings: 20,
        team1Innings: { teamId: 'team-a', runs: 160, legalBallsFaced: 120, wickets: 4, isAllOut: false },
        team2Innings: { teamId: 'team-b', runs: 140, legalBallsFaced: 120, wickets: 8, isAllOut: false },
      },
      // Match 2: Team C vs Team D -> Tied match
      {
        matchId: 'm2',
        tournamentId: 't1',
        stage: 'LEAGUE',
        matchNumber: 2,
        team1Id: 'team-c',
        team2Id: 'team-d',
        status: 'COMPLETED',
        winnerId: null,
        resultType: 'TIE',
        oversPerInnings: 20,
        team1Innings: { teamId: 'team-c', runs: 150, legalBallsFaced: 120, wickets: 6, isAllOut: false },
        team2Innings: { teamId: 'team-d', runs: 150, legalBallsFaced: 120, wickets: 9, isAllOut: false },
      },
      // Match 3: Team A vs Team C -> No Result
      {
        matchId: 'm3',
        tournamentId: 't1',
        stage: 'LEAGUE',
        matchNumber: 3,
        team1Id: 'team-a',
        team2Id: 'team-c',
        status: 'COMPLETED',
        winnerId: null,
        resultType: 'NO_RESULT',
        oversPerInnings: 20,
      },
    ];

    const standings = calculateTournamentStandings('t1', teamIds, completedMatches, undefined, teamNames);

    // Team A: 1 Win (2 pts) + 1 NR (1 pt) = 3 pts. Rank 1
    const standingA = standings.find((s) => s.teamId === 'team-a')!;
    expect(standingA.played).toBe(2);
    expect(standingA.won).toBe(1);
    expect(standingA.noResult).toBe(1);
    expect(standingA.points).toBe(3);
    expect(standingA.netRunRate).toBe(1.000); // (160/20) - (140/20) = 8.0 - 7.0 = 1.0

    // Team B: 1 Loss (0 pts). Played 1, Lost 1.
    const standingB = standings.find((s) => s.teamId === 'team-b')!;
    expect(standingB.played).toBe(1);
    expect(standingB.lost).toBe(1);
    expect(standingB.points).toBe(0);
    expect(standingB.netRunRate).toBe(-1.000);

    // Team C: 1 Tie (1 pt) + 1 NR (1 pt) = 2 pts
    const standingC = standings.find((s) => s.teamId === 'team-c')!;
    expect(standingC.played).toBe(2);
    expect(standingC.tied).toBe(1);
    expect(standingC.noResult).toBe(1);
    expect(standingC.points).toBe(2);

    // Team D: 1 Tie (1 pt) = 1 pt
    const standingD = standings.find((s) => s.teamId === 'team-d')!;
    expect(standingD.played).toBe(1);
    expect(standingD.tied).toBe(1);
    expect(standingD.points).toBe(1);

    // Ranks: A (1), C (2), D (3), B (4)
    expect(standings.map((s) => s.teamId)).toEqual(['team-a', 'team-c', 'team-d', 'team-b']);
  });

  it('is completely idempotent (re-calculating standings yields identical output)', () => {
    const completedMatches: CompletedMatchResult[] = [
      {
        matchId: 'm1',
        tournamentId: 't1',
        stage: 'LEAGUE',
        matchNumber: 1,
        team1Id: 'team-a',
        team2Id: 'team-b',
        status: 'COMPLETED',
        winnerId: 'team-a',
        resultType: 'WIN_RUNS',
        oversPerInnings: 20,
        team1Innings: { teamId: 'team-a', runs: 160, legalBallsFaced: 120, wickets: 4, isAllOut: false },
        team2Innings: { teamId: 'team-b', runs: 140, legalBallsFaced: 120, wickets: 8, isAllOut: false },
      },
    ];

    const run1 = calculateTournamentStandings('t1', teamIds, completedMatches, undefined, teamNames);
    const run2 = calculateTournamentStandings('t1', teamIds, completedMatches, undefined, teamNames);

    expect(run1).toEqual(run2);
  });

  it('safely handles match result correction and rebuilds accurate standings', () => {
    // Initial result: Team A beat Team B
    const initialMatches: CompletedMatchResult[] = [
      {
        matchId: 'm1',
        tournamentId: 't1',
        stage: 'LEAGUE',
        matchNumber: 1,
        team1Id: 'team-a',
        team2Id: 'team-b',
        status: 'COMPLETED',
        winnerId: 'team-a',
        resultType: 'WIN_RUNS',
        oversPerInnings: 20,
        team1Innings: { teamId: 'team-a', runs: 160, legalBallsFaced: 120, wickets: 4, isAllOut: false },
        team2Innings: { teamId: 'team-b', runs: 140, legalBallsFaced: 120, wickets: 8, isAllOut: false },
      },
    ];

    const standingsInitial = calculateTournamentStandings('t1', teamIds, initialMatches, undefined, teamNames);
    expect(standingsInitial[0].teamId).toBe('team-a');
    expect(standingsInitial[0].points).toBe(2);

    // Correction: Result was updated so Team B actually won
    const correctedMatches: CompletedMatchResult[] = [
      {
        matchId: 'm1',
        tournamentId: 't1',
        stage: 'LEAGUE',
        matchNumber: 1,
        team1Id: 'team-a',
        team2Id: 'team-b',
        status: 'COMPLETED',
        winnerId: 'team-b',
        resultType: 'WIN_WICKETS',
        oversPerInnings: 20,
        team1Innings: { teamId: 'team-a', runs: 140, legalBallsFaced: 120, wickets: 9, isAllOut: false },
        team2Innings: { teamId: 'team-b', runs: 144, legalBallsFaced: 110, wickets: 4, isAllOut: false },
      },
    ];

    const standingsRebuilt = calculateTournamentStandings('t1', teamIds, correctedMatches, undefined, teamNames);
    
    // Team B is now 1st with 2 points, Team A is 4th with 0 points
    const teamB = standingsRebuilt.find((s) => s.teamId === 'team-b')!;
    const teamA = standingsRebuilt.find((s) => s.teamId === 'team-a')!;

    expect(teamB.points).toBe(2);
    expect(teamB.won).toBe(1);
    expect(teamA.points).toBe(0);
    expect(teamA.lost).toBe(1);
  });
});
