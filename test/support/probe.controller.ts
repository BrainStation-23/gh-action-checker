import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsInt, IsString, Max, MaxLength, Min } from 'class-validator';
import { Roles } from '../../src/auth/decorators';
import { AppException } from '../../src/common/app-exception';
import { ErrorCode } from '../../src/common/error-codes';

class ProbeBodyDto {
  @IsString()
  @MaxLength(5)
  name!: string;

  @IsInt()
  @Min(1)
  @Max(365)
  days!: number;
}

/** Test-only routes to exercise guards and the error filter. Pass it as `controllers`. */
@Controller('probe')
export class ProbeController {
  @Get('anyone')
  anyone() {
    return { ok: true };
  }

  @Roles('manager')
  @Get('manager-only')
  managerOnly() {
    return { ok: true };
  }

  @Post('validate')
  validate(@Body() body: ProbeBodyDto) {
    return body;
  }

  @Get('not-found')
  notFound() {
    throw AppException.notFound('Leave request not found');
  }

  @Get('conflict')
  conflict() {
    throw AppException.conflict(ErrorCode.NOT_PENDING, 'Request is not pending');
  }

  @Get('boom')
  boom() {
    throw new Error('secret internal detail: password=hunter2');
  }
}
