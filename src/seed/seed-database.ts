import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { insertMissingBalances } from '../balances/insert-missing-balances';
import { addDays, IsoDate, toDbDate, WeekdayCode, yearOf } from '../common/dates';
import { buildWorkingRange, WorkingRange } from './demo-requests';
import {
  DEFAULT_WEEKEND_DAYS,
  DEV_SEED_PASSWORD,
  SEED,
  SEED_BCRYPT_ROUNDS,
  SEED_EMPLOYEES,
  SEED_LEAVE_TYPES,
  SEED_TYPES,
  seedBalanceYears,
} from './seed-data';

export interface SeedOptions {
  /** Today in Asia/Dhaka; decides which years get balances. */
  today: IsoDate;
  /** Adds one approved and one pending request for Rakib so the web page is not empty. */
  includeDemoRequests?: boolean;
  weekendDays?: WeekdayCode[];
}

const DEMO_APPROVED_DAYS = 2;
const DEMO_PENDING_DAYS = 3;
const DEMO_APPROVED_OFFSET_DAYS = 7;
const DEMO_PENDING_OFFSET_DAYS = 21;

/** Idempotent: safe to run again; existing balances and requests are left as they are. */
export async function seedDatabase(prisma: PrismaClient, options: SeedOptions): Promise<void> {
  const passwordHash = await bcrypt.hash(DEV_SEED_PASSWORD, SEED_BCRYPT_ROUNDS);
  await seedEmployees(prisma, passwordHash);
  await seedLeaveTypes(prisma);
  await seedBalances(prisma, yearOf(options.today));
  if (options.includeDemoRequests) await seedDemoRequests(prisma, options);
}

async function seedEmployees(prisma: PrismaClient, passwordHash: string): Promise<void> {
  const idByCode = new Map(SEED_EMPLOYEES.map((person) => [person.employeeCode, person.id]));
  for (const person of SEED_EMPLOYEES) {
    const { managerCode, ...fields } = person;
    const managerId = managerCode ? (idByCode.get(managerCode) ?? null) : null;
    await prisma.employee.upsert({
      where: { id: person.id },
      create: { ...fields, managerId, passwordHash },
      update: { ...fields, managerId },
    });
  }
}

async function seedLeaveTypes(prisma: PrismaClient): Promise<void> {
  for (const type of SEED_LEAVE_TYPES) {
    await prisma.leaveType.upsert({ where: { id: type.id }, create: type, update: {} });
  }
}

async function seedBalances(prisma: PrismaClient, todayYear: number): Promise<void> {
  const data = seedBalanceYears(todayYear).flatMap((year) =>
    SEED_EMPLOYEES.flatMap((person) =>
      SEED_LEAVE_TYPES.map((type) => ({
        employeeId: person.id,
        leaveTypeId: type.id,
        year,
        allocatedDays: type.daysPerYear,
      })),
    ),
  );
  await insertMissingBalances(prisma, data);
}

async function seedDemoRequests(prisma: PrismaClient, options: SeedOptions): Promise<void> {
  if ((await prisma.leaveRequest.count({ where: { employeeId: SEED.rakib.id } })) > 0) return;
  const weekend = options.weekendDays ?? DEFAULT_WEEKEND_DAYS;
  const approved = buildWorkingRange(
    addDays(options.today, DEMO_APPROVED_OFFSET_DAYS),
    DEMO_APPROVED_DAYS,
    weekend,
  );
  const pending = buildWorkingRange(
    addDays(approved.toDate, DEMO_PENDING_OFFSET_DAYS),
    DEMO_PENDING_DAYS,
    weekend,
  );
  await createDemoRequest(prisma, approved, SEED_TYPES.casual.id, 'approved', 'Family event');
  await createDemoRequest(prisma, pending, SEED_TYPES.annual.id, 'pending', 'পারিবারিক ভ্রমণ');
}

async function createDemoRequest(
  prisma: PrismaClient,
  range: WorkingRange,
  leaveTypeId: string,
  status: 'approved' | 'pending',
  reason: string,
): Promise<void> {
  const isApproved = status === 'approved';
  await prisma.leaveRequest.create({
    data: {
      employeeId: SEED.rakib.id,
      leaveTypeId,
      fromDate: toDbDate(range.fromDate),
      toDate: toDbDate(range.toDate),
      workingDays: range.workingDays,
      reason,
      status,
      ...(isApproved && {
        decidedBy: SEED.headProduction.id,
        decisionComment: 'Approved',
        decidedAt: new Date(),
      }),
      days: { create: range.days },
      events: {
        create: [
          { actorId: SEED.rakib.id, action: 'created', fromStatus: null, toStatus: 'pending' },
          ...(isApproved
            ? [
                {
                  actorId: SEED.headProduction.id,
                  action: 'approved',
                  fromStatus: 'pending',
                  toStatus: 'approved',
                },
              ]
            : []),
        ],
      },
    },
  });
  for (const { year, workingDays } of range.days) {
    await prisma.leaveBalance.update({
      where: { employeeId_leaveTypeId_year: { employeeId: SEED.rakib.id, leaveTypeId, year } },
      data: isApproved
        ? { usedDays: { increment: workingDays }, version: { increment: 1 } }
        : { reservedDays: { increment: workingDays }, version: { increment: 1 } },
    });
  }
}
