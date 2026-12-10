import { Controller, Get, Post, Patch, Param, Query, Body, HttpCode, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { MatchesService, MatchFilterDto } from './matches.service.js';
import { JwtAuthGuard } from '../auth/auth.guard.js';

@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  async findAll(
    @Query('matchId') matchId?: string,
    @Query('matchNumber') matchNumber?: string,
    @Query('tournamentId') tournamentId?: string,
    @Query('teamId') teamId?: string,
    @Query('playerId') playerId?: string,
    @Query('venue') venue?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    const filters: MatchFilterDto = {
      matchId,
      matchNumber: matchNumber ? parseInt(matchNumber, 10) : undefined,
      tournamentId,
      teamId,
      playerId,
      venue,
      dateFrom,
      dateTo,
      status,
      search,
      page: page ? parseInt(page, 10) : 1,
      pageSize: pageSize ? parseInt(pageSize, 10) : 20,
    };

    return this.matchesService.findAll(filters);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async createMatch(
    @Body() dto: {
      tournamentId?: string | null;
      team1Id: string;
      team2Id: string;
      oversPerInnings?: number;
      venue?: string;
      matchDate?: string;
    },
    @Req() req: { user?: { academyId?: string } }
  ) {
    return this.matchesService.createMatch(dto, req.user?.academyId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.matchesService.findOne(id);
  }

  @Patch(':id/setup')
  @UseGuards(JwtAuthGuard)
  async updateMatchSetup(
    @Param('id') id: string,
    @Body() dto: { oversPerInnings?: number; venue?: string; matchDate?: string; scorerName?: string }
  ) {
    return this.matchesService.updateMatchSetup(id, dto);
  }

  @Post(':id/toss')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async recordToss(
    @Param('id') id: string,
    @Body() dto: { tossWinnerId: string; decision?: string }
  ) {
    return this.matchesService.recordToss(id, dto);
  }

  @Post(':id/playing-xi')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async setPlayingXI(
    @Param('id') id: string,
    @Body() dto: {
      team1PlayerIds: string[];
      team1CaptainId?: string | null;
      team1WkId?: string | null;
      team2PlayerIds: string[];
      team2CaptainId?: string | null;
      team2WkId?: string | null;
    }
  ) {
    return this.matchesService.setPlayingXI(id, dto);
  }

  @Post(':id/start-innings')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async startMatchInnings(
    @Param('id') id: string,
    @Body() dto: { strikerId: string; nonStrikerId: string; bowlerId: string; inningsNumber?: number }
  ) {
    return this.matchesService.startMatchInnings(id, dto);
  }

  @Patch(':id/pom')
  @UseGuards(JwtAuthGuard)
  async setPlayerOfTheMatch(
    @Param('id') id: string,
    @Body() dto: { playerId: string }
  ) {
    return this.matchesService.setPlayerOfTheMatch(id, dto.playerId);
  }

  @Post(':id/complete-innings')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async completeInnings(
    @Param('id') id: string,
    @Body() dto?: { inningsNumber?: number }
  ) {
    return this.matchesService.completeInnings(id, dto?.inningsNumber);
  }

  @Post(':id/finalize')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async finalizeMatch(@Param('id') id: string) {
    return this.matchesService.finalizeMatch(id);
  }

  @Get(':id/scorecard')
  async getScorecard(@Param('id') id: string) {
    return this.matchesService.getScorecard(id);
  }
}

