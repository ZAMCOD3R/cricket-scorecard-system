import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TeamsService } from './teams.service.js';
import { NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';

describe('TeamsService - Safe Team Deletion', () => {
  let teamsService: TeamsService;
  let mockSupabaseService: any;
  let mockTournamentsService: any;

  beforeEach(() => {
    mockSupabaseService = {
      getClient: vi.fn().mockReturnValue(null),
    };

    mockTournamentsService = {
      getAllMatches: vi.fn().mockReturnValue([]),
      getTournamentsForTeam: vi.fn().mockReturnValue([]),
    };

    teamsService = new TeamsService(mockSupabaseService, mockTournamentsService);
  });

  it('should throw BadRequestException if teamId is empty', async () => {
    await expect(teamsService.delete('')).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException if team does not exist', async () => {
    await expect(teamsService.delete('non-existent-team-id')).rejects.toThrow(NotFoundException);
  });

  it('should throw ForbiddenException if academyId does not match team.academyId', async () => {
    const team = await teamsService.create(
      { name: 'Custom Squad', shortName: 'CSQ', academyId: 'academy-1' },
      'academy-1'
    );

    await expect(teamsService.delete(team.id, 'academy-other')).rejects.toThrow(ForbiddenException);
  });

  it('should successfully delete a team with no dependencies', async () => {
    const team = await teamsService.create(
      { name: 'Disposable XI', shortName: 'DXI' },
      'academy-1'
    );

    // Add a player to the team
    await teamsService.addPlayer(team.id, {
      name: 'Test Player',
      role: 'BATSMAN',
    });

    const squadBefore = await teamsService.getPlayers(team.id);
    expect(squadBefore.length).toBe(1);

    const result = await teamsService.delete(team.id, 'academy-1');
    expect(result.success).toBe(true);
    expect(result.message).toContain('Disposable XI');

    // Verify team is removed
    const teamAfter = await teamsService.findOne(team.id);
    expect(teamAfter).toBeNull();

    // Verify team squad is cleared
    const squadAfter = await teamsService.getPlayers(team.id);
    expect(squadAfter.length).toBe(0);
  });

  it('should throw ConflictException and block deletion when team is linked to matches', async () => {
    const team = await teamsService.create({ name: 'Protected Warriors', shortName: 'PWA' });

    mockTournamentsService.getAllMatches.mockReturnValue([
      {
        matchId: 'match-999',
        team1Id: team.id,
        team2Id: 't2',
        status: 'COMPLETED',
      },
    ]);

    await expect(teamsService.delete(team.id)).rejects.toThrow(ConflictException);

    // Verify team still exists
    const teamAfter = await teamsService.findOne(team.id);
    expect(teamAfter).not.toBeNull();
  });

  it('should throw ConflictException and block deletion when team is registered in a tournament', async () => {
    const team = await teamsService.create({ name: 'Tournament Tigers', shortName: 'TTI' });

    mockTournamentsService.getTournamentsForTeam.mockReturnValue(['National Premier League 2026']);

    await expect(teamsService.delete(team.id)).rejects.toThrow(ConflictException);

    // Verify team still exists
    const teamAfter = await teamsService.findOne(team.id);
    expect(teamAfter).not.toBeNull();
  });

  it('should successfully delete a team and cascade removal when force=true', async () => {
    mockTournamentsService.removeTeamAssociations = vi.fn();
    const team = await teamsService.create({ name: 'Force Delete Team', shortName: 'FDT' });

    mockTournamentsService.getAllMatches.mockReturnValue([
      {
        matchId: 'match-100',
        team1Id: team.id,
        team2Id: 't2',
        status: 'COMPLETED',
      },
    ]);

    const result = await teamsService.delete(team.id, undefined, true);
    expect(result.success).toBe(true);
    expect(mockTournamentsService.removeTeamAssociations).toHaveBeenCalledWith(team.id);

    // Verify team is removed from store
    const teamAfter = await teamsService.findOne(team.id);
    expect(teamAfter).toBeNull();
  });
});
