import type { DbClient } from '../database/prisma.service';
import type { BalanceInput } from './balances.repository';

const keyOf = (row: { employeeId: string; leaveTypeId: string; year: number }) =>
  `${row.employeeId}|${row.leaveTypeId}|${row.year}`;

/**
 * Inserts balance rows that do not exist yet and leaves existing rows untouched. SQLite has no
 * `skipDuplicates`, so existing keys are read first. Returns the number of inserted rows.
 */
export async function insertMissingBalances(db: DbClient, inputs: BalanceInput[]): Promise<number> {
  if (inputs.length === 0) return 0;
  const existing = await db.leaveBalance.findMany({
    where: { employeeId: { in: [...new Set(inputs.map((input) => input.employeeId))] } },
    select: { employeeId: true, leaveTypeId: true, year: true },
  });
  const known = new Set(existing.map(keyOf));
  const missing = inputs.filter((input) => !known.has(keyOf(input)));
  if (missing.length === 0) return 0;
  const result = await db.leaveBalance.createMany({ data: missing });
  return result.count;
}
