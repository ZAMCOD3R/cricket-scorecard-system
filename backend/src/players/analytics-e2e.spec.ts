import { describe, it, expect, beforeEach } from 'vitest';
import { InningsService } from '../innings/innings.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { AnalyticsService } from './analytics.service.js';
import { PlayersService } from './players.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { ConfigService } from '@nestjs/config';

describe('Phase 1D: End-to-End Analytics Scenario', () => {
  let inningsService: InningsService;
  let tournamentsService: TournamentsService;
  let analyticsService: AnalyticsService;
  let playersService: PlayersService;
  let supabaseService: SupabaseService;

  const tournamentId = 'tourn-e2e-2026';
  const playerAId = 'player-1'; // Rohit Sharma (Batter)
  const playerBId = 'player-3'; // Jasprit Bumrah (Bowler)

  beforeEach(async () => {
    const configProvider = new ConfigServiceProvider(new ConfigService());
    supabaseService = new SupabaseService(configProvider);
    inningsService = new InningsService(supabaseService);
    tournamentsService = new TournamentsService(supabaseService);
    analyticsService = new AnalyticsService(inningsService, tournamentsService, supabaseService);
    playersService = new PlayersService(supabaseService, analyticsService);

    // Setup Tournament & Teams
    tournamentsService.addTournament({
      id: tournamentId,
      name: 'E2E Premier Tournament',
      format: 'LEAGUE',
      oversPerInnings: 20,
      maxTeams: 8,
      status: 'COMPLETED',
      stage: 'COMPLETED',
      pointsConfig: { winPoints: 2, lossPoints: 0, tiePoints: 1, noResultPoints: 1 },
      qualificationCount: 4,
    });
    tournamentsService.registerTeamName('team-alpha', 'Alpha Strikers');
    tournamentsService.registerTeamName('team-beta', 'Beta Warriors');

    // Register Match in tournament
    tournamentsService.addMatch(tournamentId, {
      matchId: 'match-e2e-1',
      tournamentId,
      matchNumber: 1,
      stage: 'LEAGUE',
      team1Id: 'team-alpha',
      team2Id: 'team-beta',
      status: 'COMPLETED',
      winnerId: 'team-alpha',
      resultType: 'WIN_RUNS',
      winMargin: '30 runs',
      oversPerInnings: 20,
      matchDate: '2026-03-01T10:00:00.000Z',
      venue: 'National Stadium',
    });

    // Initialize innings config for match
    inningsService.setInningsConfig('inn-e2e-1', {
      inningsId: 'inn-e2e-1',
      matchId: 'match-e2e-1',
      inningsNumber: 1,
      battingTeamId: 'team-alpha',
      bowlingTeamId: 'team-beta',
      maxOvers: 20,
      targetRuns: null,
      initialStrikerId: playerAId,
      initialNonStrikerId: 'player-2',
      initialBowlerId: playerBId,
    });
  });

  it('should deterministically process Phase 1B deliveries and aggregate player performance, leaderboards, history, and rebuild', async () => {
    // 1. Play 1st Over: Player B bowls to Player A
    // Ball 1: 4 runs (boundary)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: playerAId,
      nonStrikerId: 'player-2',
      bowlerId: playerBId,
      runsBatter: 4,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    });

    // Ball 2: 1 wide (extra, bowler conceded, does not count as batter ball faced)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: playerAId,
      nonStrikerId: 'player-2',
      bowlerId: playerBId,
      runsBatter: 0,
      runsExtra: 1,
      deliveryType: 'WIDE',
      extraType: 'WIDE',
      isWicket: false,
    });

    // Ball 3 (legal 2): 6 runs (six)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: playerAId,
      nonStrikerId: 'player-2',
      bowlerId: playerBId,
      runsBatter: 6,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    });

    // Ball 4 (legal 3): 0 runs (dot)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: playerAId,
      nonStrikerId: 'player-2',
      bowlerId: playerBId,
      runsBatter: 0,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    });

    // Ball 5 (legal 4): 2 byes (extra, byes do not inflate bowler runs conceded!)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: playerAId,
      nonStrikerId: 'player-2',
      bowlerId: playerBId,
      runsBatter: 0,
      runsExtra: 2,
      deliveryType: 'LEGAL',
      extraType: 'BYE',
      isWicket: false,
    });

    // Ball 6 (legal 5): 1 run (single)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: playerAId,
      nonStrikerId: 'player-2',
      bowlerId: playerBId,
      runsBatter: 1,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    });

    // Ball 7 (legal 6): Wicket! Player B bowls Player 2 (credited to bowler)
    await inningsService.recordBall('inn-e2e-1', {
      strikerId: 'player-2',
      nonStrikerId: playerAId,
      bowlerId: playerBId,
      runsBatter: 0,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: true,
      dismissalType: 'BOWLED',
      dismissedPlayerId: 'player-2',
    });

    // Verify Player A (Batter) Career & Match Stats
    const statsA = await analyticsService.getPlayerCareerStats(playerAId);
    expect(statsA.batting.innings).toBe(1);
    // Runs = 4 + 6 + 0 + 0 (byes don't count for batter) + 1 = 11 runs
    expect(statsA.batting.runs).toBe(11);
    // Balls faced = 4 (legal balls faced: ball 1, ball 3, ball 4, ball 5, ball 6 -> 5 balls faced)
    expect(statsA.batting.ballsFaced).toBe(5);
    expect(statsA.batting.fours).toBe(1);
    expect(statsA.batting.sixes).toBe(1);
    expect(statsA.batting.dots).toBe(1);
    expect(statsA.batting.ones).toBe(1);
    expect(statsA.batting.notOuts).toBe(1);
    // Average: Player A is not out, so average is null
    expect(statsA.batting.average).toBeNull();
    // Strike Rate: (11 / 5) * 100 = 220.0
    expect(statsA.batting.strikeRate).toBe(220.0);

    // Verify Player B (Bowler) Career & Match Stats
    const statsB = await analyticsService.getPlayerCareerStats(playerBId);
    expect(statsB.bowling.innings).toBe(1);
    expect(statsB.bowling.legalBalls).toBe(6);
    expect(statsB.bowling.overs).toBe('1.0');
    expect(statsB.bowling.wickets).toBe(1);
    // Runs conceded: 4 (batter) + 1 (wide) + 6 (batter) + 0 + 0 (byes NOT conceded!) + 1 (batter) + 0 = 12 runs
    expect(statsB.bowling.runsConceded).toBe(12);
    expect(statsB.bowling.wides).toBe(1);
    // Economy = 12 / 1.0 = 12.0
    expect(statsB.bowling.economy).toBe(12.0);
    // Best bowling = 1/12
    expect(statsB.bowling.bestBowling).toBe('1/12');

    // Verify Player Match History
    const historyA = await analyticsService.getPlayerMatchHistory(playerAId);
    expect(historyA.length).toBe(1);
    expect(historyA[0].matchId).toBe('match-e2e-1');
    expect(historyA[0].batting?.runs).toBe(11);
    expect(historyA[0].batting?.fours).toBe(1);
    expect(historyA[0].batting?.sixes).toBe(1);
    expect(historyA[0].batting?.isOut).toBe(false);

    // Verify Tournament Statistics
    const tournStatsA = await analyticsService.getPlayerTournamentStats(playerAId, tournamentId);
    expect(tournStatsA.length).toBe(1);
    expect(tournStatsA[0].batting.runs).toBe(11);

    // Verify Leaderboards
    const allPlayers = playersService.getAllProfiles();
    const leaderboards = await analyticsService.getTournamentLeaderboards(tournamentId, allPlayers);
    expect(leaderboards.mostRuns.length).toBeGreaterThan(0);
    expect(leaderboards.mostRuns[0].playerId).toBe(playerAId);
    expect(leaderboards.mostRuns[0].primaryValue).toBe(11);

    expect(leaderboards.mostWickets.length).toBeGreaterThan(0);
    expect(leaderboards.mostWickets[0].playerId).toBe(playerBId);
    expect(leaderboards.mostWickets[0].primaryValue).toBe(1);

    // Verify Tournament History Archive
    const archive = await tournamentsService.getTournamentArchive(tournamentId);
    expect(archive.tournament.id).toBe(tournamentId);
    expect(archive.completedMatches.length).toBe(1);

    // Verify Deterministic Rebuild
    const rebuildResult = await analyticsService.rebuildAnalytics();
    expect(rebuildResult.success).toBe(true);
    expect(rebuildResult.rebuiltMatches).toBe(1);

    const statsAfterRebuildA = await analyticsService.getPlayerCareerStats(playerAId);
    expect(statsAfterRebuildA.batting.runs).toBe(11);
    expect(statsAfterRebuildA.batting.ballsFaced).toBe(5);
  });
});
