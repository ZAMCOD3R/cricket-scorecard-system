import { describe, it, expect, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { MatchesService } from './matches.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { AnalyticsService } from '../players/analytics.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { TeamsService } from '../teams/teams.service.js';
import { PublicMatchesController } from './public-matches.controller.js';

describe('PublicMatchesController & Public Scoreboard API (Phase 1E)', () => {
  let controller: PublicMatchesController;
  let matchesService: MatchesService;
  let inningsService: InningsService;
  let tournamentsService: TournamentsService;

  beforeEach(() => {
    const configProvider = {
      getConfig: () => ({
        supabaseUrl: 'https://test-project.supabase.co',
        supabaseAnonKey: 'test-anon-key',
        supabaseServiceRoleKey: 'test-service-key',
      }),
    } as unknown as ConfigServiceProvider;

    const supabaseService = new SupabaseService(configProvider);
    inningsService = new InningsService(supabaseService);
    tournamentsService = new TournamentsService(supabaseService);
    const teamsService = new TeamsService(supabaseService);
    const analyticsService = new AnalyticsService(inningsService, tournamentsService, supabaseService);
    const playersService = new PlayersService(supabaseService, analyticsService);

    matchesService = new MatchesService(
      supabaseService,
      tournamentsService,
      inningsService,
      playersService,
      teamsService
    );

    controller = new PublicMatchesController(matchesService);
  });

  it('should return 404 for an invalid or non-existent public token', async () => {
    await expect(controller.getPublicScoreboard('invalid-token-12345')).rejects.toThrow(
      NotFoundException
    );
  });

  it('should return public scoreboard for a scheduled (UPCOMING) match with public token', async () => {
    const scoreboard = await controller.getPublicScoreboard('pub-alpha-gamma-2026-m103');
    expect(scoreboard).toBeDefined();
    expect(scoreboard.match).toBeDefined();
    expect(scoreboard.match.status).toBe('UPCOMING');
    expect(scoreboard.match.tournamentName).toBe('National Premier League 2026');
    expect(scoreboard.match.team1.name).toBe('Alpha Strikers');
    expect(scoreboard.match.team2.name).toBe('Gamma Lions');
    expect(scoreboard.currentInnings).toBeNull();
  });

  it('should return public scoreboard for a completed match with result and scorecard', async () => {
    const scoreboard = await controller.getPublicScoreboard('pub-alpha-beta-2026-m101');
    expect(scoreboard).toBeDefined();
    expect(scoreboard.match.status).toBe('COMPLETED');
    expect(scoreboard.match.result).toContain('Alpha Strikers won by 24 runs');
    expect(scoreboard.scorecard).toBeDefined();
    const sc = scoreboard.scorecard as { match: { matchId: string } };
    expect(sc.match.matchId).toBe('match-101');
  });

  it('should return live state for in-progress match with batters, bowler, extras, and CRR', async () => {
    const matchId = 'match-live-test';
    const publicToken = 'pub-live-token-456';
    const tournamentId = 'tourn-default-2026';

    tournamentsService.addMatch(tournamentId, {
      matchId,
      publicToken,
      tournamentId,
      matchNumber: 10,
      stage: 'LEAGUE',
      team1Id: 't1',
      team2Id: 't2',
      venue: 'Live Arena',
      matchDate: new Date().toISOString(),
      status: 'LIVE',
      oversPerInnings: 20,
    });
    matchesService.getOrCreatePublicToken(matchId, publicToken);

    // Initialize innings
    const inningsId = `${matchId}-inn1`;
    inningsService.setInningsConfig(inningsId, {
      inningsId,
      matchId,
      inningsNumber: 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'p3',
    });
    await inningsService.getOrCreateInningsState(inningsId);

    // Record boundary and single
    await inningsService.recordBall(inningsId, { runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await inningsService.recordBall(inningsId, { runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });

    const scoreboard = await controller.getPublicScoreboard(publicToken);
    expect(scoreboard).toBeDefined();
    expect(scoreboard.match.matchId).toBe(matchId);
    expect(scoreboard.currentInnings).toBeDefined();
    expect(scoreboard.currentInnings?.totalRuns).toBe(5);
    expect(scoreboard.currentInnings?.legalBallsCount).toBe(2);
    expect(scoreboard.currentInnings?.displayOvers).toBe('0.2');
    expect(scoreboard.currentInnings?.currentRunRate).toBe('15.00'); // 5 runs in 2 balls = 15.00 RPO
    expect(scoreboard.currentInnings?.recentBalls.length).toBe(2);
    expect(scoreboard.currentInnings?.recentBalls[0].label).toBe('4');
    expect(scoreboard.currentInnings?.recentBalls[1].label).toBe('1');
  });

  it('should ensure public scoreboard payload does NOT leak private admin or scorer data', async () => {
    const scoreboard = await controller.getPublicScoreboard('pub-alpha-beta-2026-m101');
    const payloadString = JSON.stringify(scoreboard);

    expect(payloadString).not.toContain('scorer_id');
    expect(payloadString).not.toContain('user_id');
    expect(payloadString).not.toContain('password');
    expect(payloadString).not.toContain('secret');
    expect(payloadString).not.toContain('serviceRoleKey');
    expect(payloadString).not.toContain('audit_logs');
  });

  it('should return list of public matches for unauthenticated viewers', async () => {
    const res = await controller.getPublicMatches();
    expect(res).toBeDefined();
    expect(res.items).toBeDefined();
    expect(Array.isArray(res.items)).toBe(true);
    expect(res.items.length).toBeGreaterThan(0);
    // Each item has publicToken and public match details
    for (const match of res.items) {
      expect(match.matchId).toBeDefined();
      expect(match.publicToken).toBeDefined();
      expect(match.status).toBeDefined();
      expect(match.team1).toBeDefined();
      expect(match.team2).toBeDefined();
    }
  });
});
