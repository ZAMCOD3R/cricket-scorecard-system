import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PlayersService } from './players.service.js';
import { JwtAuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../auth/auth.constants.js';
import { PlayerProfile, PlayerHistoryFilters } from './analytics-engine.js';

@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get()
  async findAll(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('teamId') teamId?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const pageSizeNum = pageSize ? parseInt(pageSize, 10) : 20;

    return this.playersService.findAll({
      search,
      role,
      status,
      teamId,
      page: pageNum,
      pageSize: pageSizeNum,
    });
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async create(@Body() dto: Partial<PlayerProfile>) {
    return this.playersService.create(dto);
  }

  @Post('rebuild')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async rebuildAllAnalytics() {
    return this.playersService.rebuildPlayerAnalytics();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.playersService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async update(@Param('id') id: string, @Body() patch: Partial<PlayerProfile>) {
    return this.playersService.update(id, patch);
  }

  @Post(':id/assign-team')
  async assignTeam(@Param('id') id: string, @Body('teamId') teamId: string) {
    return this.playersService.assignTeam(id, teamId);
  }

  @Get(':id/stats')
  async getStats(@Param('id') id: string) {
    return this.playersService.getStats(id);
  }

  @Get(':id/history')
  async getMatchHistory(
    @Param('id') id: string,
    @Query('tournamentId') tournamentId?: string,
    @Query('teamId') teamId?: string,
    @Query('opponentId') opponentId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string
  ) {
    const filters: PlayerHistoryFilters = {
      tournamentId,
      teamId,
      opponentId,
      dateFrom,
      dateTo,
    };
    return this.playersService.getMatchHistory(id, filters);
  }

  @Get(':id/tournaments')
  async getTournamentStats(
    @Param('id') id: string,
    @Query('tournamentId') tournamentId?: string
  ) {
    return this.playersService.getTournamentStats(id, tournamentId);
  }

  @Post(':id/rebuild')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async rebuildPlayerAnalytics(@Param('id') id: string) {
    return this.playersService.rebuildPlayerAnalytics(id);
  }
}
