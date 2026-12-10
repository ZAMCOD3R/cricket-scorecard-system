import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { ConfigServiceProvider } from './config.service.js';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local', 'backend/.env', 'backend/.env.local'],
    }),
  ],
  providers: [ConfigServiceProvider],
  exports: [ConfigServiceProvider],
})
export class ConfigModule {}