import { describe, it, expect, beforeEach } from 'vitest';
import { MatchesService } from './matches.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { AnalyticsService } from '../players/analytics.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { ConfigService } from '@nestjs/config';

import { TeamsService } from '../teams/teams.service.js';

describe('MatchesService (Historical Match Retrieval & Scorecard Derivation)', () => {
  let matchesService: MatchesService;
  let tournamentsService: TournamentsService;
  let inningsService: InningsService;
  let playersService: PlayersService;
  let teamsService: TeamsService;
  let supabaseService: SupabaseService;

  beforeEach(() => {
    const configProvider = new ConfigServiceProvider(new ConfigService());
    supabaseService = new SupabaseService(configProvider);
    inningsService = new InningsService(supabaseService);
    tournamentsService = new TournamentsService(supabaseService);
    teamsService = new TeamsService(supabaseService);
    const analyticsService = new AnalyticsService(inningsService, tournamentsService, supabaseService);
    playersService = new PlayersService(supabaseService, analyticsService);

    matchesService = new MatchesService(
      supabaseService,
      tournamentsService,
      inningsService,
      playersService,
      teamsService
    );
  });

  it('should list historical matches with pagination and default status', async () => {
    const result = await matchesService.findAll();
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.totalItems).toBeGreaterThan(0);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
  });

  it('should filter matches by status', async () => {
    const completed = await matchesService.findAll({ status: 'COMPLETED' });
    expect(completed.items.length).toBeGreaterThan(0);
    expect(completed.items.every((m) => m.status === 'COMPLETED')).toBe(true);

    const upcoming = await matchesService.findAll({ status: 'UPCOMING' });
    expect(upcoming.items.every((m) => m.status === 'UPCOMING')).toBe(true);
  });

  it('should search matches by team name, tournament name, or venue', async () => {
    const result = await matchesService.findAll({ search: 'Alpha' });
    expect(result.items.length).toBeGreaterThan(0);
    expect(
      result.items.some(
        (m) => m.team1.name.includes('Alpha') || m.team2.name.includes('Alpha')
      )
    ).toBe(true);
  });

  it('should retrieve a specific match with full summary and team details', async () => {
    const match = await matchesService.findOne('match-101');
    expect(match).toBeDefined();
    expect(match.matchId).toBe('match-101');
    expect(match.team1.name).toBe('Alpha Strikers');
    expect(match.team2.name).toBe('Beta Warriors');
    expect(match.result).toBe('Alpha Strikers won by 24 runs');
  });

  it('should throw NotFoundException for invalid match ID', async () => {
    await expect(matchesService.findOne('invalid-match-999')).rejects.toThrow(
      "Match with ID 'invalid-match-999' not found"
    );
  });

  it('should derive verified Phase 1B scorecard for a match', async () => {
    // Record ball events into an innings for match-101
    await inningsService.recordBall('match-101-inn1', {
      runsBatter: 4,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
      strikerId: 'player-1',
      nonStrikerId: 'player-2',
      bowlerId: 'player-3',
    });

    const scorecard = await matchesService.getScorecard('match-101');
    expect(scorecard).toBeDefined();
    expect(scorecard.match.matchId).toBe('match-101');
    expect(Array.isArray(scorecard.innings)).toBe(true);

    const inn = scorecard.innings.find((i) => i.inningsId === 'match-101-inn1');
    expect(inn).toBeDefined();
    expect(inn?.totalRuns).toBe(4);
    expect(inn?.batting.some((b) => b.playerId === 'player-1' && b.runs === 4)).toBe(true);
  });

  it('should not conclude match after first innings and allow second innings to complete with winner', async () => {
    const testMatchId = 'test-flow-match-1';
    tournamentsService.addMatch(null, {
      matchId: testMatchId,
      publicToken: 'pub-test-flow-1',
      tournamentId: null,
      matchNumber: 99,
      stage: 'LEAGUE',
      team1Id: 't1',
      team2Id: 't2',
      venue: 'Ground 1',
      matchDate: new Date().toISOString(),
      status: 'LIVE',
      oversPerInnings: 2,
    });

    // Innings 1: initialize and record 2 overs (12 legal balls)
    inningsService.initializeInnings({
      inningsId: `${testMatchId}-inn1`,
      matchId: testMatchId,
      inningsNumber: 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 2,
      targetRuns: null,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'p3',
    });

    // Score 30 runs in 1st innings
    for (let i = 0; i < 5; i++) {
      await inningsService.recordBall(`${testMatchId}-inn1`, {
        runsBatter: 6,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
      });
    }

    // End 1st innings
    await matchesService.completeInnings(testMatchId, 1);

    // Verify: 1st innings is COMPLETED, but match is STILL LIVE (innings break!)
    const matchAfterInn1 = await matchesService.findOne(testMatchId);
    expect(matchAfterInn1.status).toBe('LIVE');
    expect(matchAfterInn1.result).toBeNull();
    expect(matchAfterInn1.team1Innings?.runs).toBe(30);

    // Start 2nd innings: Chasing target 31
    await matchesService.startMatchInnings(testMatchId, {
      inningsNumber: 2,
      strikerId: 'p3',
      nonStrikerId: 'p4',
      bowlerId: 'p1',
    });

    const matchDuringInn2 = await matchesService.findOne(testMatchId);
    expect(matchDuringInn2.status).toBe('LIVE');
    expect(matchDuringInn2.currentInningsId).toBe(`${testMatchId}-inn2`);

    // Chasing team scores 36 runs (hits target of 31)
    for (let i = 0; i < 6; i++) {
      await inningsService.recordBall(`${testMatchId}-inn2`, {
        runsBatter: 6,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'p3',
        nonStrikerId: 'p4',
        bowlerId: 'p1',
      });
    }

    // Verify: Match now legitimately concludes with winner
    const matchFinal = await matchesService.findOne(testMatchId);
    expect(matchFinal.status).toBe('COMPLETED');
    expect(matchFinal.winnerId).toBe('t2'); // Chasing team won
    expect(matchFinal.result).toContain('Beta Warriors won by 10 wickets');
    expect(matchFinal.team1Innings?.runs).toBe(30);
    expect(matchFinal.team2Innings?.runs).toBe(36);
  });
});
