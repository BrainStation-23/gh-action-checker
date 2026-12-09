import { Injectable } from '@nestjs/common';
import { LeaveRequest, LeaveRequestDay, Prisma } from '@prisma/client';
import { AppException } from '../common/app-exception';
import { fromDbDate, IsoDate, toDbDate } from '../common/dates';
import { ErrorCode } from '../common/error-codes';
import { PrismaService } from '../database/prisma.service';
import {
  LeaveRequestInput,
  LeaveRequestRecord,
  LeaveRequestsRepository,
  LeaveRequestStatus,
  RequestStatusChange,
} from './leave-requests.repository';

const overlapError = () =>
  AppException.unprocessable(
    ErrorCode.OVERLAP,
    'The dates overlap another pending or approved request',
    [{ field: 'fromDate', message: 'overlaps another pending or approved request' }],
  );
const WITH_DAYS = { days: { orderBy: { year: 'asc' } } } satisfies Prisma.LeaveRequestInclude;

type RequestRow = LeaveRequest & { days: LeaveRequestDay[] };

export function toRequestRecord(row: RequestRow): LeaveRequestRecord {
  return {
    id: row.id,
    employeeId: row.employeeId,
    leaveTypeId: row.leaveTypeId,
    fromDate: fromDbDate(row.fromDate),
    toDate: fromDbDate(row.toDate),
    workingDays: row.workingDays,
    reason: row.reason,
    status: row.status as LeaveRequestStatus,
    decidedBy: row.decidedBy,
    decisionComment: row.decisionComment,
    decidedAt: row.decidedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    days: row.days.map((day) => ({ year: day.year, workingDays: day.workingDays })),
  };
}

@Injectable()
export class PrismaLeaveRequestsRepository extends LeaveRequestsRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create(input: LeaveRequestInput): Promise<LeaveRequestRecord> {
    const { days, fromDate, toDate, ...rest } = input;
    const status = input.status ?? 'pending';
    if (status === 'pending' || status === 'approved') {
      const clashes = await this.findOverlapping(input.employeeId, fromDate, toDate);
      if (clashes.length > 0) throw overlapError();
    }
    const row = await this.prisma.db.leaveRequest.create({
      data: {
        ...rest,
        status,
        fromDate: toDbDate(fromDate),
        toDate: toDbDate(toDate),
        days: { create: days },
      },
      include: WITH_DAYS,
    });
    return toRequestRecord(row);
  }

  async findById(id: string) {
    const row = await this.prisma.db.leaveRequest.findUnique({ where: { id }, include: WITH_DAYS });
    return row && toRequestRecord(row);
  }

  async lockById(id: string) {
    return this.findById(id);
  }

  async listByEmployee(employeeId: string, status?: LeaveRequestStatus) {
    const rows = await this.prisma.db.leaveRequest.findMany({
      where: { employeeId, ...(status && { status }) },
      include: WITH_DAYS,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map(toRequestRecord);
  }

  async listForManager(managerId: string, status?: LeaveRequestStatus) {
    const rows = await this.prisma.db.leaveRequest.findMany({
      where: { employee: { managerId }, ...(status && { status }) },
      include: WITH_DAYS,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map(toRequestRecord);
  }

  async findOverlapping(
    employeeId: string,
    fromDate: IsoDate,
    toDate: IsoDate,
    excludeId?: string,
  ) {
    const rows = await this.prisma.db.leaveRequest.findMany({
      where: {
        employeeId,
        status: { in: ['pending', 'approved'] },
        fromDate: { lte: toDbDate(toDate) },
        toDate: { gte: toDbDate(fromDate) },
        ...(excludeId && { id: { not: excludeId } }),
      },
      include: WITH_DAYS,
      orderBy: { fromDate: 'asc' },
    });
    return rows.map(toRequestRecord);
  }

  async updateStatus(id: string, change: RequestStatusChange) {
    const existing = await this.prisma.db.leaveRequest.findUnique({ where: { id } });
    if (!existing) return null;
    const row = await this.prisma.db.leaveRequest.update({
      where: { id },
      data: change,
      include: WITH_DAYS,
    });
    return toRequestRecord(row);
  }
}
