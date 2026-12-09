import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength, Matches } from 'class-validator';

export const MAX_COMMENT_LENGTH = 500;

export class ApproveDto {
  @ApiPropertyOptional({ maxLength: MAX_COMMENT_LENGTH, example: 'Enjoy the break.' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_COMMENT_LENGTH)
  comment?: string;
}

export class RejectDto {
  @ApiProperty({
    maxLength: MAX_COMMENT_LENGTH,
    example: 'The team is short staffed that week.',
    description: 'Required; must contain a visible character.',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'comment must not be blank' })
  @MaxLength(MAX_COMMENT_LENGTH)
  comment!: string;
}
