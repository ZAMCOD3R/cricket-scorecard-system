import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from './config/config.module.js';
import { SupabaseModule } from './supabase/supabase.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { AcademyModule } from './academy/academy.module.js';
import { TeamsModule } from './teams/teams.module.js';
import { PlayersModule } from './players/players.module.js';
import { TournamentsModule } from './tournaments/tournaments.module.js';
import { MatchesModule } from './matches/matches.module.js';
import { InningsModule } from './innings/innings.module.js';
import { AiModule } from './ai/ai.module.js';

@Module({
  imports: [
    ConfigModule,
    SupabaseModule,
    AuthModule,
    UsersModule,
    AcademyModule,
    TeamsModule,
    PlayersModule,
    TournamentsModule,
    MatchesModule,
    InningsModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
