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

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('status')
  async getStatus() {
    return this.aiService.getProviderStatus();
  }

  @Post('matches/:matchId/summary')
  @HttpCode(HttpStatus.OK)
  async getMatchSummary(@Param('matchId') matchId: string) {
    return this.aiService.getMatchSummary(matchId, false);
  }

  @Get('matches/:matchId/momentum')
  async getMomentumMap(
    @Param('matchId') matchId: string,
    @Query('innings') innings?: string
  ) {
    const inningsNumber = innings ? parseInt(innings, 10) : undefined;
    return this.aiService.getMomentumMap(matchId, inningsNumber, false);
  }

  @Get('matches/:matchId/momentum/phases/:phaseId')
  async getPhaseBreakdown(
    @Param('matchId') matchId: string,
    @Param('phaseId') phaseId: string
  ) {
    return this.aiService.getPhaseBreakdown(matchId, phaseId, false);
  }

  @Post('matches/:matchId/insights')
  @HttpCode(HttpStatus.OK)
  async getPlayerInsights(
    @Param('matchId') matchId: string,
    @Body() body: PlayerInsightQueryDto
  ) {
    return this.aiService.getPlayerInsights(
      matchId,
      body.playerId,
      body.inningsNumber,
      false
    );
  }

  @Post('matches/:matchId/ask')
  @HttpCode(HttpStatus.OK)
  async askScorecard(
    @Param('matchId') matchId: string,
    @Body() body: AskQuestionDto
  ) {
    return this.aiService.askScorecard(matchId, body.question, false);
  }
}
