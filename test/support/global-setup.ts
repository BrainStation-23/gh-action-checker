import { join } from 'node:path';
import { seedDatabase } from '../../src/seed/seed-database';
import {
  applyMigrations,
  createClientForFile,
  createTempDir,
} from '../../src/tools/sqlite-database';
import { TEMPLATE_DIR_ENV, TEMPLATE_FILE_NAME, TEST_TODAY } from './template';

/**
 * Runs once before all test files: applies prisma/migrations to a template SQLite file in the OS
 * temp folder and loads the shared seed. Each app then works on its own copy of that file.
 */
export default async function globalSetup(): Promise<void> {
  const dir = createTempDir();
  const file = join(dir, TEMPLATE_FILE_NAME);
  applyMigrations(file);
  const prisma = createClientForFile(file);
  await seedDatabase(prisma, { today: TEST_TODAY });
  await prisma.$disconnect();
  process.env[TEMPLATE_DIR_ENV] = dir;
}
