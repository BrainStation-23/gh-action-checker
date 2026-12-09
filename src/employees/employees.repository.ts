export type Role = 'employee' | 'manager';

export interface EmployeeRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  managerId: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type EmployeeInput = Omit<EmployeeRecord, 'createdAt' | 'updatedAt'>;

/** Repository interface (the injection token). Implementations: PrismaEmployeesRepository. */
export abstract class EmployeesRepository {
  abstract findById(id: string): Promise<EmployeeRecord | null>;
  /** Case-insensitive (emails are stored lower-case). */
  abstract findByEmail(email: string): Promise<EmployeeRecord | null>;
  abstract findByCode(employeeCode: string): Promise<EmployeeRecord | null>;
  abstract listActive(): Promise<EmployeeRecord[]>;
  abstract listDirectReports(managerId: string): Promise<EmployeeRecord[]>;
  /** Read inside UnitOfWork.runExclusive (the unit of work serialises writers). */
  abstract lockById(id: string): Promise<EmployeeRecord | null>;
  /** Insert or update by `id` (used by the seed). */
  abstract upsert(input: EmployeeInput): Promise<EmployeeRecord>;
}
