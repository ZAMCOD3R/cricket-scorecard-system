import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
import {
  TournamentConfig,
  TournamentStanding,
  CompletedMatchResult,
  GeneratedFixture,
  QualificationSeed,
  KnockoutBracket,
} from './tournament.types.js';
import { generateLeagueFixtures } from './fixture-generator.js';
import { calculateTournamentStandings } from './standings-engine.js';
import { extractQualifiedTeams, generateKnockoutSemiFinals, buildKnockoutStatus } from './knockout-engine.js';
import {
  CreateTournamentDto,
  UpdateTournamentDto,
  RegisterTeamDto,
  AssignMatchMetadataDto,
  ProcessMatchResultDto,
} from './dto/tournament-dtos.js';

@Injectable()
export class TournamentsService {
  private tournamentsStore = new Map<string, TournamentConfig>();
  private registeredTeamsStore = new Map<string, Set<string>>(); // tournamentId -> Set of teamIds
  private matchesStore = new Map<string, CompletedMatchResult[]>(); // tournamentId -> matches
  private standingsStore = new Map<string, TournamentStanding[]>(); // tournamentId -> standings
  private teamNamesStore = new Map<string, string>(); // teamId -> name

  constructor(private readonly supabaseService: SupabaseService) {}

  /**
   * Helper to seed/get mock teams if not populated
   */
  registerTeamName(teamId: string, name: string) {
    this.teamNamesStore.set(teamId, name);
  }

  addTournament(tournament: TournamentConfig) {
    this.tournamentsStore.set(tournament.id, tournament);
    if (!this.registeredTeamsStore.has(tournament.id)) {
      this.registeredTeamsStore.set(tournament.id, new Set<string>());
    }
    if (!this.matchesStore.has(tournament.id)) {
      this.matchesStore.set(tournament.id, []);
    }
    if (!this.standingsStore.has(tournament.id)) {
      this.standingsStore.set(tournament.id, []);
    }
  }

  async create(dto: CreateTournamentDto): Promise<TournamentConfig> {
    const id = `tourn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const tournament: TournamentConfig = {
      id,
      name: dto.name,
      description: dto.description,
      format: dto.format || 'LEAGUE',
      maxTeams: dto.maxTeams || 16,
      oversPerInnings: dto.oversPerInnings || 20,
      status: 'UPCOMING',
      stage: 'LEAGUE',
      startDate: dto.startDate,
      endDate: dto.endDate,
      venue: dto.venue,
      pointsConfig: {
        winPoints: dto.winPoints ?? 2,
        lossPoints: dto.lossPoints ?? 0,
        tiePoints: dto.tiePoints ?? 1,
        noResultPoints: dto.noResultPoints ?? 1,
      },
      qualificationCount: dto.qualificationCount ?? 4,
      championTeamId: null,
    };

    this.tournamentsStore.set(id, tournament);
    this.registeredTeamsStore.set(id, new Set<string>());
    this.matchesStore.set(id, []);
    this.standingsStore.set(id, []);

    // Try persisting to Supabase if client is available
    const client = this.supabaseService.getClient();
    if (client && client.from) {
      await client.from('tournaments').insert({
        id,
        academy_id: '00000000-0000-0000-0000-000000000001',
        name: tournament.name,
        description: tournament.description,
        format: tournament.format,
        max_teams: tournament.maxTeams,
        overs_per_innings: tournament.oversPerInnings,
        status: tournament.status,
        venue: tournament.venue,
        start_date: tournament.startDate,
        end_date: tournament.endDate,
        win_points: tournament.pointsConfig.winPoints,
        loss_points: tournament.pointsConfig.lossPoints,
        tie_points: tournament.pointsConfig.tiePoints,
        no_result_points: tournament.pointsConfig.noResultPoints,
        qualification_count: tournament.qualificationCount,
      });
    }

    return tournament;
  }

  async findAll(): Promise<TournamentConfig[]> {
    return Array.from(this.tournamentsStore.values());
  }

  async findOne(id: string): Promise<TournamentConfig> {
    const tournament = this.tournamentsStore.get(id);
    if (!tournament) {
      throw new NotFoundException(`Tournament with ID '${id}' not found`);
    }
    return tournament;
  }

  async update(id: string, dto: UpdateTournamentDto): Promise<TournamentConfig> {
    const tournament = await this.findOne(id);
    const updated: TournamentConfig = {
      ...tournament,
      ...(dto.name && { name: dto.name }),
      ...(dto.description && { description: dto.description }),
      ...(dto.oversPerInnings && { oversPerInnings: dto.oversPerInnings }),
      ...(dto.venue && { venue: dto.venue }),
      ...(dto.qualificationCount && { qualificationCount: dto.qualificationCount }),
    };

    this.tournamentsStore.set(id, updated);
    return updated;
  }

  async registerTeam(tournamentId: string, dto: RegisterTeamDto): Promise<{ tournamentId: string; teamId: string; totalTeams: number }> {
    const tournament = await this.findOne(tournamentId);

    if (tournament.status === 'COMPLETED') {
      throw new BadRequestException('Cannot register teams for a completed tournament');
    }

    const teamSet = this.registeredTeamsStore.get(tournamentId) || new Set<string>();

    if (teamSet.has(dto.teamId)) {
      throw new ConflictException(`Team '${dto.teamId}' is already registered in this tournament`);
    }

    if (teamSet.size >= tournament.maxTeams) {
      throw new BadRequestException(`Tournament team capacity reached (max ${tournament.maxTeams} teams)`);
    }

    teamSet.add(dto.teamId);
    this.registeredTeamsStore.set(tournamentId, teamSet);

    // Update standings placeholder
    const teamIds = Array.from(teamSet);
    const standings = calculateTournamentStandings(
      tournamentId,
      teamIds,
      this.matchesStore.get(tournamentId) || [],
      tournament.pointsConfig,
      Object.fromEntries(this.teamNamesStore)
    );
    this.standingsStore.set(tournamentId, standings);

    return { tournamentId, teamId: dto.teamId, totalTeams: teamSet.size };
  }

  async getRegisteredTeams(tournamentId: string): Promise<{ teamId: string; name: string }[]> {
    await this.findOne(tournamentId);
    const teamSet = this.registeredTeamsStore.get(tournamentId) || new Set<string>();
    return Array.from(teamSet).map((teamId) => ({
      teamId,
      name: this.teamNamesStore.get(teamId) || `Team ${teamId.slice(0, 8)}`,
    }));
  }

  async generateFixtures(tournamentId: string): Promise<CompletedMatchResult[]> {
    const tournament = await this.findOne(tournamentId);
    const teamSet = this.registeredTeamsStore.get(tournamentId) || new Set<string>();
    const teamIds = Array.from(teamSet);

    if (teamIds.length < 2) {
      throw new BadRequestException(`At least 2 registered teams are required to generate league fixtures (currently ${teamIds.length})`);
    }

    const grounds = tournament.venue ? [tournament.venue] : [];
    const generated = generateLeagueFixtures(teamIds, {
      oversPerInnings: tournament.oversPerInnings,
      grounds,
    });

    const matches: CompletedMatchResult[] = generated.map((f) => ({
      matchId: `match-${tournamentId}-${f.matchNumber}`,
      tournamentId,
      stage: 'LEAGUE',
      matchNumber: f.matchNumber,
      team1Id: f.team1Id,
      team2Id: f.team2Id,
      status: 'UPCOMING',
      oversPerInnings: tournament.oversPerInnings,
    }));

    this.matchesStore.set(tournamentId, matches);

    // Update tournament status to ONGOING if draft/upcoming
    if (tournament.status === 'UPCOMING' || tournament.status === 'DRAFT') {
      tournament.status = 'ONGOING';
      this.tournamentsStore.set(tournamentId, tournament);
    }

    // Initialize clean standings
    const standings = calculateTournamentStandings(
      tournamentId,
      teamIds,
      matches,
      tournament.pointsConfig,
      Object.fromEntries(this.teamNamesStore)
    );
    this.standingsStore.set(tournamentId, standings);

    return matches;
  }

  async getFixtures(tournamentId: string): Promise<CompletedMatchResult[]> {
    await this.findOne(tournamentId);
    return this.matchesStore.get(tournamentId) || [];
  }

  async updateFixtureMetadata(
    tournamentId: string,
    matchId: string,
    dto: AssignMatchMetadataDto
  ): Promise<CompletedMatchResult> {
    const matches = this.matchesStore.get(tournamentId) || [];
    const matchIndex = matches.findIndex((m) => m.matchId === matchId);

    if (matchIndex === -1) {
      throw new NotFoundException(`Match with ID '${matchId}' not found in tournament '${tournamentId}'`);
    }

    const updated: CompletedMatchResult = {
      ...matches[matchIndex],
      ...(dto.venue && { venue: dto.venue }),
    };

    matches[matchIndex] = updated;
    this.matchesStore.set(tournamentId, matches);
    return updated;
  }

  async processMatchResult(
    tournamentId: string,
    matchId: string,
    dto: ProcessMatchResultDto
  ): Promise<{ match: CompletedMatchResult; standings: TournamentStanding[] }> {
    const tournament = await this.findOne(tournamentId);
    const matches = this.matchesStore.get(tournamentId) || [];
    const matchIndex = matches.findIndex((m) => m.matchId === matchId);

    if (matchIndex === -1) {
      throw new NotFoundException(`Match '${matchId}' not found in tournament '${tournamentId}'`);
    }

    const updatedMatch: CompletedMatchResult = {
      ...matches[matchIndex],
      status: 'COMPLETED',
      winnerId: dto.winnerId || null,
      resultType: dto.resultType,
      winMargin: dto.winMargin || null,
      team1Innings: dto.team1Innings || matches[matchIndex].team1Innings,
      team2Innings: dto.team2Innings || matches[matchIndex].team2Innings,
    };

    matches[matchIndex] = updatedMatch;
    this.matchesStore.set(tournamentId, matches);

    // Rebuild standings deterministically (Idempotent)
    const standings = await this.rebuildStandings(tournamentId);

    // If final match of knockout completed, identify champion and complete tournament
    if (updatedMatch.stage === 'FINAL' && updatedMatch.winnerId) {
      tournament.championTeamId = updatedMatch.winnerId;
      tournament.status = 'COMPLETED';
      tournament.stage = 'COMPLETED';
      this.tournamentsStore.set(tournamentId, tournament);
    }

    return { match: updatedMatch, standings };
  }

  async getStandings(tournamentId: string): Promise<TournamentStanding[]> {
    await this.findOne(tournamentId);
    if (!this.standingsStore.has(tournamentId)) {
      await this.rebuildStandings(tournamentId);
    }
    return this.standingsStore.get(tournamentId) || [];
  }

  async rebuildStandings(tournamentId: string): Promise<TournamentStanding[]> {
    const tournament = await this.findOne(tournamentId);
    const teamSet = this.registeredTeamsStore.get(tournamentId) || new Set<string>();
    const teamIds = Array.from(teamSet);
    const matches = this.matchesStore.get(tournamentId) || [];

    const standings = calculateTournamentStandings(
      tournamentId,
      teamIds,
      matches,
      tournament.pointsConfig,
      Object.fromEntries(this.teamNamesStore)
    );

    this.standingsStore.set(tournamentId, standings);
    return standings;
  }

  async getQualification(tournamentId: string): Promise<QualificationSeed[]> {
    const tournament = await this.findOne(tournamentId);
    const standings = await this.getStandings(tournamentId);

    if (standings.length < tournament.qualificationCount) {
      throw new BadRequestException(`Insufficient registered teams for qualification (required ${tournament.qualificationCount})`);
    }

    return extractQualifiedTeams(standings, tournament.qualificationCount);
  }

  async generateKnockoutBracket(tournamentId: string): Promise<KnockoutBracket> {
    const tournament = await this.findOne(tournamentId);
    const seeds = await this.getQualification(tournamentId);

    const matches = this.matchesStore.get(tournamentId) || [];
    const maxLeagueMatchNumber = matches.reduce((max, m) => Math.max(max, m.matchNumber || 0), 0);
    const startMatchNumber = maxLeagueMatchNumber + 1;

    const { semiFinal1, semiFinal2 } = generateKnockoutSemiFinals(seeds, startMatchNumber, tournament.venue);

    const sf1Match: CompletedMatchResult = {
      matchId: `match-${tournamentId}-sf1`,
      tournamentId,
      stage: 'SEMI_FINAL',
      matchNumber: semiFinal1.matchNumber,
      team1Id: semiFinal1.team1Id,
      team2Id: semiFinal1.team2Id,
      status: 'UPCOMING',
      oversPerInnings: tournament.oversPerInnings,
      venue: semiFinal1.venue,
    };

    const sf2Match: CompletedMatchResult = {
      matchId: `match-${tournamentId}-sf2`,
      tournamentId,
      stage: 'SEMI_FINAL',
      matchNumber: semiFinal2.matchNumber,
      team1Id: semiFinal2.team1Id,
      team2Id: semiFinal2.team2Id,
      status: 'UPCOMING',
      oversPerInnings: tournament.oversPerInnings,
      venue: semiFinal2.venue,
    };

    if (!matches.some((m) => m.matchId === sf1Match.matchId)) {
      matches.push(sf1Match);
    }
    if (!matches.some((m) => m.matchId === sf2Match.matchId)) {
      matches.push(sf2Match);
    }

    this.matchesStore.set(tournamentId, matches);
    tournament.stage = 'KNOCKOUT';
    this.tournamentsStore.set(tournamentId, tournament);

    const sf1Fixture: GeneratedFixture & { matchId?: string } = {
      matchNumber: sf1Match.matchNumber,
      team1Id: sf1Match.team1Id,
      team2Id: sf1Match.team2Id,
      stage: sf1Match.stage,
      venue: sf1Match.venue,
      matchId: sf1Match.matchId,
    };

    const sf2Fixture: GeneratedFixture & { matchId?: string } = {
      matchNumber: sf2Match.matchNumber,
      team1Id: sf2Match.team1Id,
      team2Id: sf2Match.team2Id,
      stage: sf2Match.stage,
      venue: sf2Match.venue,
      matchId: sf2Match.matchId,
    };

    return buildKnockoutStatus(sf1Fixture, sf2Fixture, matches);
  }

  async getKnockoutBracket(tournamentId: string): Promise<KnockoutBracket> {
    const tournament = await this.findOne(tournamentId);
    const matches = this.matchesStore.get(tournamentId) || [];
    const sf1 = matches.find((m) => m.stage === 'SEMI_FINAL' && m.matchId?.includes('sf1'));
    const sf2 = matches.find((m) => m.stage === 'SEMI_FINAL' && m.matchId?.includes('sf2'));

    if (!sf1 || !sf2) {
      return this.generateKnockoutBracket(tournamentId);
    }

    const sf1WinnerId = sf1.winnerId;
    const sf2WinnerId = sf2.winnerId;

    if (sf1WinnerId && sf2WinnerId) {
      let finalMatch = matches.find((m) => m.stage === 'FINAL');
      if (!finalMatch) {
        const finalMatchNumber = Math.max(sf1.matchNumber || 0, sf2.matchNumber || 0) + 1;
        finalMatch = {
          matchId: `match-${tournamentId}-final`,
          tournamentId,
          stage: 'FINAL',
          matchNumber: finalMatchNumber,
          team1Id: sf1WinnerId,
          team2Id: sf2WinnerId,
          status: 'UPCOMING',
          oversPerInnings: tournament.oversPerInnings,
          venue: tournament.venue,
        };
        matches.push(finalMatch);
        this.matchesStore.set(tournamentId, matches);
      }
    }

    const sf1Fixture: GeneratedFixture & { matchId?: string } = {
      matchNumber: sf1.matchNumber,
      team1Id: sf1.team1Id,
      team2Id: sf1.team2Id,
      stage: sf1.stage,
      venue: sf1.venue,
      matchId: sf1.matchId,
    };

    const sf2Fixture: GeneratedFixture & { matchId?: string } = {
      matchNumber: sf2.matchNumber,
      team1Id: sf2.team1Id,
      team2Id: sf2.team2Id,
      stage: sf2.stage,
      venue: sf2.venue,
      matchId: sf2.matchId,
    };

    return buildKnockoutStatus(sf1Fixture, sf2Fixture, matches);
  }

  getAllMatches(): CompletedMatchResult[] {
    const all: CompletedMatchResult[] = [];
    for (const matches of this.matchesStore.values()) {
      all.push(...matches);
    }
    return all;
  }

  getTournamentsForTeam(teamId: string): string[] {
    const tournamentNames: string[] = [];
    for (const [tournamentId, teams] of this.registeredTeamsStore.entries()) {
      if (teams.has(teamId)) {
        const config = this.tournamentsStore.get(tournamentId);
        tournamentNames.push(config?.name || tournamentId);
      }
    }
    return tournamentNames;
  }

  removeTeamAssociations(teamId: string): void {
    // 1. Remove from all registeredTeamsStore sets
    for (const [, teams] of this.registeredTeamsStore.entries()) {
      if (teams.has(teamId)) {
        teams.delete(teamId);
      }
    }

    // 2. Remove all matches involving this team
    for (const [key, matches] of this.matchesStore.entries()) {
      const filtered = matches.filter((m) => m.team1Id !== teamId && m.team2Id !== teamId);
      this.matchesStore.set(key, filtered);
    }

    // 3. Remove from team names store
    this.teamNamesStore.delete(teamId);
  }

  getMatchById(matchId: string): CompletedMatchResult | undefined {
    for (const matches of this.matchesStore.values()) {
      const found = matches.find((m) => m.matchId === matchId);
      if (found) return found;
    }
    return undefined;
  }

  addMatch(tournamentId: string | null | undefined, match: CompletedMatchResult): void {
    const key = tournamentId || '__standalone__';
    const matches = this.matchesStore.get(key) || [];
    const existingIndex = matches.findIndex((m) => m.matchId === match.matchId);
    if (existingIndex >= 0) {
      matches[existingIndex] = match;
    } else {
      matches.push(match);
    }
    this.matchesStore.set(key, matches);
  }

  getMatchesByTournamentId(tournamentId: string): CompletedMatchResult[] {
    return this.matchesStore.get(tournamentId) || [];
  }

  getTeamName(teamId: string): string {
    return this.teamNamesStore.get(teamId) || `Team ${teamId.slice(0, 8)}`;
  }

  getTournamentName(tournamentId?: string | null): string {
    if (!tournamentId) return 'Standalone Match';
    const t = this.tournamentsStore.get(tournamentId);
    return t ? t.name : `Tournament ${tournamentId.slice(0, 8)}`;
  }

  async getTournamentArchive(tournamentId: string) {
    const tournament = await this.findOne(tournamentId);
    const standings = await this.getStandings(tournamentId);
    const matches = this.matchesStore.get(tournamentId) || [];
    const completedMatches = matches.filter((m) => m.status === 'COMPLETED');
    const teams = await this.getRegisteredTeams(tournamentId);

    const championName = tournament.championTeamId
      ? this.getTeamName(tournament.championTeamId)
      : null;

    return {
      tournament: {
        id: tournament.id,
        name: tournament.name,
        description: tournament.description,
        format: tournament.format,
        status: tournament.status,
        stage: tournament.stage,
        startDate: tournament.startDate,
        endDate: tournament.endDate,
        venue: tournament.venue,
        oversPerInnings: tournament.oversPerInnings,
      },
      teams,
      completedMatches,
      standings,
      champion: tournament.championTeamId
        ? {
            teamId: tournament.championTeamId,
            name: championName,
          }
        : null,
    };
  }
}
