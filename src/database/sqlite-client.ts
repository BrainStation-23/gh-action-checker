import { PrismaClient } from '@prisma/client';
import { mkdirSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

const SQLITE_PREFIX = 'file:';
/** `file:./data/leave.db` is relative to the prisma folder, as it is for the Prisma CLI. */
const PRISMA_DIR = join(__dirname, '..', '..', 'prisma');

/** Turns `file:./data/leave.db` into an absolute `file:` URL and creates the folder. */
export function resolveSqliteUrl(url: string): string {
  const [path, query] = url.slice(SQLITE_PREFIX.length).split('?');
  const absolute = isAbsolute(path) ? path : join(PRISMA_DIR, path);
  mkdirSync(dirname(absolute), { recursive: true });
  return `${SQLITE_PREFIX}${absolute}${query ? `?${query}` : ''}`;
}

export function createSqliteClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({ datasourceUrl: resolveSqliteUrl(databaseUrl) });
}
