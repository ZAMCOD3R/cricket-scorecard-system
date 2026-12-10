import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MatchesModule } from '../matches/matches.module.js';
import { InningsModule } from '../innings/innings.module.js';
import { PlayersModule } from '../players/players.module.js';
import { TournamentsModule } from '../tournaments/tournaments.module.js';
import { AiProviderOrchestrator } from './providers/ai-provider-orchestrator.js';
import { AiService } from './ai.service.js';
import { AiController } from './ai.controller.js';
import { PublicAiController } from './public-ai.controller.js';

@Module({
  imports: [
    ConfigModule,
    forwardRef(() => MatchesModule),
    InningsModule,
    forwardRef(() => PlayersModule),
    forwardRef(() => TournamentsModule),
  ],
  controllers: [AiController, PublicAiController],
  providers: [AiProviderOrchestrator, AiService],
  exports: [AiService, AiProviderOrchestrator],
})
export class AiModule {}
