import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { ApiErrors } from '../common/error-response';
import { BalancesService } from './balances.service';
import { BalanceDto, BalancesQueryDto } from './dto/balance.dto';

@ApiTags('balances')
@ApiBearerAuth()
@Controller('balances')
export class BalancesController {
  constructor(private readonly balances: BalancesService) {}

  @Get()
  @ApiOperation({
    summary: 'Own balances for a year: entitlement, used, pending and available per leave type',
  })
  @ApiOkResponse({ type: [BalanceDto] })
  @ApiErrors(401, 404, 422)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BalancesQueryDto,
  ): Promise<BalanceDto[]> {
    return this.balances.listOwn(user.employeeId, query.year, query.employeeId);
  }
}
