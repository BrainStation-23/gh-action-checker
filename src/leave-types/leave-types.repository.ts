export interface LeaveTypeRecord {
  id: string;
  name: string;
  /** Lower-case, trimmed, inner spaces collapsed (see common/text.ts). Unique. */
  nameKey: string;
  daysPerYear: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeaveTypeInput {
  name: string;
  nameKey: string;
  daysPerYear: number;
}

/** Repository interface (the injection token). Implementations: PrismaLeaveTypesRepository. */
export abstract class LeaveTypesRepository {
  abstract findById(id: string): Promise<LeaveTypeRecord | null>;
  abstract findByNameKey(nameKey: string): Promise<LeaveTypeRecord | null>;
  /** Ordered by name. */
  abstract list(): Promise<LeaveTypeRecord[]>;
  /** Throws AppException 409 DUPLICATE_LEAVE_TYPE when the name key exists. */
  abstract create(input: LeaveTypeInput, id?: string): Promise<LeaveTypeRecord>;
  /** Throws AppException 409 DUPLICATE_LEAVE_TYPE when the new name key belongs to another type. */
  abstract update(id: string, patch: Partial<LeaveTypeInput>): Promise<LeaveTypeRecord | null>;
  abstract lockById(id: string): Promise<LeaveTypeRecord | null>;
}
