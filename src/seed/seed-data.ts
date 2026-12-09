/**
 * Invented seed data shared by prisma/seed.ts and the test database template.
 * All seeded accounts use ONE development password, stored only as a bcrypt hash.
 * It is for local development and tests; it must never be used outside them.
 */
import { WeekdayCode } from '../common/dates';
import { normalizeNameKey } from '../common/text';
import type { Role } from '../employees/employees.repository';

export const DEV_SEED_PASSWORD = 'ChangeMe!123';
export const SEED_BCRYPT_ROUNDS = 10;
export const DEFAULT_WEEKEND_DAYS: WeekdayCode[] = ['FRI', 'SAT'];

export interface SeedEmployee {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  role: Role;
  /** employeeCode of the manager; null only for the Director. */
  managerCode: string | null;
}

const employeeId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const leaveTypeId = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;

/** Parents come before children, so rows can be inserted in order. */
export const SEED_EMPLOYEES: SeedEmployee[] = [
  {
    id: employeeId(1),
    employeeCode: 'ACM-0001',
    fullName: 'Farhana Rahman',
    email: 'farhana.rahman@acme-textiles.example',
    role: 'manager',
    managerCode: null,
  },
  {
    id: employeeId(2),
    employeeCode: 'ACM-0002',
    fullName: 'Tanvir Ahmed',
    email: 'tanvir.ahmed@acme-textiles.example',
    role: 'manager',
    managerCode: 'ACM-0001',
  },
  {
    id: employeeId(3),
    employeeCode: 'ACM-0003',
    fullName: 'Nusrat Jahan',
    email: 'nusrat.jahan@acme-textiles.example',
    role: 'manager',
    managerCode: 'ACM-0001',
  },
  {
    id: employeeId(4),
    employeeCode: 'ACM-0004',
    fullName: 'রাকিব হাসান',
    email: 'rakib.hasan@acme-textiles.example',
    role: 'employee',
    managerCode: 'ACM-0002',
  },
  {
    id: employeeId(5),
    employeeCode: 'ACM-0005',
    fullName: 'সুমাইয়া আক্তার',
    email: 'sumaiya.akter@acme-textiles.example',
    role: 'employee',
    managerCode: 'ACM-0002',
  },
  {
    id: employeeId(6),
    employeeCode: 'ACM-0006',
    fullName: 'Michael Turner',
    email: 'michael.turner@acme-textiles.example',
    role: 'employee',
    managerCode: 'ACM-0003',
  },
  {
    id: employeeId(7),
    employeeCode: 'ACM-0007',
    fullName: 'Emily Carter',
    email: 'emily.carter@acme-textiles.example',
    role: 'employee',
    managerCode: 'ACM-0003',
  },
  {
    id: employeeId(8),
    employeeCode: 'ACM-0008',
    fullName: 'মোঃ জাহিদ ইসলাম',
    email: 'zahid.islam@acme-textiles.example',
    role: 'employee',
    managerCode: 'ACM-0003',
  },
];

/** Handy lookups for tests: SEED.director, SEED.rakib, ... (Bangla-named staff use Latin keys). */
export const SEED = {
  director: SEED_EMPLOYEES[0],
  headProduction: SEED_EMPLOYEES[1],
  headMerchandising: SEED_EMPLOYEES[2],
  rakib: SEED_EMPLOYEES[3],
  sumaiya: SEED_EMPLOYEES[4],
  michael: SEED_EMPLOYEES[5],
  emily: SEED_EMPLOYEES[6],
  zahid: SEED_EMPLOYEES[7],
} as const;

export interface SeedLeaveType {
  id: string;
  name: string;
  nameKey: string;
  daysPerYear: number;
}

const leaveType = (n: number, name: string, daysPerYear: number): SeedLeaveType => ({
  id: leaveTypeId(n),
  name,
  nameKey: normalizeNameKey(name),
  daysPerYear,
});

export const SEED_LEAVE_TYPES: SeedLeaveType[] = [
  leaveType(1, 'Annual Leave', 20),
  leaveType(2, 'Sick Leave', 10),
  leaveType(3, 'Casual Leave', 7),
  leaveType(4, 'Unpaid Leave', 30),
];

export const SEED_TYPES = {
  annual: SEED_LEAVE_TYPES[0],
  sick: SEED_LEAVE_TYPES[1],
  casual: SEED_LEAVE_TYPES[2],
  unpaid: SEED_LEAVE_TYPES[3],
} as const;

/** Balances are seeded for the current and the next calendar year. */
export function seedBalanceYears(todayYear: number): number[] {
  return [todayYear, todayYear + 1];
}
