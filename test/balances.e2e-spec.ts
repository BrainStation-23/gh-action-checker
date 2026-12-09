import { BalancesService } from '../src/balances/balances.service';
import { UnitOfWork } from '../src/common/unit-of-work';
import { SEED, SEED_LEAVE_TYPES, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

const URL = '/api/v1/balances';
const UNKNOWN_ID = '00000000-0000-4000-8000-0000000000ff';

describe('Balances', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());

  const get = async (email: string, query = '') =>
    t.http.get(`${URL}${query}`).set('Authorization', await t.bearer(email));

  describe('LM-FR-02 yearly balance per employee per type', () => {
    it('LM-FR-02 an employee sees one balance per type for the current year with all numbers', async () => {
      const response = await get(SEED.michael.email);
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(SEED_LEAVE_TYPES.length);
      const annual = response.body.find(
        (b: { leaveTypeId: string }) => b.leaveTypeId === SEED_TYPES.annual.id,
      );
      expect(annual).toEqual({
        leaveTypeId: SEED_TYPES.annual.id,
        leaveTypeName: 'Annual Leave',
        year: 2026,
        entitlementDays: 20,
        usedDays: 0,
        pendingDays: 0,
        availableDays: 20,
      });
    });

    it('LM-FR-02 the next year has its own balances', async () => {
      const response = await get(SEED.michael.email, '?year=2027');
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(SEED_LEAVE_TYPES.length);
      expect(response.body.every((b: { year: number }) => b.year === 2027)).toBe(true);
    });

    it('LM-FR-02 a year without rows is an empty list', async () => {
      const response = await get(SEED.michael.email, '?year=2030');
      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it('LM-FR-02 available is entitlement minus used minus pending', async () => {
      await t.prisma.db.leaveBalance.updateMany({
        where: { employeeId: SEED.emily.id, leaveTypeId: SEED_TYPES.sick.id, year: 2026 },
        data: { usedDays: 3, reservedDays: 2 },
      });
      const response = await get(SEED.emily.email);
      const sick = response.body.find(
        (b: { leaveTypeId: string }) => b.leaveTypeId === SEED_TYPES.sick.id,
      );
      expect(sick).toEqual(
        expect.objectContaining({
          entitlementDays: 10,
          usedDays: 3,
          pendingDays: 2,
          availableDays: 5,
        }),
      );
    });

    it('LM-FR-02 a manager also sees their own balances', async () => {
      const response = await get(SEED.headProduction.email);
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(SEED_LEAVE_TYPES.length);
    });

    it('LM-FR-02 only own balances are returned, never another employee rows', async () => {
      const response = await get(SEED.rakib.email);
      expect(response.status).toBe(200);
      const rakib = await t.prisma.db.leaveBalance.count({
        where: { employeeId: SEED.rakib.id, year: 2026 },
      });
      expect(response.body).toHaveLength(rakib);
    });

    it('LM-FR-02 without a token is 401', async () => {
      const response = await t.http.get(URL);
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('UNAUTHORIZED');
    });

    it('LM-FR-02 an invalid year is refused with 422', async () => {
      for (const query of ['?year=abc', '?year=1999', '?year=2026.5']) {
        const response = await get(SEED.rakib.email, query);
        expect(response.status).toBe(422);
        expect(response.body.code).toBe('VALIDATION_FAILED');
      }
    });

    it('LM-FR-02 the service creates a missing year on demand from days per year', async () => {
      const service = t.app.get(BalancesService);
      const unit = t.app.get(UnitOfWork);
      const row = await unit.runExclusive(() =>
        service.getOrCreate(SEED.zahid.id, SEED_TYPES.casual.id, 2031),
      );
      expect(row).toEqual(
        expect.objectContaining({ year: 2031, allocatedDays: 7, usedDays: 0, reservedDays: 0 }),
      );
      const again = await unit.runExclusive(() =>
        service.getOrCreate(SEED.zahid.id, SEED_TYPES.casual.id, 2031),
      );
      expect(again.id).toBe(row.id);
    });
  });

  describe('LM-V-05 unknown employee id', () => {
    it('LM-V-05 own employee id is accepted', async () => {
      const response = await get(SEED.rakib.email, `?employeeId=${SEED.rakib.id}`);
      expect(response.status).toBe(200);
    });

    it('LM-V-05 an unknown employee id is 404', async () => {
      const response = await get(SEED.rakib.email, `?employeeId=${UNKNOWN_ID}`);
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('NOT_FOUND');
    });

    it('LM-V-05 another existing employee id is 404 for an employee', async () => {
      const response = await get(SEED.rakib.email, `?employeeId=${SEED.sumaiya.id}`);
      expect(response.status).toBe(404);
    });

    it('LM-V-05 another existing employee id is 404 for a manager too', async () => {
      const response = await get(SEED.headProduction.email, `?employeeId=${SEED.rakib.id}`);
      expect(response.status).toBe(404);
    });

    it('LM-V-05 a malformed employee id is 404', async () => {
      const response = await get(SEED.rakib.email, '?employeeId=nope');
      expect(response.status).toBe(404);
    });

    it('LM-V-05 the service answers 404 for an unknown leave type or employee on demand', async () => {
      const service = t.app.get(BalancesService);
      const unit = t.app.get(UnitOfWork);
      await expect(
        unit.runExclusive(() => service.getOrCreate(SEED.rakib.id, UNKNOWN_ID, 2031)),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        unit.runExclusive(() => service.getOrCreate(UNKNOWN_ID, SEED_TYPES.annual.id, 2031)),
      ).rejects.toMatchObject({ status: 404 });
    });
  });
});
