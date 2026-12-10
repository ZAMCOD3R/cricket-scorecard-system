import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AiService } from './ai.service.js';
import { AskQuestionDto, PlayerInsightQueryDto } from './dto/ai.dtos.js';

@Controller('public/matches')
export class PublicAiController {
  constructor(private readonly aiService: AiService) {}

  @Get(':publicToken/momentum')
  async getPublicMomentumMap(
    @Param('publicToken') publicToken: string,
    @Query('innings') innings?: string
  ) {
    const inningsNumber = innings ? parseInt(innings, 10) : undefined;
    return this.aiService.getMomentumMap(publicToken, inningsNumber, true);
  }

  @Get(':publicToken/momentum/phases/:phaseId')
  async getPublicPhaseBreakdown(
    @Param('publicToken') publicToken: string,
    @Param('phaseId') phaseId: string
  ) {
    return this.aiService.getPhaseBreakdown(publicToken, phaseId, true);
  }

  @Post(':publicToken/summary')
  @HttpCode(HttpStatus.OK)
  async getPublicMatchSummary(@Param('publicToken') publicToken: string) {
    return this.aiService.getMatchSummary(publicToken, true);
  }

  @Post(':publicToken/insights')
  @HttpCode(HttpStatus.OK)
  async getPublicPlayerInsights(
    @Param('publicToken') publicToken: string,
    @Body() body: PlayerInsightQueryDto
  ) {
    return this.aiService.getPlayerInsights(
      publicToken,
      body.playerId,
      body.inningsNumber,
      true
    );
  }

  @Post(':publicToken/ask')
  @HttpCode(HttpStatus.OK)
  async askPublicScorecard(
    @Param('publicToken') publicToken: string,
    @Body() body: AskQuestionDto
  ) {
    return this.aiService.askScorecard(publicToken, body.question, true);
  }
}
