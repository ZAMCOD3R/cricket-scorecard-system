import { Injectable, NotFoundException, Logger, Inject, forwardRef, Optional } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AnalyticsService } from './analytics.service.js';
import { TeamsService } from '../teams/teams.service.js';
import {
  PlayerProfile,
  CareerAnalytics,
  PlayerMatchPerformance,
  PlayerHistoryFilters,
  BattingAnalyticsSummary,
  BowlingAnalyticsSummary,
} from './analytics-engine.js';

@Injectable()
export class PlayersService {
  private readonly logger = new Logger(PlayersService.name);
  private inMemoryPlayers = new Map<string, PlayerProfile>();

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly analyticsService: AnalyticsService,
    @Optional()
    @Inject(forwardRef(() => TeamsService))
    private readonly teamsService?: TeamsService
  ) {
    this.ensureStore();
  }

  private ensureStore(): Map<string, PlayerProfile> {
    if (!this.inMemoryPlayers) {
      this.inMemoryPlayers = new Map<string, PlayerProfile>();
    }
    if (this.inMemoryPlayers.size === 0) {
      this.seedDefaultPlayers();
    }
    return this.inMemoryPlayers;
  }

  clear() {
    this.ensureStore().clear();
  }

  registerPlayer(player: PlayerProfile) {
    this.ensureStore().set(player.id, player);
  }

  seedDefaultPlayers() {
    if (!this.inMemoryPlayers) {
      this.inMemoryPlayers = new Map<string, PlayerProfile>();
    }
    if (this.inMemoryPlayers.size > 0) {
      return;
    }

    const initialPlayers: PlayerProfile[] = [
      {
        id: 'player-1',
        academyId: '00000000-0000-0000-0000-000000000001',
        firstName: 'Rohit',
        lastName: 'Sharma',
        jerseyNumber: 45,
        role: 'BATSMAN',
        battingStyle: 'Right-hand bat',
        bowlingStyle: 'Right-arm offbreak',
        status: 'ACTIVE',
        nationality: 'Indian',
        profileImageUrl: null,
        teams: [
          { id: 't1', name: 'Alpha Strikers', isActive: true },
        ],
      },
      {
        id: 'player-2',
        academyId: '00000000-0000-0000-0000-000000000001',
        firstName: 'Virat',
        lastName: 'Kohli',
        jerseyNumber: 18,
        role: 'BATSMAN',
        battingStyle: 'Right-hand bat',
        bowlingStyle: 'Right-arm medium',
        status: 'ACTIVE',
        nationality: 'Indian',
        profileImageUrl: null,
        teams: [
          { id: 't1', name: 'Alpha Strikers', isActive: true },
        ],
      },
      {
        id: 'player-3',
        academyId: '00000000-0000-0000-0000-000000000001',
        firstName: 'Jasprit',
        lastName: 'Bumrah',
        jerseyNumber: 93,
        role: 'BOWLER',
        battingStyle: 'Right-hand bat',
        bowlingStyle: 'Right-arm fast',
        status: 'ACTIVE',
        nationality: 'Indian',
        profileImageUrl: null,
        teams: [
          { id: 't2', name: 'Beta Warriors', isActive: true },
        ],
      },
      {
        id: 'player-4',
        academyId: '00000000-0000-0000-0000-000000000001',
        firstName: 'Ravindra',
        lastName: 'Jadeja',
        jerseyNumber: 8,
        role: 'ALL_ROUNDER',
        battingStyle: 'Left-hand bat',
        bowlingStyle: 'Slow left-arm orthodox',
        status: 'ACTIVE',
        nationality: 'Indian',
        profileImageUrl: null,
        teams: [
          { id: 't2', name: 'Beta Warriors', isActive: true },
        ],
      },
      {
        id: 'player-5',
        academyId: '00000000-0000-0000-0000-000000000001',
        firstName: 'KL',
        lastName: 'Rahul',
        jerseyNumber: 1,
        role: 'WICKET_KEEPER',
        battingStyle: 'Right-hand bat',
        bowlingStyle: null,
        status: 'ACTIVE',
        nationality: 'Indian',
        profileImageUrl: null,
        teams: [
          { id: 't3', name: 'Gamma Lions', isActive: true },
        ],
      },
    ];

    for (const p of initialPlayers) {
      this.inMemoryPlayers.set(p.id, p);
    }
  }

  resolvePlayerName(playerId: string | null | undefined): string {
    if (!playerId) return 'Player';
    const aliases: Record<string, string> = { p1: 'player-1', p2: 'player-2', p3: 'player-3', b1: 'player-3' };
    const targetId = aliases[playerId] || playerId;

    const store = this.ensureStore();
    // 1. Direct match in inMemoryPlayers
    const player = store.get(targetId);
    if (player) {
      return `${player.firstName} ${player.lastName}`.trim();
    }

    // 2. Lookup in teamsService squads
    if (this.teamsService) {
      const teamPlayer = this.teamsService.getPlayerById(targetId);
      if (teamPlayer) {
        const profile: PlayerProfile = {
          id: teamPlayer.id,
          firstName: teamPlayer.firstName,
          lastName: teamPlayer.lastName,
          jerseyNumber: teamPlayer.jerseyNumber,
          role: teamPlayer.role,
          battingStyle: teamPlayer.battingStyle || null,
          bowlingStyle: teamPlayer.bowlingStyle || null,
          status: teamPlayer.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
          nationality: 'Indian',
          profileImageUrl: null,
          teams: [{ id: teamPlayer.teamId, name: '', isActive: true }],
        };
        store.set(profile.id, profile);
        return `${teamPlayer.firstName} ${teamPlayer.lastName}`.trim();
      }
    }

    // 3. Fallback: If string is already a formatted full name, return it
    if (targetId.includes(' ') && !targetId.startsWith('player-') && !targetId.startsWith('team-')) {
      return targetId;
    }

    // 4. Clean human-readable fallback for unresolved player IDs
    const cleanId = targetId.replace(/^player-/, 'P-');
    return `Player ${cleanId}`;
  }

  async findAll(query?: {
    search?: string;
    role?: string;
    status?: string;
    teamId?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: PlayerProfile[]; totalItems: number; page: number; pageSize: number; totalPages: number }> {
    let list = Array.from(this.inMemoryPlayers.values());

    // Try fetching from Supabase if configured and not in test environment
    const isSupabaseConfigured =
      process.env.NODE_ENV !== 'test' &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

    if (isSupabaseConfigured) {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        try {
          const { data, error } = await client.from('players').select('*');
          if (!error && data && data.length > 0) {
            for (const row of data) {
              const mapped: PlayerProfile = {
                id: row.id,
                academyId: row.academy_id,
                firstName: row.first_name,
                lastName: row.last_name,
                jerseyNumber: row.jersey_number,
                role: row.role || 'ALL_ROUNDER',
                battingStyle: row.batting_style,
                bowlingStyle: row.bowling_style,
                status: row.status || 'ACTIVE',
                nationality: row.nationality,
                profileImageUrl: row.profile_image_url,
                teams: [],
              };
              this.inMemoryPlayers.set(mapped.id, mapped);
            }
            list = Array.from(this.inMemoryPlayers.values());
          }
        } catch {
          // Fallback to in-memory store
        }
      }
    }

    // Ensure all players have valid team names populated
    if (this.teamsService) {
      for (const p of list) {
        if (p.teams && p.teams.length > 0) {
          for (const t of p.teams) {
            if (!t.name || t.name === '') {
              t.name = this.teamsService.getTeamName(t.id);
            }
          }
        }
      }
    }

    if (query) {
      if (query.search) {
        const term = query.search.toLowerCase().trim();
        list = list.filter(
          (p) =>
            p.firstName.toLowerCase().includes(term) ||
            p.lastName.toLowerCase().includes(term) ||
            `${p.firstName} ${p.lastName}`.toLowerCase().includes(term)
        );
      }
      if (query.role) {
        list = list.filter((p) => p.role.toUpperCase() === query.role?.toUpperCase());
      }
      if (query.status) {
        list = list.filter((p) => p.status.toUpperCase() === query.status?.toUpperCase());
      }
      if (query.teamId) {
        list = list.filter((p) => p.teams?.some((t) => t.id === query.teamId));
      }
    }

    const totalItems = list.length;
    const page = Math.max(1, query?.page || 1);
    const pageSize = Math.max(1, Math.min(100, query?.pageSize || 20));
    const totalPages = Math.ceil(totalItems / pageSize) || 1;

    const startIndex = (page - 1) * pageSize;
    const paginatedItems = list.slice(startIndex, startIndex + pageSize);

    return {
      items: paginatedItems,
      totalItems,
      page,
      pageSize,
      totalPages,
    };
  }

  async findOne(id: string): Promise<PlayerProfile> {
    const aliases: Record<string, string> = { p1: 'player-1', p2: 'player-2', b1: 'player-3' };
    const targetId = aliases[id] || id;
    let player = this.inMemoryPlayers.get(targetId);

    if (!player) {
      const isSupabaseConfigured =
        process.env.NODE_ENV !== 'test' &&
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

      if (isSupabaseConfigured) {
        const client = this.supabaseService.getClient();
        if (client && client.from) {
          try {
            const { data, error } = await client.from('players').select('*').eq('id', id).single();
            if (!error && data) {
              player = {
                id: data.id,
                academyId: data.academy_id,
                firstName: data.first_name,
                lastName: data.last_name,
                jerseyNumber: data.jersey_number,
                role: data.role || 'ALL_ROUNDER',
                battingStyle: data.batting_style,
                bowlingStyle: data.bowling_style,
                status: data.status || 'ACTIVE',
                nationality: data.nationality,
                profileImageUrl: data.profile_image_url,
                teams: [],
              };
              this.inMemoryPlayers.set(player.id, player);
            }
          } catch {
            // Ignore
          }
        }
      }
    }

    if (!player) {
      throw new NotFoundException(`Player with ID '${id}' not found`);
    }

    return player;
  }

  async create(dto: Partial<PlayerProfile>): Promise<PlayerProfile> {
    const id = dto.id || `player-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const created: PlayerProfile = {
      id,
      academyId: dto.academyId || '00000000-0000-0000-0000-000000000001',
      firstName: dto.firstName || 'New',
      lastName: dto.lastName || 'Player',
      jerseyNumber: dto.jerseyNumber ?? null,
      role: dto.role || 'ALL_ROUNDER',
      battingStyle: dto.battingStyle ?? 'Right-hand bat',
      bowlingStyle: dto.bowlingStyle ?? null,
      status: dto.status || 'ACTIVE',
      nationality: dto.nationality ?? 'Indian',
      profileImageUrl: dto.profileImageUrl ?? null,
      teams: dto.teams || [],
    };

    this.inMemoryPlayers.set(id, created);
    return created;
  }

  async update(id: string, patch: Partial<PlayerProfile>): Promise<PlayerProfile> {
    const existing = await this.findOne(id);
    const updated: PlayerProfile = {
      ...existing,
      ...patch,
      id: existing.id,
    };
    this.inMemoryPlayers.set(id, updated);
    return updated;
  }

  async assignTeam(playerId: string, teamId: string): Promise<PlayerProfile> {
    const player = await this.findOne(playerId);
    let teamName = `Team ${teamId}`;
    if (this.teamsService) {
      teamName = this.teamsService.getTeamName(teamId);
      // Also register into team squad in teamsService
      try {
        await this.teamsService.addPlayer(teamId, {
          name: `${player.firstName} ${player.lastName}`.trim(),
          firstName: player.firstName,
          lastName: player.lastName,
          jerseyNumber: player.jerseyNumber ?? undefined,
          role: player.role,
          battingStyle: player.battingStyle ?? undefined,
          bowlingStyle: player.bowlingStyle ?? undefined,
        });
      } catch {
        // Already in squad or in-memory updated
      }
    }

    player.teams = [{ id: teamId, name: teamName, isActive: true }];
    this.inMemoryPlayers.set(player.id, player);

    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        await client.from('team_players').delete().eq('player_id', player.id);
        await client.from('team_players').insert({
          team_id: teamId,
          player_id: player.id,
          jersey_number: player.jerseyNumber,
        });
      }
    } catch {
      // In-memory assignment
    }

    return player;
  }

  async getStats(playerId: string): Promise<CareerAnalytics> {
    await this.findOne(playerId);
    return this.analyticsService.getPlayerCareerStats(playerId);
  }

  async getMatchHistory(
    playerId: string,
    filters: PlayerHistoryFilters = {}
  ): Promise<PlayerMatchPerformance[]> {
    await this.findOne(playerId);
    return this.analyticsService.getPlayerMatchHistory(playerId, filters);
  }

  async getTournamentStats(
    playerId: string,
    tournamentId?: string
  ): Promise<{ tournamentId: string; tournamentName: string; batting: BattingAnalyticsSummary; bowling: BowlingAnalyticsSummary }[]> {
    await this.findOne(playerId);
    return this.analyticsService.getPlayerTournamentStats(playerId, tournamentId);
  }

  async rebuildPlayerAnalytics(playerId?: string) {
    if (playerId) {
      await this.findOne(playerId);
    }
    return this.analyticsService.rebuildAnalytics();
  }

  getAllProfiles(): PlayerProfile[] {
    const store = this.ensureStore();
    if (this.teamsService) {
      const teamPlayers = this.teamsService.getAllPlayers();
      for (const tp of teamPlayers) {
        if (!store.has(tp.id)) {
          store.set(tp.id, {
            id: tp.id,
            firstName: tp.firstName,
            lastName: tp.lastName,
            jerseyNumber: tp.jerseyNumber,
            role: tp.role,
            battingStyle: tp.battingStyle || null,
            bowlingStyle: tp.bowlingStyle || null,
            status: tp.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
            nationality: 'Indian',
            profileImageUrl: null,
            teams: [{ id: tp.teamId, name: '', isActive: true }],
          });
        }
      }
    }
    return Array.from(store.values());
  }
}
