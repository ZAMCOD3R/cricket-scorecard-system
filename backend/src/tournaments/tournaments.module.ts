import { Module, forwardRef } from '@nestjs/common';
import { TournamentsController } from './tournaments.controller.js';
import { TournamentsService } from './tournaments.service.js';
import { PlayersModule } from '../players/players.module.js';

@Module({
  imports: [forwardRef(() => PlayersModule)],
  controllers: [TournamentsController],
  providers: [TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}
