import { describe, it, expect, beforeEach } from 'vitest';
import { TournamentsService } from './tournaments.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { CreateTournamentDto } from './dto/tournament-dtos.js';

describe('TournamentsService (Phase 1C Engine Integration)', () => {
  let service: TournamentsService;

  beforeEach(() => {
    const mockSupabaseService = {
      getClient: () => ({
        from: () => ({
          insert: () => Promise.resolve({ data: null, error: null }),
          select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
        }),
      }),
    } as unknown as SupabaseService;

    service = new TournamentsService(mockSupabaseService);
  });

  it('creates tournament with valid configuration', async () => {
    const dto: CreateTournamentDto = {
      name: 'Premier T20 Cup',
      description: 'Annual Academy Championship',
      format: 'LEAGUE',
      maxTeams: 8,
      oversPerInnings: 20,
      venue: 'Main Stadium',
      winPoints: 2,
      qualificationCount: 4,
    };

    const tournament = await service.create(dto);

    expect(tournament.id).toBeDefined();
    expect(tournament.name).toBe('Premier T20 Cup');
    expect(tournament.maxTeams).toBe(8);
    expect(tournament.status).toBe('UPCOMING');
    expect(tournament.pointsConfig.winPoints).toBe(2);
  });

  it('enforces registration constraints (duplicate registration & team limits)', async () => {
    const tournament = await service.create({ name: 'Mini Cup', maxTeams: 4 });

    await service.registerTeam(tournament.id, { teamId: 't1' });

    // Duplicate registration should throw ConflictException
    await expect(service.registerTeam(tournament.id, { teamId: 't1' })).rejects.toThrow(
      "Team 't1' is already registered in this tournament"
    );

    await service.registerTeam(tournament.id, { teamId: 't2' });
    await service.registerTeam(tournament.id, { teamId: 't3' });
    await service.registerTeam(tournament.id, { teamId: 't4' });

    // 5th registration should fail maxTeams constraint
    await expect(service.registerTeam(tournament.id, { teamId: 't5' })).rejects.toThrow(
      'Tournament team capacity reached (max 4 teams)'
    );
  });

  it('requires at least 2 teams for fixture generation', async () => {
    const tournament = await service.create({ name: 'League 2026', maxTeams: 8 });

    await service.registerTeam(tournament.id, { teamId: 't1' });

    await expect(service.generateFixtures(tournament.id)).rejects.toThrow(
      'At least 2 registered teams are required to generate league fixtures'
    );

    // With 2 teams, fixture generation succeeds
    await service.registerTeam(tournament.id, { teamId: 't2' });
    const fixtures = await service.generateFixtures(tournament.id);
    expect(fixtures.length).toBeGreaterThan(0);
  });

  it('processes match results idempotently without double-counting points', async () => {
    const tournament = await service.create({ name: 'Cup 2026', maxTeams: 4 });
    await service.registerTeam(tournament.id, { teamId: 't1' });
    await service.registerTeam(tournament.id, { teamId: 't2' });
    await service.registerTeam(tournament.id, { teamId: 't3' });
    await service.registerTeam(tournament.id, { teamId: 't4' });

    const fixtures = await service.generateFixtures(tournament.id);
    const m1 = fixtures[0];

    // Process result 1st time
    await service.processMatchResult(tournament.id, m1.matchId, {
      winnerId: 't1',
      resultType: 'WIN_RUNS',
      winMargin: '20 runs',
      team1Innings: { teamId: 't1', runs: 160, legalBallsFaced: 120, wickets: 4, isAllOut: false },
      team2Innings: { teamId: 't2', runs: 140, legalBallsFaced: 120, wickets: 8, isAllOut: false },
    });

    const standings1 = await service.getStandings(tournament.id);
    const t1Standing = standings1.find((s) => s.teamId === 't1')!;
    expect(t1Standing.points).toBe(2);
    expect(t1Standing.played).toBe(1);

    // Process SAME result 2nd time (Idempotent check)
    await service.processMatchResult(tournament.id, m1.matchId, {
      winnerId: 't1',
      resultType: 'WIN_RUNS',
      winMargin: '20 runs',
      team1Innings: { teamId: 't1', runs: 160, legalBallsFaced: 120, wickets: 4, isAllOut: false },
      team2Innings: { teamId: 't2', runs: 140, legalBallsFaced: 120, wickets: 8, isAllOut: false },
    });

    const standings2 = await service.getStandings(tournament.id);
    const t1Standing2 = standings2.find((s) => s.teamId === 't1')!;
    expect(t1Standing2.points).toBe(2); // Points must NOT double to 4
    expect(t1Standing2.played).toBe(1); // Played must NOT double to 2
  });

  it('runs End-to-End 8-Team Tournament Scenario: League -> Standings -> Top 4 -> Semis -> Final -> Champion', async () => {
    // 1. Create Tournament
    const tournament = await service.create({
      name: 'Super 8 Championship',
      maxTeams: 8,
      qualificationCount: 4,
    });

    // 2. Register 8 Teams
    const teamIds = ['team-1', 'team-2', 'team-3', 'team-4', 'team-5', 'team-6', 'team-7', 'team-8'];
    for (let i = 0; i < teamIds.length; i++) {
      service.registerTeamName(teamIds[i], `Team ${i + 1}`);
      await service.registerTeam(tournament.id, { teamId: teamIds[i] });
    }

    // 3. Generate League Fixtures
    const fixtures = await service.generateFixtures(tournament.id);
    expect(fixtures).toHaveLength(28); // 8 * 7 / 2 = 28 league matches

    // 4. Simulate league match results deterministically: team-1, team-2, team-3, team-4 win their matches
    for (const match of fixtures) {
      // Determine winner: lower team number wins
      const t1Num = parseInt(match.team1Id.replace('team-', ''), 10);
      const t2Num = parseInt(match.team2Id.replace('team-', ''), 10);
      const winnerId = t1Num < t2Num ? match.team1Id : match.team2Id;

      await service.processMatchResult(tournament.id, match.matchId, {
        winnerId,
        resultType: 'WIN_RUNS',
        winMargin: '10 runs',
        team1Innings: { teamId: match.team1Id, runs: 150, legalBallsFaced: 120, wickets: 5, isAllOut: false },
        team2Innings: { teamId: match.team2Id, runs: 140, legalBallsFaced: 120, wickets: 6, isAllOut: false },
      });
    }

    // 5. Verify Standings & Top 4 Qualification
    const standings = await service.getStandings(tournament.id);
    expect(standings).toHaveLength(8);
    expect(standings[0].teamId).toBe('team-1'); // Won all 7 matches

    const qualification = await service.getQualification(tournament.id);
    expect(qualification).toHaveLength(4);
    expect(qualification.map((q) => q.teamId)).toEqual(['team-1', 'team-2', 'team-3', 'team-4']);

    // 6. Generate Knockout Bracket (Semi Final 1: 1 vs 4, Semi Final 2: 2 vs 3)
    const bracket = await service.generateKnockoutBracket(tournament.id);
    expect(bracket.semiFinal1.team1Id).toBe('team-1');
    expect(bracket.semiFinal1.team2Id).toBe('team-4');
    expect(bracket.semiFinal2.team1Id).toBe('team-2');
    expect(bracket.semiFinal2.team2Id).toBe('team-3');

    // 7. Simulate Semi Finals completion: team-1 beats team-4, team-2 beats team-3
    await service.processMatchResult(tournament.id, bracket.semiFinal1.matchId!, {
      winnerId: 'team-1',
      resultType: 'WIN_RUNS',
      winMargin: '25 runs',
    });

    await service.processMatchResult(tournament.id, bracket.semiFinal2.matchId!, {
      winnerId: 'team-2',
      resultType: 'WIN_WICKETS',
      winMargin: '4 wickets',
    });

    // 8. Check updated bracket -> Final match generated (team-1 vs team-2)
    const bracketWithFinal = await service.getKnockoutBracket(tournament.id);
    expect(bracketWithFinal.final).toBeDefined();
    expect(bracketWithFinal.final?.team1Id).toBe('team-1');
    expect(bracketWithFinal.final?.team2Id).toBe('team-2');

    // 9. Simulate Final Match: team-1 beats team-2 to become Champion
    await service.processMatchResult(tournament.id, bracketWithFinal.final!.matchId!, {
      winnerId: 'team-1',
      resultType: 'WIN_RUNS',
      winMargin: '15 runs',
    });

    // 10. Verify Tournament Completion & Champion
    const finalTournament = await service.findOne(tournament.id);
    expect(finalTournament.status).toBe('COMPLETED');
    expect(finalTournament.championTeamId).toBe('team-1');

    const finalBracket = await service.getKnockoutBracket(tournament.id);
    expect(finalBracket.championId).toBe('team-1');
  });
});
