import { ApiProperty } from '@nestjs/swagger';
import type { LeaveRequestStatus } from '../../leave-requests/leave-requests.repository';

export const LEAVE_REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

export class RequestYearDaysDto {
  @ApiProperty({ example: 2026 }) year!: number;
  @ApiProperty({ example: 4 }) workingDays!: number;
}

export class ApprovalRequestDto {
  @ApiProperty() id!: string;
  @ApiProperty() employeeId!: string;
  @ApiProperty({ example: 'রাকিব হাসান' }) employeeName!: string;
  @ApiProperty() leaveTypeId!: string;
  @ApiProperty({ example: 'Annual Leave' }) leaveTypeName!: string;
  @ApiProperty({ example: '2026-12-14' }) fromDate!: string;
  @ApiProperty({ example: '2026-12-17' }) toDate!: string;
  @ApiProperty({ example: 4 }) workingDays!: number;
  @ApiProperty({ type: [RequestYearDaysDto] }) days!: RequestYearDaysDto[];
  @ApiProperty() reason!: string;
  @ApiProperty({ enum: LEAVE_REQUEST_STATUSES }) status!: LeaveRequestStatus;
  @ApiProperty({ nullable: true, type: String }) decidedBy!: string | null;
  @ApiProperty({ nullable: true, type: String }) decisionComment!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) decidedAt!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: string;
}
