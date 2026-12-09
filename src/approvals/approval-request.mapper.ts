import type { LeaveRequestRecord } from '../leave-requests/leave-requests.repository';
import type { ApprovalRequestDto } from './dto/approval-request.dto';

export interface RequestNames {
  employeeName: string;
  leaveTypeName: string;
}

export function toApprovalRequestDto(
  request: LeaveRequestRecord,
  names: RequestNames,
): ApprovalRequestDto {
  return {
    id: request.id,
    employeeId: request.employeeId,
    employeeName: names.employeeName,
    leaveTypeId: request.leaveTypeId,
    leaveTypeName: names.leaveTypeName,
    fromDate: request.fromDate,
    toDate: request.toDate,
    workingDays: request.workingDays,
    days: request.days.map(({ year, workingDays }) => ({ year, workingDays })),
    reason: request.reason,
    status: request.status,
    decidedBy: request.decidedBy,
    decisionComment: request.decisionComment,
    decidedAt: request.decidedAt?.toISOString() ?? null,
    createdAt: request.createdAt.toISOString(),
  };
}
