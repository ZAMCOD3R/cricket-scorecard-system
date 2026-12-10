import { Module, forwardRef } from '@nestjs/common';
import { MatchesController } from './matches.controller.js';
import { PublicMatchesController } from './public-matches.controller.js';
import { MatchesService } from './matches.service.js';
import { TournamentsModule } from '../tournaments/tournaments.module.js';
import { InningsModule } from '../innings/innings.module.js';
import { PlayersModule } from '../players/players.module.js';
import { TeamsModule } from '../teams/teams.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    forwardRef(() => TournamentsModule),
    InningsModule,
    forwardRef(() => PlayersModule),
    TeamsModule,
    AuthModule,
  ],
  controllers: [MatchesController, PublicMatchesController],
  providers: [MatchesService],
  exports: [MatchesService],
})
export class MatchesModule {}
