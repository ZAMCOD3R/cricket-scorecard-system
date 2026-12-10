import { describe, it, expect, beforeEach } from 'vitest';
import { PlayersService } from './players.service.js';
import { AnalyticsService } from './analytics.service.js';
import { InningsService } from '../innings/innings.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ConfigServiceProvider } from '../config/config.service.js';
import { ConfigService } from '@nestjs/config';

describe('PlayersService (Player Profile & Analytics Integration)', () => {
  let playersService: PlayersService;
  let analyticsService: AnalyticsService;
  let inningsService: InningsService;
  let tournamentsService: TournamentsService;
  let supabaseService: SupabaseService;

  beforeEach(() => {
    const configProvider = new ConfigServiceProvider(new ConfigService());
    supabaseService = new SupabaseService(configProvider);
    inningsService = new InningsService(supabaseService);
    tournamentsService = new TournamentsService(supabaseService);
    analyticsService = new AnalyticsService(inningsService, tournamentsService, supabaseService);
    playersService = new PlayersService(supabaseService, analyticsService);
  });

  it('should list seeded player profiles and support role filtering', async () => {
    const result = await playersService.findAll({ role: 'BATSMAN' });
    expect(result.totalItems).toBeGreaterThanOrEqual(2);
    expect(result.items.every((p) => p.role === 'BATSMAN')).toBe(true);
  });

  it('should search players by name', async () => {
    const result = await playersService.findAll({ search: 'Virat' });
    expect(result.items.length).toBe(1);
    expect(result.items[0].firstName).toBe('Virat');
    expect(result.items[0].lastName).toBe('Kohli');
  });

  it('should get player profile by ID with team affiliations', async () => {
    const player = await playersService.findOne('player-1');
    expect(player).toBeDefined();
    expect(player.firstName).toBe('Rohit');
    expect(player.jerseyNumber).toBe(45);
    expect(player.teams).toBeDefined();
    expect(player.teams?.length).toBeGreaterThan(0);
  });

  it('should throw NotFoundException for non-existent player', async () => {
    await expect(playersService.findOne('unknown-player-xyz')).rejects.toThrow(
      "Player with ID 'unknown-player-xyz' not found"
    );
  });

  it('should create and update a player profile', async () => {
    const created = await playersService.create({
      firstName: 'Shubman',
      lastName: 'Gill',
      jerseyNumber: 77,
      role: 'BATSMAN',
      battingStyle: 'Right-hand bat',
      status: 'ACTIVE',
    });

    expect(created.id).toBeDefined();
    expect(created.firstName).toBe('Shubman');

    const updated = await playersService.update(created.id, {
      jerseyNumber: 99,
    });
    expect(updated.jerseyNumber).toBe(99);
  });

  it('should compute career stats and match history for a player', async () => {
    const stats = await playersService.getStats('player-1');
    expect(stats).toBeDefined();
    expect(stats.playerId).toBe('player-1');
    expect(stats.batting).toBeDefined();
    expect(stats.bowling).toBeDefined();

    const history = await playersService.getMatchHistory('player-1');
    expect(Array.isArray(history)).toBe(true);
  });
});
