import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Set by global-setup: the folder holding the migrated and seeded template database. */
export const TEMPLATE_DIR_ENV = 'ACME_TEST_TEMPLATE_DIR';
export const TEMPLATE_FILE_NAME = 'seeded.db';
export const TEMP_PREFIX = join(tmpdir(), 'acme-leave-');

export function templateFile(): string {
  const dir = process.env[TEMPLATE_DIR_ENV];
  if (!dir) throw new Error('Test template database missing: run through npm test (global setup)');
  return join(dir, TEMPLATE_FILE_NAME);
}

/** The business date the seed was made for: balances exist for 2026 and 2027. */
export const TEST_TODAY = '2026-12-09';
/** 10:00 in Dhaka (04:00 UTC) on TEST_TODAY, a Wednesday. */
export const TEST_NOW = new Date('2026-12-09T04:00:00.000Z');
