import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ApiErrors } from '../common/error-response';
import { RequestIdPipe } from './request-id.pipe';
import { ApprovalsService } from './approvals.service';
import { ApprovalRequestDto } from './dto/approval-request.dto';
import { ApproveDto, RejectDto } from './dto/decision.dto';
import { InboxQueryDto } from './dto/inbox-query.dto';

@ApiTags('approvals')
@ApiBearerAuth()
@Roles('manager')
@Controller('leave-requests')
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get('inbox')
  @ApiOperation({ summary: 'Requests of my direct reports (pending by default)' })
  @ApiOkResponse({ type: [ApprovalRequestDto] })
  @ApiErrors(401, 403, 422)
  inbox(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: InboxQueryDto,
  ): Promise<ApprovalRequestDto[]> {
    return this.approvals.inbox(user.employeeId, query.status);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve a pending request of a direct report' })
  @ApiOkResponse({ type: ApprovalRequestDto })
  @ApiErrors(401, 403, 404, 409, 422)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', RequestIdPipe) id: string,
    @Body() dto: ApproveDto,
  ): Promise<ApprovalRequestDto> {
    return this.approvals.approve(user.employeeId, id, dto.comment);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject a pending request of a direct report; a comment is required' })
  @ApiOkResponse({ type: ApprovalRequestDto })
  @ApiErrors(401, 403, 404, 409, 422)
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', RequestIdPipe) id: string,
    @Body() dto: RejectDto,
  ): Promise<ApprovalRequestDto> {
    return this.approvals.reject(user.employeeId, id, dto.comment);
  }
}
