import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';
import request from 'supertest';
import { Clock } from '../../src/common/clock';
import { DEV_SEED_PASSWORD } from '../../src/seed/seed-data';
import { PrismaService } from '../../src/database/prisma.service';
import { buildAppOnSqlite } from '../../src/tools/app-factory';
import { copyDatabase, createTempDir, removeTempDir } from '../../src/tools/sqlite-database';
import { TEST_NOW, templateFile } from './template';

/** A clock tests can move: `clock.set('2026-12-31T17:59:59Z')` (an instant) or `clock.advanceDays(1)`. */
export class ControllableClock extends Clock {
  constructor(
    timeZone: string,
    private current: Date,
  ) {
    super(timeZone);
  }

  override now(): Date {
    return new Date(this.current);
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }
}

export interface TestApp {
  app: NestExpressApplication;
  /** Supertest agent: `testApp.http.get('/api/v1/me')`. */
  http: ReturnType<typeof request>;
  clock: ControllableClock;
  prisma: PrismaService;
  /** Signs in and returns the JWT. Defaults to the shared dev seed password. */
  login(email: string, password?: string): Promise<string>;
  /** Value for the Authorization header: `.set('Authorization', await testApp.bearer(email))`. */
  bearer(email: string): Promise<string>;
  close(): Promise<void>;
}

export interface CreateTestAppOptions {
  /** Starting instant of the clock. Default: 2026-12-09 10:00 in Dhaka. */
  now?: Date | string;
  /** Environment overrides, for example `{ WEEKEND_DAYS: 'SAT,SUN', LOGIN_RATE_LIMIT: '3' }`. */
  env?: Record<string, string>;
  /** Extra controllers, for example a probe route to test a guard. */
  controllers?: Type<unknown>[];
}

const DEFAULT_TIME_ZONE = 'Asia/Dhaka';

/**
 * Boots the real application (all modules, guards, filters, Swagger) on a fresh SQLite file
 * copied from the migrated and seeded template. Call it in `beforeAll` (or `beforeEach` for a
 * clean database each time) and `await testApp.close()` in `afterAll`.
 */
export async function createTestApp(options: CreateTestAppOptions = {}): Promise<TestApp> {
  const tempDir = createTempDir();
  const databaseFile = join(tempDir, 'test.db');
  copyDatabase(templateFile(), databaseFile);
  const timeZone = options.env?.TZ ?? DEFAULT_TIME_ZONE;
  const clock = new ControllableClock(timeZone, new Date(options.now ?? TEST_NOW));
  const app = await buildAppOnSqlite({
    databaseFile,
    clock,
    env: options.env,
    controllers: options.controllers,
  });
  await app.init();
  const http = request(app.getHttpServer());

  const login = async (email: string, password = DEV_SEED_PASSWORD): Promise<string> => {
    const response = await http.post('/api/v1/auth/login').send({ email, password });
    if (response.status !== 200) throw new Error(`Login failed for ${email}: ${response.status}`);
    return (response.body as { token: string }).token;
  };

  return {
    app,
    http,
    clock,
    prisma: app.get(PrismaService),
    login,
    bearer: async (email) => `Bearer ${await login(email)}`,
    close: async () => {
      await app.close();
      removeTempDir(tempDir);
    },
  };
}
