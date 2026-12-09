import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const MAX_LEAVE_TYPE_NAME_LENGTH = 50;
export const MIN_DAYS_PER_YEAR = 1;
export const MAX_DAYS_PER_YEAR = 365;

const trimText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateLeaveTypeDto {
  @ApiProperty({ example: 'Annual Leave', maxLength: MAX_LEAVE_TYPE_NAME_LENGTH })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_LEAVE_TYPE_NAME_LENGTH)
  name!: string;

  @ApiProperty({ example: 20, minimum: MIN_DAYS_PER_YEAR, maximum: MAX_DAYS_PER_YEAR })
  @IsInt()
  @Min(MIN_DAYS_PER_YEAR)
  @Max(MAX_DAYS_PER_YEAR)
  daysPerYear!: number;
}

export class UpdateLeaveTypeDto {
  @ApiPropertyOptional({ example: 'Annual Leave', maxLength: MAX_LEAVE_TYPE_NAME_LENGTH })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_LEAVE_TYPE_NAME_LENGTH)
  name?: string;

  @ApiPropertyOptional({ example: 21, minimum: MIN_DAYS_PER_YEAR, maximum: MAX_DAYS_PER_YEAR })
  @IsOptional()
  @IsInt()
  @Min(MIN_DAYS_PER_YEAR)
  @Max(MAX_DAYS_PER_YEAR)
  daysPerYear?: number;
}

export class LeaveTypeDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'Annual Leave' }) name!: string;
  @ApiProperty({ example: 20 }) daysPerYear!: number;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}
