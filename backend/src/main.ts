import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { assertRequiredConfig } from './config/configuration';
import { loadEnvFile } from './config/load-env';

async function bootstrap() {
  loadEnvFile();
  assertRequiredConfig();

  const app = await NestFactory.create(AppModule, {
    // No request logging: URLs and bodies could reveal who is reporting.
    logger: ['error', 'warn', 'log'],
  });

  app.setGlobalPrefix('api');
  app.use(
    helmet({
      // The API serves JSON and file downloads only.
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim());
  app.enableCors({
    origin: origins,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Reference-Code'],
    exposedHeaders: ['Content-Disposition'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.enableShutdownHooks();

  const port = parseInt(process.env.PORT ?? '4000', 10);
  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/api`, 'Bootstrap');
}

void bootstrap();
