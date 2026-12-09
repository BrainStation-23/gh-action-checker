import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiResponse } from '@nestjs/swagger';

export class FieldErrorDto {
  @ApiProperty({ example: 'toDate' }) field!: string;
  @ApiProperty({ example: 'toDate must not be before fromDate' }) message!: string;
}

/** The one error body used by every failing call. */
export class ErrorResponseDto {
  @ApiProperty({ example: 'Validation failed' }) error!: string;
  @ApiProperty({ example: 'VALIDATION_FAILED' }) code!: string;
  @ApiProperty({ type: [FieldErrorDto], description: 'Empty except for 422 validation errors.' })
  fields!: FieldErrorDto[];
}

const ERROR_DESCRIPTIONS: Record<number, string> = {
  401: 'Not signed in or token invalid',
  403: 'Not allowed',
  404: 'Not found',
  409: 'Conflict with the current state',
  422: 'Validation failed or business rule refused',
};

/** Documents error responses in Swagger: `@ApiErrors(401, 403, 404)`. */
export function ApiErrors(...statuses: number[]) {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({ status, description: ERROR_DESCRIPTIONS[status], type: ErrorResponseDto }),
    ),
  );
}
