import { Module, forwardRef } from '@nestjs/common';
import { PlayersController } from './players.controller.js';
import { PlayersService } from './players.service.js';
import { AnalyticsService } from './analytics.service.js';
import { InningsModule } from '../innings/innings.module.js';
import { TournamentsModule } from '../tournaments/tournaments.module.js';
import { TeamsModule } from '../teams/teams.module.js';

@Module({
  imports: [InningsModule, forwardRef(() => TournamentsModule), forwardRef(() => TeamsModule)],
  controllers: [PlayersController],
  providers: [PlayersService, AnalyticsService],
  exports: [PlayersService, AnalyticsService],
})
export class PlayersModule {}