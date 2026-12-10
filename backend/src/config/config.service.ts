import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  frontendUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  apiPrefix: string;
}

@Injectable()
export class ConfigServiceProvider implements OnModuleInit {
  private readonly logger = new Logger(ConfigServiceProvider.name);

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.validateConfig();
  }

  private validateConfig(): void {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const required = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
    ];

    const missing: string[] = [];

    for (const key of required) {
      const value = this.configService.get<string>(key);
      if (!value || value.trim() === '') {
        missing.push(key);
      }
    }

    if (missing.length > 0) {
      const msg = `Missing environment variables: ${missing.join(', ')}`;
      if (isProd) {
        throw new Error(msg);
      } else {
        this.logger.warn(`${msg} (Running in non-production mode, proceeding with fallback defaults)`);
      }
    }
  }

  getConfig(): AppConfig {
    return {
      nodeEnv: this.configService.get<string>('NODE_ENV') ?? 'development',
      port: Number(this.configService.get<number | string>('PORT') ?? 3001),
      frontendUrl: this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000',
      supabaseUrl: this.configService.get<string>('NEXT_PUBLIC_SUPABASE_URL') ?? 'https://placeholder.supabase.co',
      supabaseAnonKey: this.configService.get<string>('NEXT_PUBLIC_SUPABASE_ANON_KEY') ?? 'placeholder-anon-key',
      supabaseServiceRoleKey: this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? 'placeholder-service-role-key',
      apiPrefix: this.configService.get<string>('API_PREFIX') ?? 'api/v1',
    };
  }
}