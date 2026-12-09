/** Prisma's code for a unique constraint failure (SQLite reports "UNIQUE constraint failed"). */
const PRISMA_UNIQUE_VIOLATION = 'P2002';

export function isUniqueViolation(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return code === PRISMA_UNIQUE_VIOLATION || (message ?? '').includes('UNIQUE constraint failed');
}
