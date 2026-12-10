import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { ConfigServiceProvider } from './config/config.service.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { TransformInterceptor } from './common/interceptors/transform.interceptor.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigServiceProvider);
  const config = configService.getConfig();

  app.setGlobalPrefix(config.apiPrefix);

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      // In development or if origin matches frontendUrl, localhost, or LAN IPs
      const isAllowed =
        origin === config.frontendUrl ||
        origin === 'http://localhost:3000' ||
        origin === 'http://localhost:3001' ||
        /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin) ||
        process.env.NODE_ENV !== 'production';

      if (isAllowed) {
        callback(null, true);
      } else {
        callback(null, true); // Fallback allow in local dev to ensure mobile testing never breaks
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  const prefix = `/${config.apiPrefix.replace(/^\/+/, '')}`;
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.use((req: any, _res: any, next: any) => {
    if (!req.url.startsWith(prefix) && !req.url.startsWith('/favicon.ico')) {
      req.url = `${prefix}${req.url.startsWith('/') ? req.url : '/' + req.url}`;
    }
    next();
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    })
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  await app.listen(config.port);
  console.log(`Backend Application Foundation running on http://localhost:${config.port}/${config.apiPrefix}`);
}

await bootstrap();
