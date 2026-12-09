import type { LeaveRequestStatus } from '../leave-requests/leave-requests.repository';

export type AuditAction = 'created' | 'cancelled' | 'approved' | 'rejected';

export interface AuditEventInput {
  leaveRequestId: string;
  actorId: string;
  action: AuditAction;
  /** null for `created`. */
  fromStatus: LeaveRequestStatus | null;
  toStatus: LeaveRequestStatus;
}

export interface AuditEventRecord extends AuditEventInput {
  id: string;
  createdAt: Date;
}

/** Append-only. Repository interface (the injection token). Implementation: PrismaAuditEventsRepository. */
export abstract class AuditEventsRepository {
  abstract append(input: AuditEventInput): Promise<AuditEventRecord>;
  /** Oldest first. */
  abstract listForRequest(leaveRequestId: string): Promise<AuditEventRecord[]>;
}
