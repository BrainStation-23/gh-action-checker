import { AppException } from '../src/common/app-exception';
import { UnitOfWork } from '../src/common/unit-of-work';
import { BalancesRepository, availableDays } from '../src/balances/balances.repository';
import { EmployeesRepository } from '../src/employees/employees.repository';
import { LeaveRequestsRepository } from '../src/leave-requests/leave-requests.repository';
import { LeaveTypesRepository } from '../src/leave-types/leave-types.repository';
import { AuditEventsRepository } from '../src/approvals/audit-events.repository';
import { SEED, SEED_EMPLOYEES, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

describe('Repositories on the real schema (SQLite)', () => {
  let testApp: TestApp;
  let employees: EmployeesRepository;
  let types: LeaveTypesRepository;
  let balances: BalancesRepository;
  let requests: LeaveRequestsRepository;
  let events: AuditEventsRepository;
  let unitOfWork: UnitOfWork;

  beforeAll(async () => {
    testApp = await createTestApp();
    employees = testApp.app.get(EmployeesRepository);
    types = testApp.app.get(LeaveTypesRepository);
    balances = testApp.app.get(BalancesRepository);
    requests = testApp.app.get(LeaveRequestsRepository);
    events = testApp.app.get(AuditEventsRepository);
    unitOfWork = testApp.app.get(UnitOfWork);
  });
  afterAll(() => testApp.close());

  const newRequest = (employeeId: string, fromDate: string, toDate: string, workingDays = 1) => ({
    employeeId,
    leaveTypeId: SEED_TYPES.annual.id,
    fromDate,
    toDate,
    workingDays,
    reason: 'ছুটি',
    days: [{ year: 2027, workingDays }],
  });

  describe('seed data', () => {
    it('has 8 people, 3 with Bangla names, and only the Director without a manager', async () => {
      const people = await employees.listActive();
      expect(people).toHaveLength(8);
      expect(people.filter((p) => /[ঀ-৿]/.test(p.fullName))).toHaveLength(3);
      expect(people.filter((p) => p.managerId === null).map((p) => p.id)).toEqual([
        SEED.director.id,
      ]);
      expect(SEED_EMPLOYEES.map((p) => p.employeeCode)).toEqual(people.map((p) => p.employeeCode));
    });

    it('puts the Director above the top managers and managers above staff', async () => {
      const topManagers = await employees.listDirectReports(SEED.director.id);
      expect(topManagers.map((p) => p.id).sort()).toEqual(
        [SEED.headProduction.id, SEED.headMerchandising.id].sort(),
      );
      const reports = await employees.listDirectReports(SEED.headProduction.id);
      expect(reports.map((p) => p.fullName)).toEqual(['রাকিব হাসান', 'সুমাইয়া আক্তার']);
    });

    it('seeds four leave types and balances for this year and the next', async () => {
      expect(await types.list()).toHaveLength(4);
      const thisYear = await balances.listForEmployee(SEED.emily.id, 2026);
      const nextYear = await balances.listForEmployee(SEED.emily.id, 2027);
      expect(thisYear).toHaveLength(4);
      expect(nextYear).toHaveLength(4);
      expect(thisYear.every((b) => availableDays(b) === b.allocatedDays)).toBe(true);
    });

    it('finds an employee by email regardless of case', async () => {
      expect((await employees.findByEmail('EMILY.CARTER@acme-textiles.example'))?.id).toBe(
        SEED.emily.id,
      );
    });
  });

  describe('database constraints', () => {
    it('refuses a duplicate leave type name key with 409 DUPLICATE_LEAVE_TYPE', async () => {
      await expect(
        types.create({ name: 'annual  LEAVE', nameKey: 'annual leave', daysPerYear: 5 }),
      ).rejects.toMatchObject({ code: 'DUPLICATE_LEAVE_TYPE' });
    });

    it('refuses an overlapping request with 422 OVERLAP, inclusive of the last day', async () => {
      await requests.create(newRequest(SEED.michael.id, '2027-03-01', '2027-03-03', 3));
      const error = await requests
        .create(newRequest(SEED.michael.id, '2027-03-03', '2027-03-04', 2))
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppException);
      expect(error).toMatchObject({ code: 'OVERLAP' });
    });

    it('lets a cancelled request free its dates and finds overlaps only among pending or approved', async () => {
      const first = await requests.create(newRequest(SEED.zahid.id, '2027-04-05', '2027-04-06', 2));
      expect(
        await requests.findOverlapping(SEED.zahid.id, '2027-04-06', '2027-04-09'),
      ).toHaveLength(1);
      await requests.updateStatus(first.id, { status: 'cancelled' });
      expect(
        await requests.findOverlapping(SEED.zahid.id, '2027-04-06', '2027-04-09'),
      ).toHaveLength(0);
      await expect(
        requests.create(newRequest(SEED.zahid.id, '2027-04-05', '2027-04-06', 2)),
      ).resolves.toBeDefined();
    });

    it('stops the balance from being overspent at the database level', async () => {
      const balance = await balances.findOne(SEED.sumaiya.id, SEED_TYPES.sick.id, 2027);
      await expect(balances.update(balance!.id, { reservedDays: 11 })).rejects.toBeDefined();
    });

    it('refuses a decision by the request owner at the database level', async () => {
      const request = await requests.create(newRequest(SEED.emily.id, '2027-05-02', '2027-05-02'));
      await expect(
        requests.updateStatus(request.id, { status: 'approved', decidedBy: SEED.emily.id }),
      ).rejects.toBeDefined();
    });
  });

  describe('unit of work', () => {
    it('rolls back everything written inside when the block throws', async () => {
      const before = await balances.findOne(SEED.rakib.id, SEED_TYPES.unpaid.id, 2027);
      await expect(
        unitOfWork.runExclusive(async () => {
          await balances.update(before!.id, { reservedDays: 5 });
          throw new Error('stop');
        }),
      ).rejects.toThrow('stop');
      const after = await balances.findOne(SEED.rakib.id, SEED_TYPES.unpaid.id, 2027);
      expect(after).toEqual(before);
    });

    it('serialises parallel reservations on one balance so it is never overspent', async () => {
      const start = await balances.findOne(SEED.michael.id, SEED_TYPES.casual.id, 2027);
      expect(availableDays(start!)).toBe(7);

      const reserveFiveDays = () =>
        unitOfWork.runExclusive(async () => {
          const locked = await balances.lockOne(SEED.michael.id, SEED_TYPES.casual.id, 2027);
          if (availableDays(locked!) < 5)
            throw AppException.unprocessable('INSUFFICIENT_BALANCE', 'short');
          return balances.update(locked!.id, { reservedDays: locked!.reservedDays + 5 });
        });

      const results = await Promise.allSettled([
        reserveFiveDays(),
        reserveFiveDays(),
        reserveFiveDays(),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((r) => r.status === 'rejected')).toHaveLength(2);
      const end = await balances.findOne(SEED.michael.id, SEED_TYPES.casual.id, 2027);
      expect(end!.reservedDays).toBe(5);
      expect(end!.version).toBe(start!.version + 1);
    });

    it('lets an audit event be written and read back in order', async () => {
      const request = await requests.create(newRequest(SEED.emily.id, '2027-06-01', '2027-06-01'));
      await events.append({
        leaveRequestId: request.id,
        actorId: SEED.emily.id,
        action: 'created',
        fromStatus: null,
        toStatus: 'pending',
      });
      expect((await events.listForRequest(request.id)).map((e) => e.action)).toEqual(['created']);
    });
  });
});
