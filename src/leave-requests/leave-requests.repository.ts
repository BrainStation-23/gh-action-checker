import type { IsoDate } from '../common/dates';

export type LeaveRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

/** Working days charged to one calendar year (year-end split, LM-E-04). */
export interface RequestYearDays {
  year: number;
  workingDays: number;
}

export interface LeaveRequestRecord {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  fromDate: IsoDate;
  toDate: IsoDate;
  /** Total over all years; equals the sum of `days`. */
  workingDays: number;
  reason: string;
  status: LeaveRequestStatus;
  decidedBy: string | null;
  decisionComment: string | null;
  decidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  days: RequestYearDays[];
}

export interface LeaveRequestInput {
  id?: string;
  employeeId: string;
  leaveTypeId: string;
  fromDate: IsoDate;
  toDate: IsoDate;
  workingDays: number;
  reason: string;
  /** Defaults to 'pending'. */
  status?: LeaveRequestStatus;
  decidedBy?: string | null;
  decisionComment?: string | null;
  decidedAt?: Date | null;
  days: RequestYearDays[];
}

export interface RequestStatusChange {
  status: LeaveRequestStatus;
  decidedBy?: string | null;
  decisionComment?: string | null;
  decidedAt?: Date | null;
}

/** Repository interface (the injection token). Implementations: PrismaLeaveRequestsRepository. */
export abstract class LeaveRequestsRepository {
  /**
   * Inserts the request and its per-year rows. Throws AppException 422 OVERLAP when a pending or
   * approved request of the same employee shares a day (inclusive). Call inside
   * UnitOfWork.runExclusive so the check and the insert cannot interleave with another request.
   */
  abstract create(input: LeaveRequestInput): Promise<LeaveRequestRecord>;
  abstract findById(id: string): Promise<LeaveRequestRecord | null>;
  /** Read inside UnitOfWork.runExclusive (writers are serialised). */
  abstract lockById(id: string): Promise<LeaveRequestRecord | null>;
  /** Newest first. */
  abstract listByEmployee(
    employeeId: string,
    status?: LeaveRequestStatus,
  ): Promise<LeaveRequestRecord[]>;
  /** Requests of the direct reports of `managerId`, newest first. */
  abstract listForManager(
    managerId: string,
    status?: LeaveRequestStatus,
  ): Promise<LeaveRequestRecord[]>;
  /** Pending or approved requests of the employee sharing at least one day (inclusive dates). */
  abstract findOverlapping(
    employeeId: string,
    fromDate: IsoDate,
    toDate: IsoDate,
    excludeId?: string,
  ): Promise<LeaveRequestRecord[]>;
  /** Returns null when the id is unknown. */
  abstract updateStatus(
    id: string,
    change: RequestStatusChange,
  ): Promise<LeaveRequestRecord | null>;
}
