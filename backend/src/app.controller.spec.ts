import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigServiceProvider } from './config/config.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const mockConfigService = {
      getConfig: () => ({
        nodeEnv: 'test',
        port: 3001,
        frontendUrl: 'http://localhost:3000',
        supabaseUrl: 'https://placeholder.supabase.co',
        supabaseAnonKey: 'placeholder',
        supabaseServiceRoleKey: 'placeholder',
        apiPrefix: 'api/v1',
      }),
    };

    const appService = new AppService(mockConfigService as any);
    appController = new AppController(appService);
  });

  describe('health', () => {
    it('should return status ok', () => {
      const result = appController.getHealth();
      expect(result.status).toBe('ok');
      expect(result.environment).toBe('test');
      expect(result.timestamp).toBeDefined();
    });
  });
});
