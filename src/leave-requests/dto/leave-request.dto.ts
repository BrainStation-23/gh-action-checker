import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength, registerDecorator } from 'class-validator';
import { isValidIsoDate } from '../../common/dates';
import type { LeaveRequestStatus } from '../leave-requests.repository';

export const MAX_REASON_LENGTH = 500;
export const REQUEST_STATUSES: LeaveRequestStatus[] = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
];

/** A real calendar date written as YYYY-MM-DD. */
function IsIsoDate() {
  return (target: object, propertyKey: string) =>
    registerDecorator({
      name: 'isIsoDate',
      target: target.constructor,
      propertyName: propertyKey,
      validator: {
        validate: (value: unknown) => isValidIsoDate(value),
        defaultMessage: (args) => `${args?.property} must be a real date written as YYYY-MM-DD`,
      },
    });
}

export class PreviewLeaveRequestDto {
  @ApiProperty({ description: 'Id of the leave type.' })
  @IsString()
  leaveTypeId!: string;

  @ApiProperty({ example: '2026-12-14', description: 'First day of leave, YYYY-MM-DD.' })
  @IsIsoDate()
  fromDate!: string;

  @ApiProperty({ example: '2026-12-15', description: 'Last day of leave, YYYY-MM-DD, inclusive.' })
  @IsIsoDate()
  toDate!: string;
}

export class CreateLeaveRequestDto extends PreviewLeaveRequestDto {
  @ApiProperty({ example: 'পারিবারিক কাজ', maxLength: MAX_REASON_LENGTH })
  @IsString()
  @Matches(/\S/, { message: 'reason must not be empty' })
  @MaxLength(MAX_REASON_LENGTH)
  reason!: string;
}

export class ListLeaveRequestsQuery {
  @ApiPropertyOptional({ enum: REQUEST_STATUSES })
  @IsOptional()
  @IsIn(REQUEST_STATUSES)
  status?: LeaveRequestStatus;
}

export class YearDaysDto {
  @ApiProperty({ example: 2026 }) year!: number;
  @ApiProperty({ example: 4 }) workingDays!: number;
}

export class PreviewYearDto extends YearDaysDto {
  @ApiProperty({ description: 'Allocated - used - pending for this year.' }) available!: number;
}

export class LeaveRequestPreviewDto {
  @ApiProperty() leaveTypeId!: string;
  @ApiProperty() fromDate!: string;
  @ApiProperty() toDate!: string;
  @ApiProperty({ description: 'Working days the request will use, all years.' })
  workingDays!: number;
  @ApiProperty({ type: [PreviewYearDto] }) perYear!: PreviewYearDto[];
  @ApiProperty({ description: 'Available days in the year the leave starts.' })
  available!: number;
  @ApiProperty({ description: 'True when every year has enough available days.' })
  sufficient!: boolean;
}

export class LeaveRequestDto {
  @ApiProperty() id!: string;
  @ApiProperty() employeeId!: string;
  @ApiProperty() leaveTypeId!: string;
  @ApiProperty() leaveTypeName!: string;
  @ApiProperty({ example: '2026-12-14' }) fromDate!: string;
  @ApiProperty({ example: '2026-12-15' }) toDate!: string;
  @ApiProperty() workingDays!: number;
  @ApiProperty({ type: [YearDaysDto] }) days!: YearDaysDto[];
  @ApiProperty() reason!: string;
  @ApiProperty({ enum: REQUEST_STATUSES }) status!: LeaveRequestStatus;
  @ApiProperty({ nullable: true, type: String }) decidedBy!: string | null;
  @ApiProperty({ nullable: true, type: String }) decisionComment!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) decidedAt!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}
