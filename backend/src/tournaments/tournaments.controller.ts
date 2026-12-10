import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { TournamentsService } from './tournaments.service.js';
import { PlayersService } from '../players/players.service.js';
import { AnalyticsService } from '../players/analytics.service.js';
import {
  CreateTournamentDto,
  UpdateTournamentDto,
  RegisterTeamDto,
  AssignMatchMetadataDto,
  ProcessMatchResultDto,
} from './dto/tournament-dtos.js';

@Controller('tournaments')
export class TournamentsController {
  constructor(
    private readonly tournamentsService: TournamentsService,
    private readonly playersService: PlayersService,
    private readonly analyticsService: AnalyticsService
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateTournamentDto) {
    return this.tournamentsService.create(dto);
  }

  @Get()
  async findAll() {
    return this.tournamentsService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.tournamentsService.findOne(id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateTournamentDto) {
    return this.tournamentsService.update(id, dto);
  }

  @Post(':id/teams')
  @HttpCode(HttpStatus.CREATED)
  async registerTeam(@Param('id') id: string, @Body() dto: RegisterTeamDto) {
    return this.tournamentsService.registerTeam(id, dto);
  }

  @Get(':id/teams')
  async getRegisteredTeams(@Param('id') id: string) {
    return this.tournamentsService.getRegisteredTeams(id);
  }

  @Post(':id/fixtures')
  @HttpCode(HttpStatus.CREATED)
  async generateFixtures(@Param('id') id: string) {
    return this.tournamentsService.generateFixtures(id);
  }

  @Get(':id/fixtures')
  async getFixtures(@Param('id') id: string) {
    return this.tournamentsService.getFixtures(id);
  }

  @Patch(':id/fixtures/:matchId')
  async updateFixtureMetadata(
    @Param('id') id: string,
    @Param('matchId') matchId: string,
    @Body() dto: AssignMatchMetadataDto
  ) {
    return this.tournamentsService.updateFixtureMetadata(id, matchId, dto);
  }

  @Post(':id/process-match-result/:matchId')
  async processMatchResult(
    @Param('id') id: string,
    @Param('matchId') matchId: string,
    @Body() dto: ProcessMatchResultDto
  ) {
    return this.tournamentsService.processMatchResult(id, matchId, dto);
  }

  @Get(':id/standings')
  async getStandings(@Param('id') id: string) {
    return this.tournamentsService.getStandings(id);
  }

  @Post(':id/standings/rebuild')
  async rebuildStandings(@Param('id') id: string) {
    return this.tournamentsService.rebuildStandings(id);
  }

  @Get(':id/qualification')
  async getQualification(@Param('id') id: string) {
    return this.tournamentsService.getQualification(id);
  }

  @Post(':id/knockout')
  @HttpCode(HttpStatus.CREATED)
  async generateKnockoutBracket(@Param('id') id: string) {
    return this.tournamentsService.generateKnockoutBracket(id);
  }

  @Get(':id/knockout')
  async getKnockoutBracket(@Param('id') id: string) {
    return this.tournamentsService.getKnockoutBracket(id);
  }

  @Get(':id/player-stats')
  async getTournamentPlayerStats(@Param('id') id: string) {
    const players = this.playersService.getAllProfiles();
    const leaderboards = await this.analyticsService.getTournamentLeaderboards(id, players);
    return {
      tournamentId: id,
      leaderboards,
      playersCount: players.length,
    };
  }

  @Get(':id/leaderboards')
  async getTournamentLeaderboards(@Param('id') id: string) {
    const players = this.playersService.getAllProfiles();
    return this.analyticsService.getTournamentLeaderboards(id, players);
  }

  @Get(':id/history')
  async getTournamentHistory(@Param('id') id: string) {
    return this.tournamentsService.getTournamentArchive(id);
  }
}
