import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const MIN_BALANCE_YEAR = 2000;
export const MAX_BALANCE_YEAR = 2100;

export class BalancesQueryDto {
  @ApiPropertyOptional({
    example: 2026,
    description: 'Calendar year; default is the current year.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_BALANCE_YEAR)
  @Max(MAX_BALANCE_YEAR)
  year?: number;

  @ApiPropertyOptional({
    description: 'Only your own id is accepted; any other id answers 404.',
  })
  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class BalanceDto {
  @ApiProperty() leaveTypeId!: string;
  @ApiProperty({ example: 'Annual Leave' }) leaveTypeName!: string;
  @ApiProperty({ example: 2026 }) year!: number;
  @ApiProperty({ example: 20, description: 'Days granted for the year.' }) entitlementDays!: number;
  @ApiProperty({ example: 3, description: 'Working days of Approved requests.' }) usedDays!: number;
  @ApiProperty({ example: 2, description: 'Working days of Pending requests.' })
  pendingDays!: number;
  @ApiProperty({ example: 15, description: 'Entitlement minus used minus pending.' })
  availableDays!: number;
}
