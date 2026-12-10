import { Controller, Get, Post, Delete, Body, Param, Query } from '@nestjs/common';
import { TeamsService, CreateTeamDto } from './teams.service.js';

@Controller('teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get()
  async findAll(@Query('academyId') academyId?: string) {
    return this.teamsService.findAll(academyId);
  }

  @Post()
  async create(@Body() createTeamDto: CreateTeamDto, @Query('academyId') academyId?: string) {
    return this.teamsService.create(createTeamDto, academyId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.teamsService.findOne(id);
  }

  @Get(':id/players')
  async getPlayers(@Param('id') id: string) {
    return this.teamsService.getPlayers(id);
  }

  @Post(':id/players')
  async addPlayer(@Param('id') id: string, @Body() playerDto: any) {
    return this.teamsService.addPlayer(id, playerDto);
  }

  @Delete(':id/players/:playerId')
  async removePlayer(@Param('id') id: string, @Param('playerId') playerId: string) {
    return this.teamsService.removePlayer(id, playerId);
  }

  @Delete(':id')
  async delete(
    @Param('id') id: string,
    @Query('academyId') academyId?: string,
    @Query('force') force?: string,
  ) {
    const isForce = force !== 'false';
    return this.teamsService.delete(id, academyId, isForce);
  }
}


