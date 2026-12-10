import { describe, it, expect } from 'vitest';
import {
  aggregateBattingAnalytics,
  aggregateBowlingAnalytics,
  filterPlayerMatchHistory,
  verifyAnalyticsInvariants,
  generateTournamentLeaderboards,
  BatterMatchRecord,
  BowlerMatchRecord,
  PlayerProfile,
  PlayerMatchPerformance,
} from './analytics-engine.js';

describe('Analytics Engine (Pure Aggregation)', () => {
  describe('Career Batting Analytics', () => {
    it('should aggregate batting stats across multiple matches correctly', () => {
      const records: BatterMatchRecord[] = [
        {
          playerId: 'p1',
          matchId: 'm1',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't2',
          runs: 54,
          ballsFaced: 36,
          fours: 5,
          sixes: 2,
          dots: 14,
          ones: 12,
          twos: 3,
          threes: 0,
          isOut: true,
          dismissalType: 'CAUGHT',
          strikeRate: 150.0,
        },
        {
          playerId: 'p1',
          matchId: 'm2',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't3',
          runs: 48,
          ballsFaced: 30,
          fours: 4,
          sixes: 1,
          dots: 10,
          ones: 12,
          twos: 3,
          threes: 0,
          isOut: false,
          dismissalType: null,
          strikeRate: 160.0,
        },
        {
          playerId: 'p1',
          matchId: 'm3',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't4',
          runs: 102,
          ballsFaced: 60,
          fours: 10,
          sixes: 4,
          dots: 18,
          ones: 22,
          twos: 6,
          threes: 0,
          isOut: true,
          dismissalType: 'BOWLED',
          strikeRate: 170.0,
        },
      ];

      const result = aggregateBattingAnalytics(records);

      expect(result.matches).toBe(3);
      expect(result.innings).toBe(3);
      expect(result.runs).toBe(204);
      expect(result.ballsFaced).toBe(126);
      expect(result.notOuts).toBe(1); // 1 not out
      expect(result.fours).toBe(19);
      expect(result.sixes).toBe(7);
      expect(result.dots).toBe(42);
      expect(result.fifties).toBe(1); // 54
      expect(result.hundreds).toBe(1); // 102
      expect(result.highestScore).toBe(102);
      expect(result.isHighestScoreNotOut).toBe(false);

      // Average = 204 runs / 2 dismissals = 102.0
      expect(result.average).toBe(102.0);

      // Strike rate = (204 / 126) * 100 = 161.90
      expect(result.strikeRate).toBe(161.9);
    });

    it('should safely handle division by zero when dismissals is 0 (all not out)', () => {
      const records: BatterMatchRecord[] = [
        {
          playerId: 'p1',
          matchId: 'm1',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't2',
          runs: 35,
          ballsFaced: 20,
          fours: 4,
          sixes: 1,
          dots: 5,
          ones: 8,
          twos: 2,
          threes: 0,
          isOut: false,
          strikeRate: 175.0,
        },
      ];

      const result = aggregateBattingAnalytics(records);
      expect(result.runs).toBe(35);
      expect(result.notOuts).toBe(1);
      expect(result.average).toBeNull(); // Division by 0 handled safely
      expect(result.highestScore).toBe(35);
      expect(result.isHighestScoreNotOut).toBe(true);
    });

    it('should safely handle zero balls faced and zero innings', () => {
      const result = aggregateBattingAnalytics([]);
      expect(result.matches).toBe(0);
      expect(result.innings).toBe(0);
      expect(result.runs).toBe(0);
      expect(result.ballsFaced).toBe(0);
      expect(result.average).toBeNull();
      expect(result.strikeRate).toBe(0.0);
    });
  });

  describe('Career Bowling Analytics', () => {
    it('should aggregate bowling stats across multiple spells correctly', () => {
      const records: BowlerMatchRecord[] = [
        {
          playerId: 'b1',
          matchId: 'm1',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't2',
          overs: '4.0',
          legalBalls: 24,
          runsConceded: 20,
          wickets: 3,
          maidens: 1,
          dots: 14,
          wides: 1,
          noBalls: 0,
          economy: 5.0,
          bowlingAverage: 6.67,
          bowlingStrikeRate: 8.0,
        },
        {
          playerId: 'b1',
          matchId: 'm2',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't3',
          overs: '3.4',
          legalBalls: 22,
          runsConceded: 26,
          wickets: 1,
          maidens: 0,
          dots: 10,
          wides: 2,
          noBalls: 1,
          economy: 7.09,
          bowlingAverage: 26.0,
          bowlingStrikeRate: 22.0,
        },
      ];

      const result = aggregateBowlingAnalytics(records);

      expect(result.matches).toBe(2);
      expect(result.innings).toBe(2);
      expect(result.legalBalls).toBe(46);
      expect(result.overs).toBe('7.4'); // 46 legal balls = 7.4 overs
      expect(result.runsConceded).toBe(46);
      expect(result.wickets).toBe(4);
      expect(result.maidens).toBe(1);
      expect(result.dots).toBe(24);
      expect(result.wides).toBe(3);
      expect(result.noBalls).toBe(1);
      expect(result.bestBowling).toBe('3/20');

      // Bowling average = 46 runs / 4 wickets = 11.5
      expect(result.bowlingAverage).toBe(11.5);
      // Strike rate = 46 balls / 4 wickets = 11.5
      expect(result.bowlingStrikeRate).toBe(11.5);
      // Economy = 46 / (46/6) = 6.0
      expect(result.economy).toBe(6.0);
    });

    it('should safely handle zero wickets and zero legal balls', () => {
      const records: BowlerMatchRecord[] = [
        {
          playerId: 'b1',
          matchId: 'm1',
          tournamentId: 'tourn-1',
          teamId: 't1',
          opponentId: 't2',
          overs: '2.0',
          legalBalls: 12,
          runsConceded: 18,
          wickets: 0,
          maidens: 0,
          dots: 4,
          wides: 0,
          noBalls: 0,
          economy: 9.0,
          bowlingAverage: null,
          bowlingStrikeRate: null,
        },
      ];

      const result = aggregateBowlingAnalytics(records);
      expect(result.wickets).toBe(0);
      expect(result.bowlingAverage).toBeNull();
      expect(result.bowlingStrikeRate).toBeNull();
      expect(result.economy).toBe(9.0);
      expect(result.bestBowling).toBe('0/18');
    });
  });

  describe('Filtering Player Match History', () => {
    const performances: PlayerMatchPerformance[] = [
      {
        matchId: 'm1',
        matchNumber: 1,
        tournamentId: 't-1',
        tournamentName: 'Championship A',
        date: '2026-03-01',
        teamId: 'team-alpha',
        teamName: 'Alpha Strikers',
        opponentId: 'team-beta',
        opponentName: 'Beta Warriors',
        venue: 'Arena 1',
        result: 'Won by 15 runs',
        batting: {
          didBat: true,
          runs: 45,
          balls: 30,
          fours: 4,
          sixes: 1,
          strikeRate: 150.0,
          isOut: true,
        },
        bowling: null,
      },
      {
        matchId: 'm2',
        matchNumber: 2,
        tournamentId: 't-2',
        tournamentName: 'Championship B',
        date: '2026-03-10',
        teamId: 'team-alpha',
        teamName: 'Alpha Strikers',
        opponentId: 'team-gamma',
        opponentName: 'Gamma Lions',
        venue: 'Arena 2',
        result: 'Won by 4 wickets',
        batting: null,
        bowling: {
          didBowl: true,
          overs: '4.0',
          legalBalls: 24,
          runs: 22,
          wickets: 2,
          economy: 5.5,
          maidens: 0,
          dots: 12,
          wides: 0,
          noBalls: 0,
        },
      },
    ];

    it('should filter by tournament ID', () => {
      const filtered = filterPlayerMatchHistory(performances, { tournamentId: 't-1' });
      expect(filtered.length).toBe(1);
      expect(filtered[0].matchId).toBe('m1');
    });

    it('should filter by opponent ID', () => {
      const filtered = filterPlayerMatchHistory(performances, { opponentId: 'team-gamma' });
      expect(filtered.length).toBe(1);
      expect(filtered[0].matchId).toBe('m2');
    });

    it('should filter by date range', () => {
      const filtered = filterPlayerMatchHistory(performances, {
        dateFrom: '2026-03-05',
        dateTo: '2026-03-15',
      });
      expect(filtered.length).toBe(1);
      expect(filtered[0].matchId).toBe('m2');
    });
  });

  describe('Invariant Verification', () => {
    it('should validate exact sum invariants between career aggregates and match records', () => {
      const battingRecords: BatterMatchRecord[] = [
        {
          playerId: 'p1',
          matchId: 'm1',
          tournamentId: 't-1',
          teamId: 'tm-1',
          opponentId: 'tm-2',
          runs: 50,
          ballsFaced: 30,
          fours: 4,
          sixes: 2,
          dots: 10,
          ones: 10,
          twos: 4,
          threes: 0,
          isOut: true,
          strikeRate: 166.67,
        },
      ];
      const bowlingRecords: BowlerMatchRecord[] = [
        {
          playerId: 'b1',
          matchId: 'm1',
          tournamentId: 't-1',
          teamId: 'tm-1',
          opponentId: 'tm-2',
          overs: '3.0',
          legalBalls: 18,
          runsConceded: 24,
          wickets: 2,
          maidens: 0,
          dots: 8,
          wides: 1,
          noBalls: 0,
          economy: 8.0,
          bowlingAverage: 12.0,
          bowlingStrikeRate: 9.0,
        },
      ];

      const careerBat = aggregateBattingAnalytics(battingRecords);
      const careerBowl = aggregateBowlingAnalytics(bowlingRecords);

      const verification = verifyAnalyticsInvariants(careerBat, careerBowl, battingRecords, bowlingRecords);
      expect(verification.valid).toBe(true);
      expect(verification.errors.length).toBe(0);
    });

    it('should catch discrepancies if career runs do not match sum of match runs', () => {
      const battingRecords: BatterMatchRecord[] = [
        {
          playerId: 'p1',
          matchId: 'm1',
          tournamentId: 't-1',
          teamId: 'tm-1',
          opponentId: 'tm-2',
          runs: 50,
          ballsFaced: 30,
          fours: 4,
          sixes: 2,
          dots: 10,
          ones: 10,
          twos: 4,
          threes: 0,
          isOut: true,
          strikeRate: 166.67,
        },
      ];
      const careerBat = aggregateBattingAnalytics(battingRecords);
      // Mutate career runs artificially to test invariant detection
      careerBat.runs = 999;

      const verification = verifyAnalyticsInvariants(careerBat, aggregateBowlingAnalytics([]), battingRecords, []);
      expect(verification.valid).toBe(false);
      expect(verification.errors[0]).toContain('Career runs (999) does not equal sum of match runs (50)');
    });
  });

  describe('Leaderboards & Tie-breaking', () => {
    it('should order Most Runs with deterministic tie-breaking (runs DESC, innings ASC, SR DESC, name ASC)', () => {
      const p1: PlayerProfile = {
        id: 'p1',
        firstName: 'Alice',
        lastName: 'Smith',
        role: 'BATSMAN',
        status: 'ACTIVE',
      };
      const p2: PlayerProfile = {
        id: 'p2',
        firstName: 'Bob',
        lastName: 'Jones',
        role: 'BATSMAN',
        status: 'ACTIVE',
      };
      const p3: PlayerProfile = {
        id: 'p3',
        firstName: 'Charlie',
        lastName: 'Brown',
        role: 'BATSMAN',
        status: 'ACTIVE',
      };

      const playersData = [
        {
          player: p1,
          teamName: 'Team A',
          battingRecords: [
            {
              playerId: 'p1',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't1',
              opponentId: 't2',
              runs: 100,
              ballsFaced: 80,
              fours: 8,
              sixes: 2,
              dots: 30,
              ones: 30,
              twos: 10,
              threes: 0,
              isOut: true,
              strikeRate: 125.0,
            },
          ],
          bowlingRecords: [],
        },
        {
          player: p2,
          teamName: 'Team B',
          battingRecords: [
            {
              playerId: 'p2',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't2',
              opponentId: 't1',
              runs: 100,
              ballsFaced: 70,
              fours: 10,
              sixes: 3,
              dots: 25,
              ones: 25,
              twos: 7,
              threes: 0,
              isOut: true,
              strikeRate: 142.86,
            },
          ],
          bowlingRecords: [],
        },
        {
          player: p3,
          teamName: 'Team C',
          battingRecords: [
            {
              playerId: 'p3',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't3',
              opponentId: 't1',
              runs: 80,
              ballsFaced: 50,
              fours: 8,
              sixes: 2,
              dots: 15,
              ones: 20,
              twos: 5,
              threes: 0,
              isOut: true,
              strikeRate: 160.0,
            },
          ],
          bowlingRecords: [],
        },
      ];

      const leaderboards = generateTournamentLeaderboards(playersData);
      expect(leaderboards.mostRuns.length).toBe(3);

      // p1 and p2 both have 100 runs in 1 innings, but p2 has higher strike rate (142.86 vs 125.0)
      expect(leaderboards.mostRuns[0].playerId).toBe('p2');
      expect(leaderboards.mostRuns[0].rank).toBe(1);
      expect(leaderboards.mostRuns[1].playerId).toBe('p1');
      expect(leaderboards.mostRuns[1].rank).toBe(2);
      expect(leaderboards.mostRuns[2].playerId).toBe('p3');
      expect(leaderboards.mostRuns[2].rank).toBe(3);
    });

    it('should respect qualification thresholds for Best Batting Average and Best Strike Rate', () => {
      const p1: PlayerProfile = {
        id: 'p1',
        firstName: 'Slogger',
        lastName: 'Sam',
        role: 'BATSMAN',
        status: 'ACTIVE',
      };
      const p2: PlayerProfile = {
        id: 'p2',
        firstName: 'Anchor',
        lastName: 'Aaron',
        role: 'BATSMAN',
        status: 'ACTIVE',
      };

      const playersData = [
        {
          player: p1,
          teamName: 'Team A',
          battingRecords: [
            {
              playerId: 'p1',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't1',
              opponentId: 't2',
              runs: 12,
              ballsFaced: 4, // Only 4 balls faced (under 20 ball threshold)
              fours: 0,
              sixes: 2,
              dots: 0,
              ones: 0,
              twos: 0,
              threes: 0,
              isOut: true,
              strikeRate: 300.0,
            },
          ],
          bowlingRecords: [],
        },
        {
          player: p2,
          teamName: 'Team B',
          battingRecords: [
            {
              playerId: 'p2',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't2',
              opponentId: 't1',
              runs: 50,
              ballsFaced: 30, // 30 balls faced (meets 20 ball threshold)
              fours: 4,
              sixes: 2,
              dots: 10,
              ones: 12,
              twos: 2,
              threes: 0,
              isOut: true,
              strikeRate: 166.67,
            },
          ],
          bowlingRecords: [],
        },
      ];

      const leaderboards = generateTournamentLeaderboards(playersData, {
        minStrikeRateBalls: 20,
      });

      // Best Strike Rate: Qualified player (p2) ranks ahead of unqualified (p1) even though p1 has 300 SR
      expect(leaderboards.bestStrikeRate[0].playerId).toBe('p2');
      expect(leaderboards.bestStrikeRate[0].isQualified).toBe(true);
      expect(leaderboards.bestStrikeRate[1].playerId).toBe('p1');
      expect(leaderboards.bestStrikeRate[1].isQualified).toBe(false);
      expect(leaderboards.bestStrikeRate[1].qualificationNote).toContain('Unqualified');
    });

    it('should generate all 10 tournament leaderboards with non-empty results', () => {
      const p1: PlayerProfile = {
        id: 'p1',
        firstName: 'Star',
        lastName: 'Player',
        role: 'ALL_ROUNDER',
        status: 'ACTIVE',
      };

      const playersData = [
        {
          player: p1,
          teamName: 'Dominators',
          battingRecords: [
            {
              playerId: 'p1',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't1',
              opponentId: 't2',
              runs: 75,
              ballsFaced: 45,
              fours: 6,
              sixes: 3,
              dots: 15,
              ones: 15,
              twos: 6,
              threes: 0,
              isOut: false,
              strikeRate: 166.67,
            },
          ],
          bowlingRecords: [
            {
              playerId: 'p1',
              matchId: 'm1',
              tournamentId: 't1',
              teamId: 't1',
              opponentId: 't2',
              overs: '4.0',
              legalBalls: 24,
              runsConceded: 18,
              wickets: 3,
              maidens: 1,
              dots: 16,
              wides: 1,
              noBalls: 0,
              economy: 4.5,
              bowlingAverage: 6.0,
              bowlingStrikeRate: 8.0,
            },
          ],
        },
      ];

      const lb = generateTournamentLeaderboards(playersData);
      expect(lb.mostRuns.length).toBe(1);
      expect(lb.highestScores.length).toBe(1);
      expect(lb.highestScores[0].primaryValue).toBe('75*');
      expect(lb.bestBattingAverage.length).toBe(1);
      expect(lb.bestStrikeRate.length).toBe(1);
      expect(lb.mostFours.length).toBe(1);
      expect(lb.mostSixes.length).toBe(1);
      expect(lb.mostWickets.length).toBe(1);
      expect(lb.bestBowling.length).toBe(1);
      expect(lb.bestBowling[0].primaryValue).toBe('3/18');
      expect(lb.bestEconomy.length).toBe(1);
      expect(lb.mostDotBalls.length).toBe(1);
    });
  });
});
