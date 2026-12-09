import { Injectable } from '@nestjs/common';
import { AppException } from '../common/app-exception';
import { ErrorCode } from '../common/error-codes';
import type { AuthenticatedUser } from '../auth/auth.types';
import { EmployeesRepository } from '../employees/employees.repository';
import {
  LeaveRequestRecord,
  LeaveRequestsRepository,
} from '../leave-requests/leave-requests.repository';
import { LeaveTypesRepository } from '../leave-types/leave-types.repository';
import { LETTER_TEMPLATE } from './letter-template';
import { LetterRenderError, renderLetter } from './letter-renderer';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CHAIN_DEPTH = 20;

@Injectable()
export class LettersService {
  constructor(
    private readonly requests: LeaveRequestsRepository,
    private readonly employees: EmployeesRepository,
    private readonly leaveTypes: LeaveTypesRepository,
  ) {}

  /** The HTML letter of an approved request, for its owner or anyone above the owner. */
  async render(requestId: string, user: AuthenticatedUser): Promise<string> {
    const request = await this.findVisibleRequest(requestId, user);
    if (request.status !== 'approved') {
      throw AppException.conflict(
        ErrorCode.NOT_APPROVED,
        'A letter is only available for an approved request',
      );
    }
    return this.renderFor(request);
  }

  private async findVisibleRequest(
    requestId: string,
    user: AuthenticatedUser,
  ): Promise<LeaveRequestRecord> {
    const request = UUID_PATTERN.test(requestId) ? await this.requests.findById(requestId) : null;
    if (!request || !(await this.mayRead(request.employeeId, user.employeeId))) {
      throw AppException.notFound('Leave request not found');
    }
    return request;
  }

  /** The owner, the owner's manager, or any manager further up the chain (the Director). */
  private async mayRead(ownerId: string, readerId: string): Promise<boolean> {
    let currentId: string | null = ownerId;
    for (let depth = 0; currentId && depth < MAX_CHAIN_DEPTH; depth += 1) {
      if (currentId === readerId) return true;
      currentId = (await this.employees.findById(currentId))?.managerId ?? null;
    }
    return false;
  }

  private async renderFor(request: LeaveRequestRecord): Promise<string> {
    const [owner, leaveType] = await Promise.all([
      this.employees.findById(request.employeeId),
      this.leaveTypes.findById(request.leaveTypeId),
    ]);
    try {
      return renderLetter(LETTER_TEMPLATE, {
        name: owner?.fullName,
        type: leaveType?.name,
        from: request.fromDate,
        to: request.toDate,
        days: String(request.workingDays),
      });
    } catch (error) {
      if (error instanceof LetterRenderError) {
        throw AppException.unprocessable(
          ErrorCode.LETTER_MISSING_VALUE,
          error.message,
          error.fields,
        );
      }
      throw error;
    }
  }
}
