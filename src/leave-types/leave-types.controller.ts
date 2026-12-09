import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators';
import { ApiErrors } from '../common/error-response';
import { CreateLeaveTypeDto, LeaveTypeDto, UpdateLeaveTypeDto } from './dto/leave-type.dto';
import { LeaveTypesService } from './leave-types.service';

@ApiTags('leave-types')
@ApiBearerAuth()
@Controller('leave-types')
export class LeaveTypesController {
  constructor(private readonly leaveTypes: LeaveTypesService) {}

  @Get()
  @ApiOperation({ summary: 'List leave types (any signed-in user)' })
  @ApiOkResponse({ type: [LeaveTypeDto] })
  @ApiErrors(401)
  list(): Promise<LeaveTypeDto[]> {
    return this.leaveTypes.list();
  }

  @Post()
  @Roles('manager')
  @ApiOperation({ summary: 'Create a leave type and its balances (manager)' })
  @ApiCreatedResponse({ type: LeaveTypeDto })
  @ApiErrors(401, 403, 409, 422)
  create(@Body() dto: CreateLeaveTypeDto): Promise<LeaveTypeDto> {
    return this.leaveTypes.create(dto);
  }

  @Patch(':id')
  @Roles('manager')
  @ApiOperation({
    summary: 'Edit name or days per year; existing balances are unchanged (manager)',
  })
  @ApiOkResponse({ type: LeaveTypeDto })
  @ApiErrors(401, 403, 404, 409, 422)
  update(@Param('id') id: string, @Body() dto: UpdateLeaveTypeDto): Promise<LeaveTypeDto> {
    return this.leaveTypes.update(id, dto);
  }
}
