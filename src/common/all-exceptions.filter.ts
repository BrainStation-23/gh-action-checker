import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppException, FieldError } from './app-exception';
import { ErrorCode } from './error-codes';

interface ErrorBody {
  error: string;
  code: string;
  fields: FieldError[];
}

const CODE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.PAYLOAD_TOO_LARGE,
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: ErrorCode.UNSUPPORTED_MEDIA_TYPE,
  [HttpStatus.UNPROCESSABLE_ENTITY]: ErrorCode.VALIDATION_FAILED,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RATE_LIMITED,
};

const SAFE_MESSAGE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad request',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Request body too large',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'Unsupported media type',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too many requests, try again later',
};

/** Turns every thrown error into `{ error, code, fields }`. Never leaks stack traces. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body } = this.describe(exception);
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }

  private describe(exception: unknown): { status: number; body: ErrorBody } {
    if (exception instanceof AppException) {
      const body = {
        error: exception.message,
        code: exception.code,
        fields: exception.fields,
      };
      return { status: exception.getStatus(), body };
    }
    if (exception instanceof HttpException) {
      return this.fromStatus(exception.getStatus(), exception.message);
    }
    const clientStatus = clientErrorStatus(exception);
    if (clientStatus) return this.fromStatus(clientStatus);
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return this.fromStatus(HttpStatus.INTERNAL_SERVER_ERROR);
  }

  private fromStatus(status: number, message?: string): { status: number; body: ErrorBody } {
    const isServerError = status >= HttpStatus.INTERNAL_SERVER_ERROR;
    const code = isServerError
      ? ErrorCode.INTERNAL_ERROR
      : (CODE_BY_STATUS[status] ?? ErrorCode.BAD_REQUEST);
    const error = isServerError
      ? 'Internal server error'
      : (SAFE_MESSAGE_BY_STATUS[status] ?? message ?? 'Request failed');
    return { status, body: { error, code, fields: [] } };
  }
}

/** Errors from body parsing (bad JSON, too large) carry a 4xx `status` but are not HttpExceptions. */
function clientErrorStatus(exception: unknown): number | undefined {
  if (typeof exception !== 'object' || exception === null) return undefined;
  const status = (exception as { status?: unknown }).status;
  const isClientError = typeof status === 'number' && status >= 400 && status < 500;
  return isClientError ? status : undefined;
}
