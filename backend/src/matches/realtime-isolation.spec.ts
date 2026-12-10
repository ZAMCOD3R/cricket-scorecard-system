import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MatchesService } from './matches.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { AnalyticsService } from '../players/analytics.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { TeamsService } from '../teams/teams.service.js';

describe('Realtime Multi-Match Isolation & Reconnect Reconciliation (Phase 1E)', () => {
  let matchesService: MatchesService;
  let inningsService: InningsService;
  let tournamentsService: TournamentsService;
  let broadcastEvents: Record<string, any[]> = {};

  beforeEach(() => {
    broadcastEvents = {};

    const supabaseMockClient = {
      channel: (channelName: string) => ({
        send: vi.fn(async (msg: { type: string; event: string; payload: any }) => {
          if (!broadcastEvents[channelName]) {
            broadcastEvents[channelName] = [];
          }
          broadcastEvents[channelName].push(msg);
          return 'ok';
        }),
      }),
    };

    const configProvider = {
      getConfig: () => ({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'anon',
        supabaseServiceRoleKey: 'service',
      }),
    } as unknown as ConfigServiceProvider;

    const supabaseService = new SupabaseService(configProvider);
    vi.spyOn(supabaseService, 'getClient').mockReturnValue(supabaseMockClient as any);

    const tournaments = new TournamentsService(supabaseService);
    const teams = new TeamsService(supabaseService);
    const innings = new InningsService(supabaseService);
    const analytics = new AnalyticsService(innings, tournaments, supabaseService);
    const players = new PlayersService(supabaseService, analytics);
    matchesService = new MatchesService(supabaseService, tournaments, innings, players, teams);
    inningsService = innings;
    tournamentsService = tournaments;
  });

  it('should isolate realtime broadcast channels so Match A events never reach Match B viewers', async () => {
    const matchA = 'match-iso-A';
    const tokenA = 'pub-token-iso-A';
    const matchB = 'match-iso-B';
    const tokenB = 'pub-token-iso-B';
    const tournId = 'tourn-default-2026';

    tournamentsService.addMatch(tournId, {
      matchId: matchA,
      publicToken: tokenA,
      tournamentId: tournId,
      matchNumber: 21,
      stage: 'LEAGUE',
      team1Id: 't1',
      team2Id: 't2',
      status: 'LIVE',
      oversPerInnings: 20,
    });
    matchesService.getOrCreatePublicToken(matchA, tokenA);

    tournamentsService.addMatch(tournId, {
      matchId: matchB,
      publicToken: tokenB,
      tournamentId: tournId,
      matchNumber: 22,
      stage: 'LEAGUE',
      team1Id: 't3',
      team2Id: 't4',
      status: 'LIVE',
      oversPerInnings: 20,
    });
    matchesService.getOrCreatePublicToken(matchB, tokenB);

    // Setup Innings for Match A
    const innA = `${matchA}-inn1`;
    inningsService.setInningsConfig(innA, {
      inningsId: innA,
      matchId: matchA,
      inningsNumber: 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'p3',
    });
    await inningsService.getOrCreateInningsState(innA);

    // Setup Innings for Match B
    const innB = `${matchB}-inn1`;
    inningsService.setInningsConfig(innB, {
      inningsId: innB,
      matchId: matchB,
      inningsNumber: 1,
      battingTeamId: 't3',
      bowlingTeamId: 't4',
      maxOvers: 20,
      initialStrikerId: 'p4',
      initialNonStrikerId: 'p5',
      initialBowlerId: 'p6',
    });
    await inningsService.getOrCreateInningsState(innB);

    // Record ball in Match A only and broadcast
    await inningsService.recordBall(innA, { runsBatter: 6, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await matchesService.broadcastScoreUpdate(matchA);

    // Verify channel for Match A received the broadcast
    expect(broadcastEvents[`match_${tokenA}`]).toBeDefined();
    expect(broadcastEvents[`match_${tokenA}`].length).toBeGreaterThan(0);
    const eventA = broadcastEvents[`match_${tokenA}`][0];
    expect(eventA.event).toBe('score_update');
    expect(eventA.payload.match.matchId).toBe(matchA);
    expect(eventA.payload.currentInnings.totalRuns).toBe(6);

    // Verify channel for Match B received ZERO events from Match A!
    expect(broadcastEvents[`match_${tokenB}`]).toBeUndefined();

    // Now record ball in Match B and broadcast
    await inningsService.recordBall(innB, { runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await matchesService.broadcastScoreUpdate(matchB);

    // Verify Match B channel now received its own event
    expect(broadcastEvents[`match_${tokenB}`]).toBeDefined();
    expect(broadcastEvents[`match_${tokenB}`].length).toBeGreaterThan(0);
    const eventB = broadcastEvents[`match_${tokenB}`][0];
    expect(eventB.event).toBe('score_update');
    expect(eventB.payload.match.matchId).toBe(matchB);
    expect(eventB.payload.currentInnings.totalRuns).toBe(4);
  });

  it('should support authoritative state reconciliation when spectator reconnects', async () => {
    const matchId = 'match-reconnect-test';
    const token = 'pub-reconnect-token-123';
    const tournId = 'tourn-default-2026';

    tournamentsService.addMatch(tournId, {
      matchId,
      publicToken: token,
      tournamentId: tournId,
      matchNumber: 23,
      stage: 'LEAGUE',
      team1Id: 't1',
      team2Id: 't2',
      status: 'LIVE',
      oversPerInnings: 20,
    });
    matchesService.getOrCreatePublicToken(matchId, token);

    const innId = `${matchId}-inn1`;
    inningsService.setInningsConfig(innId, {
      inningsId: innId,
      matchId,
      inningsNumber: 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'p3',
    });
    await inningsService.getOrCreateInningsState(innId);

    // Multiple balls recorded while spectator disconnected
    await inningsService.recordBall(innId, { runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await inningsService.recordBall(innId, { runsBatter: 2, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await inningsService.recordBall(innId, { runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });

    // Spectator reconnects and polls/fetches authoritative state
    const reconciledScoreboard = await matchesService.getPublicScoreboard(token);

    expect(reconciledScoreboard.currentInnings?.totalRuns).toBe(7);
    expect(reconciledScoreboard.currentInnings?.legalBallsCount).toBe(3);
    expect(reconciledScoreboard.currentInnings?.displayOvers).toBe('0.3');
    expect(reconciledScoreboard.currentInnings?.recentBalls.map((b) => b.label)).toEqual(['1', '2', '4']);
  });
});
