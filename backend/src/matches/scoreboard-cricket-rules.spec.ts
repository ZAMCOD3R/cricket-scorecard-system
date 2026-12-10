import { describe, it, expect, beforeEach } from 'vitest';
import { MatchesService } from './matches.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { AnalyticsService } from '../players/analytics.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { BallEventInput } from '../scoring/cricket-scoring-engine.types.js';
import { TeamsService } from '../teams/teams.service.js';

describe('Public Scoreboard Cricket Display Rules & Notation (Phase 1E)', () => {
  let matchesService: MatchesService;
  let inningsService: InningsService;
  let tournamentsService: TournamentsService;

  beforeEach(() => {
    const configProvider = {
      getConfig: () => ({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'anon',
        supabaseServiceRoleKey: 'service',
      }),
    } as unknown as ConfigServiceProvider;

    const supabaseService = new SupabaseService(configProvider);
    const tournaments = new TournamentsService(supabaseService);
    const teams = new TeamsService(supabaseService);
    const innings = new InningsService(supabaseService);
    const analytics = new AnalyticsService(innings, tournaments, supabaseService);
    const players = new PlayersService(supabaseService, analytics);
    matchesService = new MatchesService(supabaseService, tournaments, innings, players, teams);
    inningsService = innings;
    tournamentsService = tournaments;
  });

  describe('Delivery notation formatting', () => {
    it('should format dot, singles, and boundaries correctly', () => {
      const dot: BallEventInput = {
        inningsId: 'i1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 1,
      };
      expect(matchesService.formatCricketBall(dot)).toBe('0');

      const single: BallEventInput = { ...dot, runsBatter: 1 };
      expect(matchesService.formatCricketBall(single)).toBe('1');

      const four: BallEventInput = { ...dot, runsBatter: 4 };
      expect(matchesService.formatCricketBall(four)).toBe('4');

      const six: BallEventInput = { ...dot, runsBatter: 6 };
      expect(matchesService.formatCricketBall(six)).toBe('6');
    });

    it('should format wickets and run-out with runs correctly', () => {
      const cleanWicket: BallEventInput = {
        inningsId: 'i1',
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        sequenceNumber: 2,
      };
      expect(matchesService.formatCricketBall(cleanWicket)).toBe('W');

      const runOutWithRun: BallEventInput = {
        ...cleanWicket,
        runsBatter: 1,
      };
      expect(matchesService.formatCricketBall(runOutWithRun)).toBe('W+1');
    });

    it('should format extras (Wide, No-Ball, Bye, Leg-Bye) correctly', () => {
      const wide: BallEventInput = {
        inningsId: 'i1',
        overNumber: 0,
        ballNumber: 3,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        runsBatter: 0,
        runsExtra: 1,
        deliveryType: 'WIDE',
        extraType: 'WIDE',
        isWicket: false,
        sequenceNumber: 3,
      };
      expect(matchesService.formatCricketBall(wide)).toBe('Wd');

      const wideBoundary: BallEventInput = { ...wide, runsExtra: 5 };
      expect(matchesService.formatCricketBall(wideBoundary)).toBe('5Wd');

      const noBall: BallEventInput = {
        ...wide,
        deliveryType: 'NO_BALL',
        extraType: 'NO_BALL',
        runsExtra: 1,
        runsBatter: 0,
      };
      expect(matchesService.formatCricketBall(noBall)).toBe('Nb');

      const noBallFour: BallEventInput = { ...noBall, runsBatter: 4 };
      expect(matchesService.formatCricketBall(noBallFour)).toBe('4Nb');

      const legBye: BallEventInput = {
        ...wide,
        deliveryType: 'LEGAL',
        extraType: 'LEG_BYE',
        runsExtra: 1,
      };
      expect(matchesService.formatCricketBall(legBye)).toBe('Lb');

      const bye: BallEventInput = {
        ...wide,
        deliveryType: 'LEGAL',
        extraType: 'BYE',
        runsExtra: 2,
      };
      expect(matchesService.formatCricketBall(bye)).toBe('2B');
    });
  });

  describe('Chasing Target Calculations in 2nd Innings', () => {
    it('should calculate target, runs required, balls remaining, and RRR accurately', async () => {
      const matchId = 'match-chase-test';
      const token = 'pub-chase-token-999';
      const tournId = 'tourn-default-2026';

      tournamentsService.addMatch(tournId, {
        matchId,
        publicToken: token,
        tournamentId: tournId,
        matchNumber: 15,
        stage: 'LEAGUE',
        team1Id: 't1',
        team2Id: 't2',
        status: 'LIVE',
        oversPerInnings: 20,
      });

      const inningsId = `${matchId}-inn2`;
      inningsService.setInningsConfig(inningsId, {
        inningsId,
        matchId,
        inningsNumber: 2,
        battingTeamId: 't2',
        bowlingTeamId: 't1',
        maxOvers: 20,
        targetRuns: 160,
        initialStrikerId: 'p1',
        initialNonStrikerId: 'p2',
        initialBowlerId: 'p3',
      });
      await inningsService.getOrCreateInningsState(inningsId);

      // Score 10 runs in 6 legal balls (1.0 over)
      for (let i = 0; i < 6; i++) {
        await inningsService.recordBall(inningsId, {
          runsBatter: i === 0 ? 4 : 1,
          runsExtra: 0,
          deliveryType: 'LEGAL',
          isWicket: false,
        });
      }

      const scoreboard = await matchesService.getPublicScoreboard(token);
      expect(scoreboard.currentInnings).toBeDefined();
      expect(scoreboard.currentInnings?.totalRuns).toBe(9); // 4 + 1*5 = 9
      expect(scoreboard.currentInnings?.displayOvers).toBe('1.0');
      expect(scoreboard.currentInnings?.targetRuns).toBe(160);
      expect(scoreboard.currentInnings?.runsRequired).toBe(151); // 160 - 9
      expect(scoreboard.currentInnings?.ballsRemaining).toBe(114); // 120 - 6
      // RRR = (151 / 114) * 6 = 7.947... -> 7.95
      expect(scoreboard.currentInnings?.requiredRunRate).toBe('7.95');
    });
  });

  describe('Tie and No Result match transitions', () => {
    it('should present Tie result correctly without Super Over', async () => {
      const matchId = 'match-tie-test';
      const token = 'pub-tie-token-777';
      const tournId = 'tourn-default-2026';

      tournamentsService.addMatch(tournId, {
        matchId,
        publicToken: token,
        tournamentId: tournId,
        matchNumber: 16,
        stage: 'LEAGUE',
        team1Id: 't1',
        team2Id: 't2',
        status: 'COMPLETED',
        resultType: 'TIE',
        oversPerInnings: 20,
      });

      const scoreboard = await matchesService.getPublicScoreboard(token);
      expect(scoreboard.match.status).toBe('COMPLETED');
      expect(scoreboard.match.result).toBe('Match Tied');
    });

    it('should present No Result correctly', async () => {
      const matchId = 'match-nr-test';
      const token = 'pub-nr-token-888';
      const tournId = 'tourn-default-2026';

      tournamentsService.addMatch(tournId, {
        matchId,
        publicToken: token,
        tournamentId: tournId,
        matchNumber: 17,
        stage: 'LEAGUE',
        team1Id: 't1',
        team2Id: 't2',
        status: 'COMPLETED',
        resultType: 'NO_RESULT',
        oversPerInnings: 20,
      });

      const scoreboard = await matchesService.getPublicScoreboard(token);
      expect(scoreboard.match.status).toBe('COMPLETED');
      expect(scoreboard.match.result).toBe('No Result');
    });
  });
});
