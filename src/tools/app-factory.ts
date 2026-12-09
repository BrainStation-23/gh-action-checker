/**
 * Builds the real Nest application on a SQLite database file (no server, no Docker).
 * Shared by the test helper (test/support/create-test-app.ts) and the OpenAPI export.
 */
import { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import { Clock } from '../common/clock';
import { AppConfig, loadAppConfig } from '../config/app-config';
import { PrismaService } from '../database/prisma.service';
import { createClientForFile, fileUrl } from './sqlite-database';

/** Safe placeholders for environments with no real settings. Not secrets. */
export const FAKE_ENV = {
  JWT_SECRET: 'fake-secret-for-tests-and-export-only-0123456789',
  LOGIN_RATE_LIMIT: '1000',
};

export interface AppFactoryOptions {
  /** Path of the SQLite file the app should use. */
  databaseFile: string;
  env?: Record<string, string>;
  clock?: Clock;
  /** Extra controllers (for example a probe route in a test). */
  controllers?: Type<unknown>[];
}

export async function buildAppOnSqlite(
  options: AppFactoryOptions,
): Promise<NestExpressApplication> {
  const config = loadAppConfig({
    ...FAKE_ENV,
    DATABASE_URL: fileUrl(options.databaseFile),
    ...options.env,
  });
  let builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(AppConfig)
    .useValue(config)
    .overrideProvider(PrismaService)
    .useValue(new PrismaService(createClientForFile(options.databaseFile)));
  if (options.clock) builder = builder.overrideProvider(Clock).useValue(options.clock);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  return app;
}
