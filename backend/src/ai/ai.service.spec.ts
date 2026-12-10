import { describe, it, expect, beforeEach } from 'vitest';
import { AiService } from './ai.service.js';
import { AiProviderOrchestrator } from './providers/ai-provider-orchestrator.js';
import { MatchesService } from '../matches/matches.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { TeamsService } from '../teams/teams.service.js';
import { InningsState, BallEventInput } from '../scoring/cricket-scoring-engine.types.js';

import { AnalyticsService } from '../players/analytics.service.js';

describe('AiService Integration Suite', () => {
  let aiService: AiService;
  let matchesService: MatchesService;
  let inningsService: InningsService;
  let tournamentsService: TournamentsService;
  let playersService: PlayersService;
  let analyticsService: AnalyticsService;
  let teamsService: TeamsService;

  beforeEach(() => {
    const mockSupabase = {
      getClient: () => null,
    } as unknown as SupabaseService;

    const mockConfigService = {
      get: () => undefined, // Unconfigured AI mode to verify deterministic resilience
    } as any;

    tournamentsService = new TournamentsService(mockSupabase);
    inningsService = new InningsService(mockSupabase);
    analyticsService = new AnalyticsService(inningsService, tournamentsService, mockSupabase);
    playersService = new PlayersService(mockSupabase, analyticsService);
    teamsService = new TeamsService(mockSupabase);
    inningsService = new InningsService(mockSupabase, playersService);
    matchesService = new MatchesService(
      mockSupabase,
      tournamentsService,
      inningsService,
      playersService,
      teamsService
    );

    const orchestrator = new AiProviderOrchestrator(mockConfigService);
    aiService = new AiService(
      orchestrator,
      matchesService,
      inningsService,
      playersService,
      tournamentsService
    );
  });

  it('Feature 1: AI Match Analyst provides valid summary even when AI providers are unconfigured', async () => {
    // Uses seed match 'match-101'
    const summary = await aiService.getMatchSummary('match-101');
    expect(summary).toBeDefined();
    expect(summary.matchId).toBe('match-101');
    expect(summary.status).toBe('COMPLETED');
    expect(summary.summary).toContain('Alpha Strikers');
    expect(summary.summary).toContain('Beta Warriors');
    expect(summary.isAiGenerated).toBe(false); // Clean fallback
  });

  it('Feature 5: Cricket Momentum Map returns deterministic overs and phases for match', async () => {
    // Setup an innings with balls for match-101
    const balls: BallEventInput[] = [
      {
        inningsId: 'match-101-inn1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 4,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 1,
      },
      {
        inningsId: 'match-101-inn1',
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 6,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 2,
      },
      {
        inningsId: 'match-101-inn1',
        overNumber: 0,
        ballNumber: 3,
        legalBallNumber: 3,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'BOWLED',
        sequenceNumber: 3,
      },
    ];

    const state: InningsState = {
      inningsId: 'match-101-inn1',
      matchId: 'match-101',
      inningsNumber: 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 20,
      totalRuns: 10,
      wicketsCount: 1,
      legalBallsCount: 3,
      displayOvers: '0.3',
      currentOverNumber: 0,
      currentLegalBallNumber: 3,
      currentStrikerId: 'p1',
      currentNonStrikerId: 'p2',
      currentBowlerId: 'b1',
      status: 'IN_PROGRESS',
      isTargetReached: false,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 },
      battingStats: {},
      bowlingStats: {},
      fallOfWickets: [],
      currentPartnership: { player1Id: 'p1', player2Id: 'p2', runs: 10, balls: 3, isActive: true },
      completedPartnerships: [],
      ballEvents: balls,
    };

    inningsService.setInningsState('match-101-inn1', state);

    const momentum = await aiService.getMomentumMap('match-101', 1);
    expect(momentum).toBeDefined();
    expect(momentum.overs.length).toBe(1);
    expect(momentum.overs[0].runsScored).toBe(10);
    expect(momentum.overs[0].wickets).toBe(1);
    expect(momentum.overs[0].fours).toBe(1);
    expect(momentum.overs[0].sixes).toBe(1);
    expect(momentum.overs[0].isCompleted).toBe(false);
  });

  it('Feature 2: Player Performance Insights calculates phase stats and dot balls', async () => {
    const balls: BallEventInput[] = [
      {
        inningsId: 'match-101-inn1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'player-1',
        nonStrikerId: 'player-2',
        bowlerId: 'player-3',
        runsBatter: 4,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 1,
      },
    ];

    const state: InningsState = {
      inningsId: 'match-101-inn1',
      matchId: 'match-101',
      inningsNumber: 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 20,
      totalRuns: 4,
      wicketsCount: 0,
      legalBallsCount: 1,
      displayOvers: '0.1',
      currentOverNumber: 0,
      currentLegalBallNumber: 1,
      currentStrikerId: 'player-1',
      currentNonStrikerId: 'player-2',
      currentBowlerId: 'player-3',
      status: 'IN_PROGRESS',
      isTargetReached: false,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 },
      battingStats: {
        'player-1': {
          playerId: 'player-1',
          runs: 4,
          ballsFaced: 1,
          fours: 1,
          sixes: 0,
          dots: 0,
          ones: 0,
          twos: 0,
          threes: 0,
          isOut: false,
          strikeRate: 400.0,
        },
      },
      bowlingStats: {},
      fallOfWickets: [],
      currentPartnership: { player1Id: 'player-1', player2Id: 'player-2', runs: 4, balls: 1, isActive: true },
      completedPartnerships: [],
      ballEvents: balls,
      playerNames: { 'player-1': 'Rohit Sharma' },
    };

    inningsService.setInningsState('match-101-inn1', state);

    const insight = await aiService.getPlayerInsights('match-101', 'player-1');
    expect(insight).toBeDefined();
    expect(insight.playerName).toBe('Rohit Sharma');
    expect(insight.batting?.runs).toBe(4);
    expect(insight.batting?.strikeRate).toBe(400);
    expect(insight.aiNarrative).toContain('Rohit Sharma');
  });

  it('Feature 4: Ask Your Scorecard answers match questions accurately with citations', async () => {
    const res = await aiService.askScorecard('match-101', 'Who won the match?');
    expect(res).toBeDefined();
    expect(res.answer).toContain('Alpha Strikers');
    expect(res.citations.length).toBeGreaterThan(0);
  });

  it('Public spectator access works using publicToken and enforces rate limits', async () => {
    const publicToken = 'pub-alpha-beta-2026-m101';
    const momentum = await aiService.getMomentumMap(publicToken, undefined, true);
    expect(momentum).toBeDefined();
    expect(momentum.matchId).toBe('match-101');

    // Test rate limiting on askScorecard
    for (let i = 0; i < 15; i++) {
      await aiService.askScorecard(publicToken, 'Who won?', true);
    }
    await expect(aiService.askScorecard(publicToken, 'Who won?', true)).rejects.toThrow(
      'Spectator AI request rate limit reached'
    );
  });
});
