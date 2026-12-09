import { Injectable } from '@nestjs/common';
import { LeaveBalance } from '@prisma/client';
import { insertMissingBalances } from './insert-missing-balances';
import { PrismaService } from '../database/prisma.service';
import {
  BalanceChange,
  BalanceInput,
  BalanceRecord,
  BalancesRepository,
} from './balances.repository';

export function toBalanceRecord(row: LeaveBalance): BalanceRecord {
  return {
    id: row.id,
    employeeId: row.employeeId,
    leaveTypeId: row.leaveTypeId,
    year: row.year,
    allocatedDays: Number(row.allocatedDays),
    usedDays: Number(row.usedDays),
    reservedDays: Number(row.reservedDays),
    version: row.version,
  };
}

@Injectable()
export class PrismaBalancesRepository extends BalancesRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findOne(employeeId: string, leaveTypeId: string, year: number) {
    const row = await this.prisma.db.leaveBalance.findUnique({
      where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } },
    });
    return row && toBalanceRecord(row);
  }

  async listForEmployee(employeeId: string, year: number) {
    const rows = await this.prisma.db.leaveBalance.findMany({
      where: { employeeId, year },
      orderBy: { leaveType: { name: 'asc' } },
    });
    return rows.map(toBalanceRecord);
  }

  async listForLeaveType(leaveTypeId: string, fromYear: number) {
    const rows = await this.prisma.db.leaveBalance.findMany({
      where: { leaveTypeId, year: { gte: fromYear } },
      orderBy: [{ year: 'asc' }, { employeeId: 'asc' }],
    });
    return rows.map(toBalanceRecord);
  }

  async lockOne(employeeId: string, leaveTypeId: string, year: number) {
    return this.findOne(employeeId, leaveTypeId, year);
  }

  async create(input: BalanceInput) {
    const row = await this.prisma.db.leaveBalance.create({ data: input });
    return toBalanceRecord(row);
  }

  async createManyIfMissing(inputs: BalanceInput[]) {
    return insertMissingBalances(this.prisma.db, inputs);
  }

  async update(id: string, change: BalanceChange) {
    const existing = await this.prisma.db.leaveBalance.findUnique({ where: { id } });
    if (!existing) return null;
    const row = await this.prisma.db.leaveBalance.update({
      where: { id },
      data: { ...change, version: { increment: 1 } },
    });
    return toBalanceRecord(row);
  }
}
