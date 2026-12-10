import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '../config/config.module.js';
import { SupabaseService } from './supabase.service.js';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [SupabaseService],
  exports: [SupabaseService],
})
export class SupabaseModule {}
