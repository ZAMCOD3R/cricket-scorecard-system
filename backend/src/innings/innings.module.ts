import { Module, forwardRef } from '@nestjs/common';
import { InningsController } from './innings.controller.js';
import { InningsService } from './innings.service.js';
import { PlayersModule } from '../players/players.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [forwardRef(() => PlayersModule), AuthModule],
  controllers: [InningsController],
  providers: [InningsService],
  exports: [InningsService],
})
export class InningsModule {}
