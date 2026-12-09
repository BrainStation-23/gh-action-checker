import { Injectable } from '@nestjs/common';
import { AppException } from '../common/app-exception';
import { Clock } from '../common/clock';
import { yearOf } from '../common/dates';
import { EmployeesRepository } from '../employees/employees.repository';
import { LeaveTypeRecord, LeaveTypesRepository } from '../leave-types/leave-types.repository';
import { availableDays, BalanceRecord, BalancesRepository } from './balances.repository';
import { BalanceDto } from './dto/balance.dto';
import { isUuid } from './uuid';

/** Years that get balance rows when a leave type is created: the current and the next one. */
const BALANCE_YEARS_AHEAD = 1;

export function toBalanceDto(balance: BalanceRecord, leaveTypeName: string): BalanceDto {
  return {
    leaveTypeId: balance.leaveTypeId,
    leaveTypeName,
    year: balance.year,
    entitlementDays: balance.allocatedDays,
    usedDays: balance.usedDays,
    pendingDays: balance.reservedDays,
    availableDays: availableDays(balance),
  };
}

/** Yearly balances per employee and leave type. Exported for the other units. */
@Injectable()
export class BalancesService {
  constructor(
    private readonly balances: BalancesRepository,
    private readonly leaveTypes: LeaveTypesRepository,
    private readonly employees: EmployeesRepository,
    private readonly clock: Clock,
  ) {}

  currentYear(): number {
    return yearOf(this.clock.today());
  }

  /** Balances of the signed-in employee. Another or unknown employee id answers 404. */
  async listOwn(signedInId: string, year?: number, requestedEmployeeId?: string) {
    if (requestedEmployeeId !== undefined && requestedEmployeeId !== signedInId) {
      throw AppException.notFound('Employee not found');
    }
    return this.listForEmployee(signedInId, year ?? this.currentYear());
  }

  async listForEmployee(employeeId: string, year: number): Promise<BalanceDto[]> {
    const [rows, types] = await Promise.all([
      this.balances.listForEmployee(employeeId, year),
      this.leaveTypes.list(),
    ]);
    const names = new Map(types.map((type) => [type.id, type.name]));
    return rows.map((row) => toBalanceDto(row, names.get(row.leaveTypeId) ?? ''));
  }

  /** Gives every active employee a balance for the current and next year; existing rows stay. */
  async createForNewLeaveType(leaveType: LeaveTypeRecord): Promise<number> {
    const firstYear = this.currentYear();
    const years = Array.from({ length: BALANCE_YEARS_AHEAD + 1 }, (_, i) => firstYear + i);
    const employees = await this.employees.listActive();
    const inputs = employees.flatMap((employee) =>
      years.map((year) => ({
        employeeId: employee.id,
        leaveTypeId: leaveType.id,
        year,
        allocatedDays: leaveType.daysPerYear,
      })),
    );
    return this.balances.createManyIfMissing(inputs);
  }

  /**
   * The balance row for a year, created from the type's days per year when it is missing.
   * Call it inside UnitOfWork.runExclusive. Unknown leave type or employee answers 404.
   */
  async getOrCreate(employeeId: string, leaveTypeId: string, year: number): Promise<BalanceRecord> {
    const existing = await this.balances.lockOne(employeeId, leaveTypeId, year);
    if (existing) return existing;
    const leaveType = isUuid(leaveTypeId) ? await this.leaveTypes.findById(leaveTypeId) : null;
    if (!leaveType) throw AppException.notFound('Leave type not found');
    const employee = isUuid(employeeId) ? await this.employees.findById(employeeId) : null;
    if (!employee) throw AppException.notFound('Employee not found');
    await this.balances.createManyIfMissing([
      { employeeId, leaveTypeId, year, allocatedDays: leaveType.daysPerYear },
    ]);
    return (await this.balances.lockOne(employeeId, leaveTypeId, year)) as BalanceRecord;
  }
}
