import { Injectable, Logger } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { ConfigServiceProvider } from '../config/config.service.js';

@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private client: SupabaseClient | null = null;
  private adminClient: SupabaseClient | null = null;

  constructor(private readonly configService: ConfigServiceProvider) {}

  getClient(): SupabaseClient {
    if (!this.client) {
      const config = this.configService.getConfig();
      this.client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
    }
    return this.client;
  }

  getAdminClient(): SupabaseClient {
    if (!this.adminClient) {
      const config = this.configService.getConfig();
      this.adminClient = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
    }
    return this.adminClient;
  }

  isConfigured(): boolean {
    const config = this.configService.getConfig();
    return (
      !!config.supabaseUrl &&
      !config.supabaseUrl.includes('placeholder') &&
      !config.supabaseUrl.includes('your-project') &&
      !!config.supabaseAnonKey &&
      !config.supabaseAnonKey.includes('placeholder')
    );
  }
}
