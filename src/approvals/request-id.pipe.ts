import { ParseUUIDPipe } from '@nestjs/common';
import { AppException } from '../common/app-exception';

/** A malformed id can never match a request, so it answers 404 like any unknown id (LM-V-05). */
export const RequestIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => AppException.notFound('Leave request not found'),
});
