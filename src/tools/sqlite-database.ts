/**
 * Temporary SQLite database files for tests and the OpenAPI export. The real Prisma repositories
 * run on them, so no database server is needed. Development tooling only: never imported by the
 * production entry point.
 */
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PROJECT_ROOT = join(__dirname, '..', '..');
const PRISMA_CLI = join(PROJECT_ROOT, 'node_modules', 'prisma', 'build', 'index.js');
const TEMP_PREFIX = 'acme-leave-';

export function fileUrl(path: string): string {
  return `file:${path}`;
}

/** A new empty temp folder; remove it with `removeTempDir`. */
export function createTempDir(): string {
  return mkdtempSync(join(tmpdir(), TEMP_PREFIX));
}

export function removeTempDir(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

/** Runs `prisma migrate deploy`: the same migration files production uses. */
export function applyMigrations(databaseFile: string): void {
  execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, DATABASE_URL: fileUrl(databaseFile) },
    stdio: 'pipe',
  });
}

export function copyDatabase(from: string, to: string): void {
  copyFileSync(from, to);
}

export function createClientForFile(databaseFile: string): PrismaClient {
  return new PrismaClient({ datasourceUrl: fileUrl(databaseFile) });
}
