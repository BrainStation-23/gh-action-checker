export interface BalanceRecord {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  year: number;
  allocatedDays: number;
  usedDays: number;
  /** Days held by pending requests. */
  reservedDays: number;
  /** Incremented on every change. */
  version: number;
}

export type BalanceInput = Pick<
  BalanceRecord,
  'employeeId' | 'leaveTypeId' | 'year' | 'allocatedDays'
> &
  Partial<Pick<BalanceRecord, 'usedDays' | 'reservedDays'>>;

export type BalanceChange = Partial<
  Pick<BalanceRecord, 'allocatedDays' | 'usedDays' | 'reservedDays'>
>;

/** Available = allocated - used - reserved. */
export function availableDays(balance: BalanceRecord): number {
  return balance.allocatedDays - balance.usedDays - balance.reservedDays;
}

/** Repository interface (the injection token). Implementations: PrismaBalancesRepository. */
export abstract class BalancesRepository {
  abstract findOne(
    employeeId: string,
    leaveTypeId: string,
    year: number,
  ): Promise<BalanceRecord | null>;
  /** Ordered by leave type name. */
  abstract listForEmployee(employeeId: string, year: number): Promise<BalanceRecord[]>;
  /** Rows for one leave type from `fromYear` on (used when a type's days per year change). */
  abstract listForLeaveType(leaveTypeId: string, fromYear: number): Promise<BalanceRecord[]>;
  /** Read inside UnitOfWork.runExclusive (writers are serialised); null when it does not exist. */
  abstract lockOne(
    employeeId: string,
    leaveTypeId: string,
    year: number,
  ): Promise<BalanceRecord | null>;
  abstract create(input: BalanceInput): Promise<BalanceRecord>;
  /** Inserts rows that do not exist yet and leaves existing rows untouched. Returns inserted count. */
  abstract createManyIfMissing(inputs: BalanceInput[]): Promise<number>;
  /** Applies the change and increments `version`. Returns null when the id is unknown. */
  abstract update(id: string, change: BalanceChange): Promise<BalanceRecord | null>;
}
