import { Module, forwardRef } from '@nestjs/common';
import { TeamsController } from './teams.controller.js';
import { TeamsService } from './teams.service.js';
import { TournamentsModule } from '../tournaments/tournaments.module.js';

@Module({
  imports: [forwardRef(() => TournamentsModule)],
  controllers: [TeamsController],
  providers: [TeamsService],
  exports: [TeamsService],
})
export class TeamsModule {}