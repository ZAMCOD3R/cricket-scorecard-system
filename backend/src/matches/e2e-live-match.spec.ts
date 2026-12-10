import { describe, it, expect, beforeEach } from 'vitest';
import { MatchesService } from './matches.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { AnalyticsService } from '../players/analytics.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { TeamsService } from '../teams/teams.service.js';

describe('Deterministic E2E Live Match Lifecycle (Phase 1E)', () => {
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

  it('executes full 17-step deterministic E2E live scoreboard flow', async () => {
    // 1. Create/schedule match
    const matchId = 'match-e2e-live-100';
    const tournamentId = 'tourn-default-2026';
    tournamentsService.registerTeamName('t-e2e-1', 'Titans Cricket Club');
    tournamentsService.registerTeamName('t-e2e-2', 'Royals Cricket Club');

    // 2. Generate public token
    const publicToken = matchesService.getOrCreatePublicToken(matchId);
    expect(publicToken).toBeDefined();
    expect(publicToken.startsWith('pub_')).toBe(true);

    tournamentsService.addMatch(tournamentId, {
      matchId,
      publicToken,
      tournamentId,
      matchNumber: 100,
      stage: 'LEAGUE',
      team1Id: 't-e2e-1',
      team2Id: 't-e2e-2',
      venue: 'Lord Stadium',
      matchDate: '2026-04-01T10:00:00.000Z',
      status: 'UPCOMING',
      oversPerInnings: 20,
    });

    // 3. Open public scoreboard
    let scoreboard = await matchesService.getPublicScoreboard(publicToken);

    // 4. Verify scheduled state
    expect(scoreboard.match.status).toBe('UPCOMING');
    expect(scoreboard.match.team1.name).toBe('Titans Cricket Club');
    expect(scoreboard.match.team2.name).toBe('Royals Cricket Club');
    expect(scoreboard.currentInnings).toBeNull();

    // 5. Start innings
    const inn1Id = `${matchId}-inn1`;
    inningsService.setInningsConfig(inn1Id, {
      inningsId: inn1Id,
      matchId,
      inningsNumber: 1,
      battingTeamId: 't-e2e-1',
      bowlingTeamId: 't-e2e-2',
      maxOvers: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });
    await inningsService.getOrCreateInningsState(inn1Id);

    // 6. Record ball (dot ball)
    await inningsService.recordBall(inn1Id, { runsBatter: 0, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });

    // 7. Verify public state
    scoreboard = await matchesService.getPublicScoreboard(publicToken);
    expect(scoreboard.match.status).toBe('LIVE');
    expect(scoreboard.currentInnings).toBeDefined();
    expect(scoreboard.currentInnings?.totalRuns).toBe(0);
    expect(scoreboard.currentInnings?.wicketsCount).toBe(0);
    expect(scoreboard.currentInnings?.displayOvers).toBe('0.1');
    expect(scoreboard.currentInnings?.recentBalls[0].label).toBe('0');

    // 8. Record boundary (four)
    await inningsService.recordBall(inn1Id, { runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });

    // 9. Verify update
    scoreboard = await matchesService.getPublicScoreboard(publicToken);
    expect(scoreboard.currentInnings?.totalRuns).toBe(4);
    expect(scoreboard.currentInnings?.displayOvers).toBe('0.2');
    expect(scoreboard.currentInnings?.recentBalls.map((b) => b.label)).toEqual(['0', '4']);
    expect(scoreboard.currentInnings?.striker?.runs).toBe(4);

    // 10. Record wicket
    await inningsService.recordBall(inn1Id, {
      runsBatter: 0,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: true,
      dismissalType: 'BOWLED',
      dismissedPlayerId: 'p1',
    });

    // 11. Verify update
    scoreboard = await matchesService.getPublicScoreboard(publicToken);
    expect(scoreboard.currentInnings?.wicketsCount).toBe(1);
    expect(scoreboard.currentInnings?.displayOvers).toBe('0.3');
    expect(scoreboard.currentInnings?.recentBalls[2].label).toBe('W');

    // 12. Complete over (3 more legal balls: 1, 2, 1)
    await inningsService.recordBall(inn1Id, { runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await inningsService.recordBall(inn1Id, { runsBatter: 2, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    await inningsService.recordBall(inn1Id, { runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });

    // 13. Verify overs
    scoreboard = await matchesService.getPublicScoreboard(publicToken);
    expect(scoreboard.currentInnings?.legalBallsCount).toBe(6);
    expect(scoreboard.currentInnings?.displayOvers).toBe('1.0');
    expect(scoreboard.currentInnings?.totalRuns).toBe(8); // 0 + 4 + 0 + 1 + 2 + 1 = 8

    // 14. Continue innings (record more runs)
    await inningsService.recordBall(inn1Id, { runsBatter: 6, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    scoreboard = await matchesService.getPublicScoreboard(publicToken);
    expect(scoreboard.currentInnings?.totalRuns).toBe(14);
    expect(scoreboard.currentInnings?.displayOvers).toBe('1.1');

    // 15. Complete match
    const match = tournamentsService.getMatchById(matchId)!;
    match.status = 'COMPLETED';
    match.winnerId = 't-e2e-1';
    match.winMargin = '14 runs';
    match.resultType = 'WIN_RUNS';
    match.team1Innings = {
      teamId: 't-e2e-1',
      runs: 14,
      legalBallsFaced: 7,
      wickets: 1,
      isAllOut: false,
    };

    // 16. Verify final result
    scoreboard = await matchesService.getPublicScoreboard(publicToken);
    expect(scoreboard.match.status).toBe('COMPLETED');
    expect(scoreboard.match.result).toContain('Titans Cricket Club won by 14 runs');

    // 17. Verify same public URL now shows final scorecard
    expect(scoreboard.scorecard).toBeDefined();
    const sc = scoreboard.scorecard as {
      match: { matchId: string };
      innings: Array<{ totalRuns: number; wicketsCount: number; displayOvers: string }>;
    };
    expect(sc.match.matchId).toBe(matchId);
    expect(sc.innings.length).toBeGreaterThan(0);
    expect(sc.innings[0].totalRuns).toBe(14);
    expect(sc.innings[0].wicketsCount).toBe(1);
    expect(sc.innings[0].displayOvers).toBe('1.1');
  });
});
