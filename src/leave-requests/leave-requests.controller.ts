import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { ApiErrors } from '../common/error-response';
import {
  CreateLeaveRequestDto,
  LeaveRequestDto,
  LeaveRequestPreviewDto,
  ListLeaveRequestsQuery,
  PreviewLeaveRequestDto,
} from './dto/leave-request.dto';
import { LeaveRequestsService } from './leave-requests.service';

/** Any signed-in employee (a manager is also an employee) works with their own requests. */
@ApiTags('leave-requests')
@ApiBearerAuth()
@Controller('leave-requests')
export class LeaveRequestsController {
  constructor(private readonly service: LeaveRequestsService) {}

  @Post('preview')
  @HttpCode(200)
  @ApiOperation({ summary: 'Working days and available balance for a range; stores nothing' })
  @ApiOkResponse({ type: LeaveRequestPreviewDto })
  @ApiErrors(401, 404, 422)
  preview(
    @Body() dto: PreviewLeaveRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<LeaveRequestPreviewDto> {
    return this.service.preview(dto, user.employeeId);
  }

  @Post()
  @ApiOperation({ summary: 'Apply for leave; the days are held as pending' })
  @ApiCreatedResponse({ type: LeaveRequestDto })
  @ApiErrors(401, 404, 422)
  apply(
    @Body() dto: CreateLeaveRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<LeaveRequestDto> {
    return this.service.apply(dto, user.employeeId);
  }

  @Get()
  @ApiOperation({ summary: 'List my requests, newest first' })
  @ApiOkResponse({ type: [LeaveRequestDto] })
  @ApiErrors(401, 422)
  listOwn(
    @Query() query: ListLeaveRequestsQuery,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<LeaveRequestDto[]> {
    return this.service.listOwn(user.employeeId, query.status);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel my pending request and release its held days' })
  @ApiOkResponse({ type: LeaveRequestDto })
  @ApiErrors(401, 404, 409)
  cancel(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<LeaveRequestDto> {
    return this.service.cancel(id, user.employeeId);
  }
}
