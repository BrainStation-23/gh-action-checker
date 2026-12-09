import { Injectable } from '@nestjs/common';
import { AppException } from '../common/app-exception';
import { Clock } from '../common/clock';
import { ErrorCode } from '../common/error-codes';
import { UnitOfWork } from '../common/unit-of-work';
import { BalancesRepository } from '../balances/balances.repository';
import { EmployeesRepository } from '../employees/employees.repository';
import { LeaveTypesRepository } from '../leave-types/leave-types.repository';
import {
  LeaveRequestRecord,
  LeaveRequestsRepository,
  LeaveRequestStatus,
} from '../leave-requests/leave-requests.repository';
import { AuditEventsRepository } from './audit-events.repository';
import { toApprovalRequestDto } from './approval-request.mapper';
import type { ApprovalRequestDto } from './dto/approval-request.dto';

type Decision = 'approved' | 'rejected';

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
    private readonly employees: EmployeesRepository,
    private readonly leaveTypes: LeaveTypesRepository,
    private readonly requests: LeaveRequestsRepository,
    private readonly balances: BalancesRepository,
    private readonly audit: AuditEventsRepository,
  ) {}

  async inbox(
    managerId: string,
    status: LeaveRequestStatus = 'pending',
  ): Promise<ApprovalRequestDto[]> {
    const records = await this.requests.listForManager(managerId, status);
    return Promise.all(records.map((record) => this.present(record)));
  }

  approve(managerId: string, requestId: string, comment?: string): Promise<ApprovalRequestDto> {
    return this.decide(managerId, requestId, 'approved', comment);
  }

  reject(managerId: string, requestId: string, comment: string): Promise<ApprovalRequestDto> {
    return this.decide(managerId, requestId, 'rejected', comment);
  }

  private async decide(
    managerId: string,
    requestId: string,
    decision: Decision,
    comment?: string,
  ): Promise<ApprovalRequestDto> {
    const decided = await this.unitOfWork.runExclusive(async () => {
      const found = await this.requests.findById(requestId);
      if (!found) throw AppException.notFound('Leave request not found');
      await this.employees.lockById(found.employeeId);
      const request = await this.requests.lockById(requestId);
      if (!request) throw AppException.notFound('Leave request not found');
      await this.assertMayDecide(managerId, request);
      this.assertPending(request);
      await this.settleBalances(request, decision);
      return this.recordDecision(managerId, request, decision, comment);
    });
    return this.present(decided);
  }

  private async assertMayDecide(managerId: string, request: LeaveRequestRecord): Promise<void> {
    if (request.employeeId === managerId) {
      throw AppException.forbidden('You cannot decide your own request');
    }
    const owner = await this.employees.findById(request.employeeId);
    if (owner?.managerId !== managerId) {
      throw AppException.forbidden('You can only decide requests of your direct reports');
    }
  }

  private assertPending(request: LeaveRequestRecord): void {
    if (request.status === 'pending') return;
    throw AppException.conflict(
      ErrorCode.NOT_PENDING,
      `The request is already ${request.status} and can no longer be decided`,
    );
  }

  /** Locks the balance rows in year order, then moves or releases the reserved days. */
  private async settleBalances(request: LeaveRequestRecord, decision: Decision): Promise<void> {
    const byYear = [...request.days].sort((a, b) => a.year - b.year);
    for (const { year, workingDays } of byYear) {
      const balance = await this.balances.lockOne(request.employeeId, request.leaveTypeId, year);
      if (!balance) {
        throw AppException.conflict(ErrorCode.CONFLICT, `No balance exists for ${year}`);
      }
      await this.balances.update(balance.id, {
        reservedDays: Math.max(0, balance.reservedDays - workingDays),
        usedDays: decision === 'approved' ? balance.usedDays + workingDays : balance.usedDays,
      });
    }
  }

  private async recordDecision(
    managerId: string,
    request: LeaveRequestRecord,
    decision: Decision,
    comment?: string,
  ): Promise<LeaveRequestRecord> {
    const updated = await this.requests.updateStatus(request.id, {
      status: decision,
      decidedBy: managerId,
      decisionComment: comment?.trim() || null,
      decidedAt: this.clock.now(),
    });
    if (!updated) throw AppException.notFound('Leave request not found');
    await this.audit.append({
      leaveRequestId: request.id,
      actorId: managerId,
      action: decision === 'approved' ? 'approved' : 'rejected',
      fromStatus: request.status,
      toStatus: decision,
    });
    return updated;
  }

  private async present(record: LeaveRequestRecord): Promise<ApprovalRequestDto> {
    const [owner, leaveType] = await Promise.all([
      this.employees.findById(record.employeeId),
      this.leaveTypes.findById(record.leaveTypeId),
    ]);
    return toApprovalRequestDto(record, {
      employeeName: owner?.fullName ?? '',
      leaveTypeName: leaveType?.name ?? '',
    });
  }
}
