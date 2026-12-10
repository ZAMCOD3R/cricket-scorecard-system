import { Controller, Get, Param } from '@nestjs/common';
import { MatchesService } from './matches.service.js';

@Controller('public/matches')
export class PublicMatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  async getPublicMatches() {
    return this.matchesService.findAll();
  }

  @Get(':publicToken')
  async getPublicScoreboard(@Param('publicToken') publicToken: string) {
    return this.matchesService.getPublicScoreboard(publicToken);
  }
}
