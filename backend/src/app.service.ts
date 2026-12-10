import { Injectable } from '@nestjs/common';
import { ConfigServiceProvider } from './config/config.service.js';

@Injectable()
export class AppService {
  constructor(private readonly configService: ConfigServiceProvider) {}

  getHealth() {
    const config = this.configService.getConfig();
    return {
      status: 'ok',
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
      version: '0.1.0',
    };
  }
}
