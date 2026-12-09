import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode, ErrorCodeValue } from './error-codes';

export interface FieldError {
  field: string;
  message: string;
}

/**
 * Business and HTTP errors thrown by services and guards. The global filter turns it into
 * `{ error, code, fields }`. Use the static helpers; they pick the status code.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCodeValue,
    message: string,
    readonly fields: FieldError[] = [],
  ) {
    super(message, status);
  }

  static validation(fields: FieldError[], message = 'Validation failed'): AppException {
    return new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      ErrorCode.VALIDATION_FAILED,
      message,
      fields,
    );
  }

  /** A business rule refusal (422) with its own stable code, optionally pointing at fields. */
  static unprocessable(
    code: ErrorCodeValue,
    message: string,
    fields: FieldError[] = [],
  ): AppException {
    return new AppException(HttpStatus.UNPROCESSABLE_ENTITY, code, message, fields);
  }

  static unauthorized(message = 'Authentication required'): AppException {
    return new AppException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, message);
  }

  static invalidCredentials(): AppException {
    return new AppException(
      HttpStatus.UNAUTHORIZED,
      ErrorCode.INVALID_CREDENTIALS,
      'Invalid email or password',
    );
  }

  static forbidden(message = 'You are not allowed to do this'): AppException {
    return new AppException(HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found'): AppException {
    return new AppException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
  }

  static conflict(code: ErrorCodeValue, message: string): AppException {
    return new AppException(HttpStatus.CONFLICT, code, message);
  }

  static unavailable(message: string): AppException {
    return new AppException(HttpStatus.SERVICE_UNAVAILABLE, ErrorCode.SERVICE_UNAVAILABLE, message);
  }
}
