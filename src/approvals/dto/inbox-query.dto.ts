import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { LEAVE_REQUEST_STATUSES } from './approval-request.dto';
import type { LeaveRequestStatus } from '../../leave-requests/leave-requests.repository';

export class InboxQueryDto {
  @ApiPropertyOptional({
    enum: LEAVE_REQUEST_STATUSES,
    default: 'pending',
    description: 'Defaults to pending requests.',
  })
  @IsOptional()
  @IsIn(LEAVE_REQUEST_STATUSES)
  status?: LeaveRequestStatus;
}
