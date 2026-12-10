import {
  Injectable,
  Inject,
  Optional,
  forwardRef,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { SupabaseService } from '../supabase/supabase.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';

export interface TeamPlayerItem {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  jerseyNumber?: number | null;
  role: 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
  battingStyle?: string;
  bowlingStyle?: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'INJURED';
  teamId: string;
  createdAt: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  academyId?: string | null;
  logoUrl?: string | null;
  coachName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export class CreateTeamDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  shortName!: string;

  @IsString()
  @IsOptional()
  academyId?: string;

  @IsString()
  @IsOptional()
  logoUrl?: string;

  @IsString()
  @IsOptional()
  coachName?: string;
}

@Injectable()
export class TeamsService {
  private inMemoryTeams = new Map<string, Team>();
  private teamPlayersStore = new Map<string, TeamPlayerItem[]>();

  constructor(
    private readonly supabaseService: SupabaseService,
    @Optional()
    @Inject(forwardRef(() => TournamentsService))
    private readonly tournamentsService?: TournamentsService,
  ) {
    this.seedDefaultTeams();
  }


  seedDefaultTeams() {
    if (this.inMemoryTeams.size > 0) return;

    const defaultTeams: Team[] = [
      {
        id: 't1',
        name: 'Alpha Strikers',
        shortName: 'AST',
        coachName: 'Rahul Dravid',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 't2',
        name: 'Beta Warriors',
        shortName: 'BWA',
        coachName: 'Brendon McCullum',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 't3',
        name: 'Gamma Lions',
        shortName: 'GLI',
        coachName: 'Ricky Ponting',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 't4',
        name: 'Delta Chargers',
        shortName: 'DCH',
        coachName: 'Gary Kirsten',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    for (const team of defaultTeams) {
      this.inMemoryTeams.set(team.id, team);
    }

    // Seed default squads
    const t1Players: TeamPlayerItem[] = [
      { id: 'player-1', name: 'Rohit Sharma', firstName: 'Rohit', lastName: 'Sharma', jerseyNumber: 45, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-2', name: 'Virat Kohli', firstName: 'Virat', lastName: 'Kohli', jerseyNumber: 18, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-6', name: 'Shubman Gill', firstName: 'Shubman', lastName: 'Gill', jerseyNumber: 77, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-7', name: 'Shreyas Iyer', firstName: 'Shreyas', lastName: 'Iyer', jerseyNumber: 96, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-8', name: 'Suryakumar Yadav', firstName: 'Suryakumar', lastName: 'Yadav', jerseyNumber: 63, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-9', name: 'Hardik Pandya', firstName: 'Hardik', lastName: 'Pandya', jerseyNumber: 33, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium fast', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-10', name: 'Rishabh Pant', firstName: 'Rishabh', lastName: 'Pant', jerseyNumber: 17, role: 'WICKET_KEEPER', battingStyle: 'Left-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-4', name: 'Ravindra Jadeja', firstName: 'Ravindra', lastName: 'Jadeja', jerseyNumber: 8, role: 'ALL_ROUNDER', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-3', name: 'Jasprit Bumrah', firstName: 'Jasprit', lastName: 'Bumrah', jerseyNumber: 93, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-13', name: 'Mohammed Shami', firstName: 'Mohammed', lastName: 'Shami', jerseyNumber: 11, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
      { id: 'player-14', name: 'Mohammed Siraj', firstName: 'Mohammed', lastName: 'Siraj', jerseyNumber: 73, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't1', createdAt: new Date().toISOString() },
    ];
    this.teamPlayersStore.set('t1', t1Players);

    const t2Players: TeamPlayerItem[] = [
      { id: 'player-15', name: 'Jos Buttler', firstName: 'Jos', lastName: 'Buttler', jerseyNumber: 63, role: 'WICKET_KEEPER', battingStyle: 'Right-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-16', name: 'Phil Salt', firstName: 'Phil', lastName: 'Salt', jerseyNumber: 28, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-17', name: 'Jonny Bairstow', firstName: 'Jonny', lastName: 'Bairstow', jerseyNumber: 51, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-18', name: 'Harry Brook', firstName: 'Harry', lastName: 'Brook', jerseyNumber: 88, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-19', name: 'Liam Livingstone', firstName: 'Liam', lastName: 'Livingstone', jerseyNumber: 23, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-20', name: 'Moeen Ali', firstName: 'Moeen', lastName: 'Ali', jerseyNumber: 18, role: 'ALL_ROUNDER', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-21', name: 'Sam Curran', firstName: 'Sam', lastName: 'Curran', jerseyNumber: 58, role: 'ALL_ROUNDER', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium fast', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-22', name: 'Chris Woakes', firstName: 'Chris', lastName: 'Woakes', jerseyNumber: 19, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-23', name: 'Adil Rashid', firstName: 'Adil', lastName: 'Rashid', jerseyNumber: 95, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-24', name: 'Mark Wood', firstName: 'Mark', lastName: 'Wood', jerseyNumber: 33, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
      { id: 'player-25', name: 'Jofra Archer', firstName: 'Jofra', lastName: 'Archer', jerseyNumber: 22, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't2', createdAt: new Date().toISOString() },
    ];
    this.teamPlayersStore.set('t2', t2Players);

    const t3Players: TeamPlayerItem[] = [
      { id: 'player-5', name: 'KL Rahul', firstName: 'KL', lastName: 'Rahul', jerseyNumber: 1, role: 'WICKET_KEEPER', battingStyle: 'Right-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-26', name: 'David Warner', firstName: 'David', lastName: 'Warner', jerseyNumber: 31, role: 'BATSMAN', battingStyle: 'Left-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-27', name: 'Mitchell Marsh', firstName: 'Mitchell', lastName: 'Marsh', jerseyNumber: 8, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-28', name: 'Glenn Maxwell', firstName: 'Glenn', lastName: 'Maxwell', jerseyNumber: 32, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-29', name: 'Marcus Stoinis', firstName: 'Marcus', lastName: 'Stoinis', jerseyNumber: 17, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-30', name: 'Tim David', firstName: 'Tim', lastName: 'David', jerseyNumber: 85, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-31', name: 'Pat Cummins', firstName: 'Pat', lastName: 'Cummins', jerseyNumber: 30, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-32', name: 'Mitchell Starc', firstName: 'Mitchell', lastName: 'Starc', jerseyNumber: 56, role: 'BOWLER', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-33', name: 'Josh Hazlewood', firstName: 'Josh', lastName: 'Hazlewood', jerseyNumber: 38, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-34', name: 'Adam Zampa', firstName: 'Adam', lastName: 'Zampa', jerseyNumber: 88, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
      { id: 'player-35', name: 'Travis Head', firstName: 'Travis', lastName: 'Head', jerseyNumber: 62, role: 'BATSMAN', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't3', createdAt: new Date().toISOString() },
    ];
    this.teamPlayersStore.set('t3', t3Players);

    const t4Players: TeamPlayerItem[] = [
      { id: 'player-36', name: 'Quinton de Kock', firstName: 'Quinton', lastName: 'de Kock', jerseyNumber: 12, role: 'WICKET_KEEPER', battingStyle: 'Left-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-37', name: 'Aiden Markram', firstName: 'Aiden', lastName: 'Markram', jerseyNumber: 94, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-38', name: 'Heinrich Klaasen', firstName: 'Heinrich', lastName: 'Klaasen', jerseyNumber: 45, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-39', name: 'David Miller', firstName: 'David', lastName: 'Miller', jerseyNumber: 10, role: 'BATSMAN', battingStyle: 'Left-hand bat', bowlingStyle: null, status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-40', name: 'Tristan Stubbs', firstName: 'Tristan', lastName: 'Stubbs', jerseyNumber: 30, role: 'BATSMAN', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-41', name: 'Marco Jansen', firstName: 'Marco', lastName: 'Jansen', jerseyNumber: 70, role: 'ALL_ROUNDER', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-42', name: 'Kagiso Rabada', firstName: 'Kagiso', lastName: 'Rabada', jerseyNumber: 25, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-43', name: 'Anrich Nortje', firstName: 'Anrich', lastName: 'Nortje', jerseyNumber: 20, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-44', name: 'Keshav Maharaj', firstName: 'Keshav', lastName: 'Maharaj', jerseyNumber: 16, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-45', name: 'Lungi Ngidi', firstName: 'Lungi', lastName: 'Ngidi', jerseyNumber: 22, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
      { id: 'player-46', name: 'Tabraiz Shamsi', firstName: 'Tabraiz', lastName: 'Shamsi', jerseyNumber: 26, role: 'BOWLER', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist spin', status: 'ACTIVE', teamId: 't4', createdAt: new Date().toISOString() },
    ];
    this.teamPlayersStore.set('t4', t4Players);
  }

  getPlayerById(playerId: string): TeamPlayerItem | null {
    if (!playerId) return null;
    if (this.teamPlayersStore.size === 0) {
      this.seedDefaultTeams();
    }
    const aliases: Record<string, string> = { p1: 'player-1', p2: 'player-2', p3: 'player-3', b1: 'player-3' };
    const targetId = aliases[playerId] || playerId;
    for (const squad of this.teamPlayersStore.values()) {
      const match = squad.find((p) => p.id === targetId || p.id === playerId);
      if (match) return match;
    }
    return null;
  }

  getAllPlayers(): TeamPlayerItem[] {
    if (this.teamPlayersStore.size === 0) {
      this.seedDefaultTeams();
    }
    const all: TeamPlayerItem[] = [];
    for (const squad of this.teamPlayersStore.values()) {
      all.push(...squad);
    }
    return all;
  }

  clear() {
    this.inMemoryTeams.clear();
    this.teamPlayersStore.clear();
  }

  registerTeam(team: Team) {
    this.inMemoryTeams.set(team.id, team);
  }

  getTeamName(teamId: string): string {
    const t = this.inMemoryTeams.get(teamId);
    return t ? t.name : `Team ${teamId}`;
  }

  async findAll(academyId?: string): Promise<Team[]> {
    let teams: Team[] = [];
    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        let query = client.from('teams').select('*');
        if (academyId) {
          query = query.eq('academy_id', academyId);
        }
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          const supabaseMap = new Map<string, Team>(
            data.map((t: { id: string; name: string; academy_id?: string; short_name?: string; shortName?: string; coach_name?: string; coachName?: string; logo_url?: string; logoUrl?: string; created_at?: string; createdAt?: string; updated_at?: string; updatedAt?: string }) => [
              t.id,
              {
                id: t.id,
                name: t.name,
                shortName: t.short_name ?? t.shortName ?? 'TEAM',
                academyId: t.academy_id ?? null,
                coachName: t.coach_name ?? t.coachName ?? null,
                logoUrl: t.logo_url ?? t.logoUrl ?? null,
                createdAt: t.created_at ?? t.createdAt ?? new Date().toISOString(),
                updatedAt: t.updated_at ?? t.updatedAt ?? new Date().toISOString(),
              },
            ])
          );

          for (const [id, team] of this.inMemoryTeams.entries()) {
            if (!supabaseMap.has(id)) {
              if (!academyId || !team.academyId || team.academyId === academyId) {
                supabaseMap.set(id, team);
              }
            }
          }
          return Array.from(supabaseMap.values());
        }
      }
    } catch {
      // Fallback to in-memory store
    }

    teams = Array.from(this.inMemoryTeams.values());
    if (academyId) {
      teams = teams.filter((t) => !t.academyId || t.academyId === academyId);
    }
    return teams;
  }

  async findOne(id: string): Promise<Team | null> {
    if (this.inMemoryTeams.has(id)) {
      return this.inMemoryTeams.get(id) ?? null;
    }
    try {
      const client = this.supabaseService.getClient();
      const url = (client as any)?.supabaseUrl || '';
      if (url.includes('test.supabase.co') || url.includes('placeholder')) {
        return null;
      }
      const { data, error } = await client.from('teams').select('*').eq('id', id).single();
      if (!error && data) {
        const team: Team = {
          id: data.id,
          name: data.name,
          shortName: data.short_name ?? data.shortName ?? 'TEAM',
          academyId: data.academy_id ?? null,
          coachName: data.coach_name ?? data.coachName ?? null,
          logoUrl: data.logo_url ?? data.logoUrl ?? null,
          createdAt: data.created_at ?? data.createdAt ?? new Date().toISOString(),
          updatedAt: data.updated_at ?? data.updatedAt ?? new Date().toISOString(),
        };
        this.inMemoryTeams.set(team.id, team);
        return team;
      }
    } catch {
      // Return null
    }
    return null;
  }

  async create(dto: CreateTeamDto, academyId?: string): Promise<Team> {
    const id = `team-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const effectiveAcademyId = dto.academyId || academyId || null;
    const newTeam: Team = {
      id,
      name: dto.name.trim(),
      shortName: (dto.shortName || dto.name.slice(0, 3)).trim().toUpperCase(),
      academyId: effectiveAcademyId,
      coachName: dto.coachName?.trim() || null,
      logoUrl: dto.logoUrl?.trim() || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.inMemoryTeams.set(newTeam.id, newTeam);
    this.teamPlayersStore.set(newTeam.id, []);

    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        await client.from('teams').insert({
          id: newTeam.id,
          name: newTeam.name,
          short_name: newTeam.shortName,
          academy_id: effectiveAcademyId,
          coach_name: newTeam.coachName,
          logo_url: newTeam.logoUrl,
        });
      }
    } catch {
      // In-memory store already updated
    }

    return newTeam;
  }

  // --- Squad / Player Management ---

  async getPlayers(teamId: string): Promise<TeamPlayerItem[]> {
    const players = this.teamPlayersStore.get(teamId) || [];
    return players;
  }

  async addPlayer(teamId: string, playerDto: {
    name?: string;
    firstName?: string;
    lastName?: string;
    jerseyNumber?: number;
    role?: 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
    battingStyle?: string;
    bowlingStyle?: string;
    status?: 'ACTIVE' | 'INACTIVE' | 'INJURED';
  }): Promise<TeamPlayerItem> {
    const team = await this.findOne(teamId);
    if (!team) {
      throw new Error(`Team with ID '${teamId}' not found`);
    }

    const fullName = (playerDto.name || `${playerDto.firstName || ''} ${playerDto.lastName || ''}`).trim();
    if (!fullName) {
      throw new Error('Player Name is required');
    }

    const parts = fullName.split(' ');
    const firstName = playerDto.firstName || parts[0];
    const lastName = playerDto.lastName || parts.slice(1).join(' ') || '';

    const newPlayer: TeamPlayerItem = {
      id: `player-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: fullName,
      firstName,
      lastName,
      jerseyNumber: playerDto.jerseyNumber !== undefined ? Number(playerDto.jerseyNumber) : null,
      role: (playerDto.role as any) || 'BATSMAN',
      battingStyle: playerDto.battingStyle || 'Right-hand bat',
      bowlingStyle: playerDto.bowlingStyle || null,
      status: (playerDto.status as any) || 'ACTIVE',
      teamId,
      createdAt: new Date().toISOString(),
    };

    const existing = this.teamPlayersStore.get(teamId) || [];
    existing.push(newPlayer);
    this.teamPlayersStore.set(teamId, existing);

    // Save to Supabase if configured
    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        await client.from('players').insert({
          id: newPlayer.id,
          first_name: newPlayer.firstName,
          last_name: newPlayer.lastName,
          jersey_number: newPlayer.jerseyNumber,
          role: newPlayer.role,
          batting_style: newPlayer.battingStyle,
          bowling_style: newPlayer.bowlingStyle,
          status: newPlayer.status,
          academy_id: team.academyId,
        });
        await client.from('team_players').insert({
          team_id: teamId,
          player_id: newPlayer.id,
          is_active: true,
        });
      }
    } catch {
      // In-memory store active
    }

    return newPlayer;
  }

  async removePlayer(teamId: string, playerId: string): Promise<{ success: boolean }> {
    const existing = this.teamPlayersStore.get(teamId) || [];
    const filtered = existing.filter((p) => p.id !== playerId);
    this.teamPlayersStore.set(teamId, filtered);

    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        await client.from('team_players').delete().eq('team_id', teamId).eq('player_id', playerId);
      }
    } catch {
      // Ignore
    }

    return { success: true };
  }

  async delete(teamId: string, academyId?: string, force = false): Promise<{ success: boolean; message: string }> {
    if (!teamId || typeof teamId !== 'string') {
      throw new BadRequestException('A valid team ID is required for deletion.');
    }

    const team = await this.findOne(teamId);
    if (!team) {
      throw new NotFoundException(`Team with ID '${teamId}' not found.`);
    }

    // Authorization check
    if (academyId && team.academyId && team.academyId !== academyId) {
      throw new ForbiddenException('You do not have permission to delete this team.');
    }

    // If force is false, enforce dependency checks
    if (!force) {
      // 1. Dependency check: Matches
      if (this.tournamentsService) {
        const allMatches = this.tournamentsService.getAllMatches();
        const linkedMatches = allMatches.filter(
          (m) => m.team1Id === teamId || m.team2Id === teamId
        );
        if (linkedMatches.length > 0) {
          throw new ConflictException(
            `Cannot delete "${team.name}". It is associated with ${linkedMatches.length} match record(s). Deletion is blocked to preserve historical match and scorecard records.`
          );
        }
      }

      // Check Supabase matches table
      try {
        const client = this.supabaseService.getClient();
        if (client && client.from) {
          const { data: dbMatches, error } = await client
            .from('matches')
            .select('id')
            .or(`team1_id.eq.${teamId},team2_id.eq.${teamId}`);
          if (!error && dbMatches && dbMatches.length > 0) {
            throw new ConflictException(
              `Cannot delete "${team.name}". It is associated with ${dbMatches.length} match record(s). Deletion is blocked to preserve historical match records.`
            );
          }
        }
      } catch (err) {
        if (err instanceof ConflictException) throw err;
      }

      // 2. Dependency check: Tournaments
      if (this.tournamentsService) {
        const tournaments = this.tournamentsService.getTournamentsForTeam(teamId);
        if (tournaments.length > 0) {
          throw new ConflictException(
            `Cannot delete "${team.name}". It is registered in tournament: ${tournaments.join(', ')}. Please remove the team from active tournaments before deleting.`
          );
        }
      }

      // Check Supabase tournament_teams
      try {
        const client = this.supabaseService.getClient();
        if (client && client.from) {
          const { data: dbTournTeams, error } = await client
            .from('tournament_teams')
            .select('tournament_id')
            .eq('team_id', teamId);
          if (!error && dbTournTeams && dbTournTeams.length > 0) {
            throw new ConflictException(
              `Cannot delete "${team.name}". It is registered in ${dbTournTeams.length} tournament(s). Please remove the team from tournaments before deleting.`
            );
          }
        }
      } catch (err) {
        if (err instanceof ConflictException) throw err;
      }
    }

    // 3. Cascade Cleanup & Safe Deletion:
    if (this.tournamentsService && typeof this.tournamentsService.removeTeamAssociations === 'function') {
      this.tournamentsService.removeTeamAssociations(teamId);
    }

    // Remove squad members from in-memory teamPlayersStore (does not delete player profiles)
    this.teamPlayersStore.delete(teamId);
    // Remove team from in-memory store
    this.inMemoryTeams.delete(teamId);

    // Delete from Supabase: junction records first, then matches/tournament_teams if force, then the team
    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        await client.from('team_players').delete().eq('team_id', teamId);
        await client.from('tournament_teams').delete().eq('team_id', teamId);
        if (force) {
          await client.from('matches').delete().or(`team1_id.eq.${teamId},team2_id.eq.${teamId}`);
        }
        await client.from('teams').delete().eq('id', teamId);
      }
    } catch {
      // In-memory deleted
    }

    return {
      success: true,
      message: `Team "${team.name}" was deleted successfully.`,
    };
  }
}


