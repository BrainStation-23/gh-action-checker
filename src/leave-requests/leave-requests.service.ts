import { Injectable } from '@nestjs/common';
import { AuditEventsRepository } from '../approvals/audit-events.repository';
import { AppException } from '../common/app-exception';
import { Clock } from '../common/clock';
import { IsoDate, yearOf } from '../common/dates';
import { ErrorCode } from '../common/error-codes';
import { UnitOfWork } from '../common/unit-of-work';
import { AppConfig } from '../config/app-config';
import { availableDays, BalanceRecord, BalancesRepository } from '../balances/balances.repository';
import { EmployeesRepository } from '../employees/employees.repository';
import { LeaveTypeRecord, LeaveTypesRepository } from '../leave-types/leave-types.repository';
import {
  CreateLeaveRequestDto,
  LeaveRequestDto,
  LeaveRequestPreviewDto,
  PreviewLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  LeaveRequestRecord,
  LeaveRequestsRepository,
  LeaveRequestStatus,
  RequestYearDays,
} from './leave-requests.repository';
import { countWorkingDays } from './working-days';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class LeaveRequestsService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly requests: LeaveRequestsRepository,
    private readonly balances: BalancesRepository,
    private readonly leaveTypes: LeaveTypesRepository,
    private readonly employees: EmployeesRepository,
    private readonly audit: AuditEventsRepository,
    private readonly clock: Clock,
    private readonly config: AppConfig,
  ) {}

  /** Working days and available balance for a range; stores nothing. */
  async preview(dto: PreviewLeaveRequestDto, employeeId: string): Promise<LeaveRequestPreviewDto> {
    this.assertValidRange(dto.fromDate, dto.toDate);
    const leaveType = await this.requireLeaveType(dto.leaveTypeId);
    const count = countWorkingDays(dto.fromDate, dto.toDate, this.config.weekendDays);
    const perYear = await Promise.all(
      count.days.map(async (item) => ({
        ...item,
        available: await this.availableForYear(employeeId, leaveType, item.year),
      })),
    );
    const startYear = yearOf(dto.fromDate);
    const available =
      perYear.find((item) => item.year === startYear)?.available ??
      (await this.availableForYear(employeeId, leaveType, startYear));
    return {
      leaveTypeId: leaveType.id,
      fromDate: dto.fromDate,
      toDate: dto.toDate,
      workingDays: count.workingDays,
      perYear,
      available,
      sufficient: perYear.every((item) => item.available >= item.workingDays),
    };
  }

  async apply(dto: CreateLeaveRequestDto, employeeId: string): Promise<LeaveRequestDto> {
    this.assertValidRange(dto.fromDate, dto.toDate);
    const leaveType = await this.requireLeaveType(dto.leaveTypeId);
    const count = countWorkingDays(dto.fromDate, dto.toDate, this.config.weekendDays);
    if (count.workingDays === 0) throw noWorkingDays();

    const created = await this.unitOfWork.runExclusive(async () => {
      await this.employees.lockById(employeeId);
      await this.assertNoOverlap(employeeId, dto.fromDate, dto.toDate);
      await this.reserve(employeeId, leaveType, count.days);
      const request = await this.requests.create({
        employeeId,
        leaveTypeId: leaveType.id,
        fromDate: dto.fromDate,
        toDate: dto.toDate,
        workingDays: count.workingDays,
        reason: dto.reason,
        days: count.days,
      });
      await this.audit.append({
        leaveRequestId: request.id,
        actorId: employeeId,
        action: 'created',
        fromStatus: null,
        toStatus: 'pending',
      });
      return request;
    });
    return this.toDto(created, leaveType.name);
  }

  async listOwn(employeeId: string, status?: LeaveRequestStatus): Promise<LeaveRequestDto[]> {
    const records = await this.requests.listByEmployee(employeeId, status);
    const names = await this.leaveTypeNames();
    return records.map((record) => this.toDto(record, names.get(record.leaveTypeId) ?? ''));
  }

  /** Only the owner can cancel, and only while pending. Anyone else gets 404. */
  async cancel(id: string, employeeId: string): Promise<LeaveRequestDto> {
    const existing = UUID_PATTERN.test(id) ? await this.requests.findById(id) : null;
    if (!existing || existing.employeeId !== employeeId) {
      throw AppException.notFound('Leave request not found');
    }
    const cancelled = await this.unitOfWork.runExclusive(async () => {
      await this.employees.lockById(employeeId);
      const locked = await this.requests.lockById(id);
      if (locked?.status !== 'pending') throw notPendingForCancel();
      await this.release(locked);
      const updated = await this.requests.updateStatus(id, { status: 'cancelled' });
      await this.audit.append({
        leaveRequestId: id,
        actorId: employeeId,
        action: 'cancelled',
        fromStatus: 'pending',
        toStatus: 'cancelled',
      });
      return updated as LeaveRequestRecord;
    });
    const leaveType = await this.leaveTypes.findById(cancelled.leaveTypeId);
    return this.toDto(cancelled, leaveType?.name ?? '');
  }

  private assertValidRange(fromDate: IsoDate, toDate: IsoDate): void {
    if (fromDate > toDate) {
      throw AppException.validation([
        { field: 'toDate', message: 'toDate must not be before fromDate' },
      ]);
    }
    if (fromDate < this.clock.today()) {
      throw AppException.unprocessable(ErrorCode.PAST_DATE, 'fromDate must not be in the past', [
        { field: 'fromDate', message: 'fromDate must not be in the past' },
      ]);
    }
  }

  private async requireLeaveType(id: string): Promise<LeaveTypeRecord> {
    const leaveType = UUID_PATTERN.test(id) ? await this.leaveTypes.findById(id) : null;
    if (!leaveType) throw AppException.notFound('Leave type not found');
    return leaveType;
  }

  private async assertNoOverlap(employeeId: string, from: IsoDate, to: IsoDate): Promise<void> {
    const overlapping = await this.requests.findOverlapping(employeeId, from, to);
    if (overlapping.length === 0) return;
    throw AppException.unprocessable(
      ErrorCode.OVERLAP,
      'The dates overlap another pending or approved request',
      [
        { field: 'fromDate', message: 'overlaps another pending or approved request' },
        { field: 'toDate', message: 'overlaps another pending or approved request' },
      ],
    );
  }

  /** Locks each year's balance in ascending order and holds the days; refuses if any year is short. */
  private async reserve(
    employeeId: string,
    leaveType: LeaveTypeRecord,
    days: RequestYearDays[],
  ): Promise<void> {
    for (const item of days) {
      const balance = await this.lockOrCreateBalance(employeeId, leaveType, item.year);
      if (availableDays(balance) < item.workingDays) throw insufficientBalance(item.year, balance);
      await this.balances.update(balance.id, {
        reservedDays: balance.reservedDays + item.workingDays,
      });
    }
  }

  private async release(request: LeaveRequestRecord): Promise<void> {
    for (const item of request.days) {
      const balance = await this.balances.lockOne(
        request.employeeId,
        request.leaveTypeId,
        item.year,
      );
      if (!balance) continue;
      await this.balances.update(balance.id, {
        reservedDays: Math.max(0, balance.reservedDays - item.workingDays),
      });
    }
  }

  private async lockOrCreateBalance(
    employeeId: string,
    leaveType: LeaveTypeRecord,
    year: number,
  ): Promise<BalanceRecord> {
    const existing = await this.balances.lockOne(employeeId, leaveType.id, year);
    if (existing) return existing;
    return this.balances.create({
      employeeId,
      leaveTypeId: leaveType.id,
      year,
      allocatedDays: leaveType.daysPerYear,
    });
  }

  private async availableForYear(
    employeeId: string,
    leaveType: LeaveTypeRecord,
    year: number,
  ): Promise<number> {
    const balance = await this.balances.findOne(employeeId, leaveType.id, year);
    return balance ? availableDays(balance) : leaveType.daysPerYear;
  }

  private async leaveTypeNames(): Promise<Map<string, string>> {
    const all = await this.leaveTypes.list();
    return new Map(all.map((item) => [item.id, item.name]));
  }

  private toDto(record: LeaveRequestRecord, leaveTypeName: string): LeaveRequestDto {
    return {
      id: record.id,
      employeeId: record.employeeId,
      leaveTypeId: record.leaveTypeId,
      leaveTypeName,
      fromDate: record.fromDate,
      toDate: record.toDate,
      workingDays: record.workingDays,
      days: record.days,
      reason: record.reason,
      status: record.status,
      decidedBy: record.decidedBy,
      decisionComment: record.decisionComment,
      decidedAt: record.decidedAt?.toISOString() ?? null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}

function noWorkingDays(): AppException {
  return AppException.unprocessable(
    ErrorCode.NO_WORKING_DAYS,
    'The chosen dates contain no working days',
    [
      { field: 'fromDate', message: 'the range has no working days' },
      { field: 'toDate', message: 'the range has no working days' },
    ],
  );
}

function insufficientBalance(year: number, balance: BalanceRecord): AppException {
  const message = `Not enough available days in ${year} (available ${availableDays(balance)})`;
  return AppException.unprocessable(ErrorCode.INSUFFICIENT_BALANCE, message, [
    { field: 'toDate', message },
  ]);
}

function notPendingForCancel(): AppException {
  return AppException.conflict(
    ErrorCode.NOT_PENDING_CANCEL,
    'Only a pending request can be cancelled',
  );
}
