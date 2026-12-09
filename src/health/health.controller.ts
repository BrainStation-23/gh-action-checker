import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators';
import { AppException } from '../common/app-exception';
import { ApiErrors } from '../common/error-response';
import { PrismaService } from '../database/prisma.service';

class HealthDto {
  @ApiProperty({ example: 'ok' }) status!: string;
  @ApiProperty({ example: 'up' }) database!: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness and database check (outside /api/v1)' })
  @ApiOkResponse({ type: HealthDto })
  @ApiErrors()
  async check(): Promise<HealthDto> {
    if (!(await this.prisma.ping())) throw AppException.unavailable('Database is not reachable');
    return { status: 'ok', database: 'up' };
  }
}
