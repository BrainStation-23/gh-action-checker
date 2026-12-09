import { SEED, SEED_EMPLOYEES, SEED_LEAVE_TYPES, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

const URL = '/api/v1/leave-types';
const UNKNOWN_ID = '00000000-0000-4000-9000-0000000000ff';

describe('Leave types', () => {
  let t: TestApp;
  let manager: string;
  let employee: string;

  beforeAll(async () => {
    t = await createTestApp();
    manager = await t.bearer(SEED.headProduction.email);
    employee = await t.bearer(SEED.rakib.email);
  });
  afterAll(() => t.close());

  const create = (body: unknown, auth = manager) =>
    t.http
      .post(URL)
      .set('Authorization', auth)
      .send(body as object);

  const expectValidationOn = (
    response: { status: number; body: { code: string; fields: { field: string }[] } },
    field: string,
  ) => {
    expect(response.status).toBe(422);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.fields.map((f) => f.field)).toContain(field);
  };

  describe('LM-FR-01 create, edit and list', () => {
    it('LM-FR-01 manager lists the seeded leave types', async () => {
      const response = await t.http.get(URL).set('Authorization', manager);
      expect(response.status).toBe(200);
      expect(response.body.map((x: { name: string }) => x.name)).toEqual(
        expect.arrayContaining(SEED_LEAVE_TYPES.map((x) => x.name)),
      );
    });

    it('LM-FR-01 employee can read the list', async () => {
      const response = await t.http.get(URL).set('Authorization', employee);
      expect(response.status).toBe(200);
      expect(response.body.length).toBeGreaterThanOrEqual(SEED_LEAVE_TYPES.length);
    });

    it('LM-FR-01 list without a token is 401', async () => {
      const response = await t.http.get(URL);
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('UNAUTHORIZED');
    });

    it('LM-FR-01 manager creates a leave type and gets 201', async () => {
      const response = await create({ name: 'Study Leave', daysPerYear: 5 });
      expect(response.status).toBe(201);
      expect(response.body).toEqual(
        expect.objectContaining({ name: 'Study Leave', daysPerYear: 5, id: expect.any(String) }),
      );
    });

    it('LM-FR-01 employee cannot create (403)', async () => {
      const response = await create({ name: 'Nope Leave', daysPerYear: 5 }, employee);
      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: expect.any(String),
        code: 'FORBIDDEN',
        fields: [],
      });
    });

    it('LM-FR-01 employee cannot edit (403)', async () => {
      const response = await t.http
        .patch(`${URL}/${SEED_TYPES.annual.id}`)
        .set('Authorization', employee)
        .send({ daysPerYear: 25 });
      expect(response.status).toBe(403);
    });

    it('LM-FR-01 create and edit without a token are 401', async () => {
      expect((await t.http.post(URL).send({ name: 'X', daysPerYear: 1 })).status).toBe(401);
      expect((await t.http.patch(`${URL}/${SEED_TYPES.annual.id}`).send({})).status).toBe(401);
    });

    it('LM-FR-01 manager edits name and days per year', async () => {
      const made = await create({ name: 'Edit Me', daysPerYear: 3 });
      const response = await t.http
        .patch(`${URL}/${made.body.id}`)
        .set('Authorization', manager)
        .send({ name: 'Edited', daysPerYear: 4 });
      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.objectContaining({ id: made.body.id, name: 'Edited', daysPerYear: 4 }),
      );
    });

    it('LM-FR-01 an edit may keep its own name (unique excluding itself)', async () => {
      const made = await create({ name: 'Keep Name', daysPerYear: 3 });
      const response = await t.http
        .patch(`${URL}/${made.body.id}`)
        .set('Authorization', manager)
        .send({ name: '  keep   NAME ', daysPerYear: 6 });
      expect(response.status).toBe(200);
      expect(response.body.daysPerYear).toBe(6);
    });

    it('LM-FR-01 an edit with no fields is refused with 422', async () => {
      const response = await t.http
        .patch(`${URL}/${SEED_TYPES.sick.id}`)
        .set('Authorization', manager)
        .send({});
      expect(response.status).toBe(422);
    });

    it('LM-FR-01 Bangla names round trip', async () => {
      const name = 'অসুস্থতাজনিত ছুটি';
      const made = await create({ name, daysPerYear: 8 });
      expect(made.status).toBe(201);
      const list = await t.http.get(URL).set('Authorization', employee);
      expect(list.body.find((x: { id: string }) => x.id === made.body.id).name).toBe(name);
    });
  });

  describe('LM-V-01 name rules', () => {
    it('LM-V-01 name is required', async () => {
      expectValidationOn(await create({ daysPerYear: 5 }), 'name');
      expectValidationOn(await create({ name: '   ', daysPerYear: 5 }), 'name');
    });

    it('LM-V-01 a name of 50 characters is accepted and 51 is refused', async () => {
      expect((await create({ name: 'a'.repeat(50), daysPerYear: 5 })).status).toBe(201);
      expectValidationOn(await create({ name: 'b'.repeat(51), daysPerYear: 5 }), 'name');
    });

    it('LM-V-01 length counts characters, 50 Bangla letters are accepted', async () => {
      expect((await create({ name: 'ছ'.repeat(50), daysPerYear: 5 })).status).toBe(201);
    });

    it('LM-V-01 duplicate ignoring case and spaces is 409 DUPLICATE_LEAVE_TYPE', async () => {
      const response = await create({ name: '  annual    LEAVE ', daysPerYear: 5 });
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('DUPLICATE_LEAVE_TYPE');
    });

    it('LM-V-01 a duplicate create leaves no extra balance rows', async () => {
      const before = await t.prisma.db.leaveBalance.count();
      await create({ name: 'ANNUAL leave', daysPerYear: 5 });
      expect(await t.prisma.db.leaveBalance.count()).toBe(before);
    });

    it('LM-V-01 an edit to another type name is 409', async () => {
      const response = await t.http
        .patch(`${URL}/${SEED_TYPES.sick.id}`)
        .set('Authorization', manager)
        .send({ name: 'casual  leave' });
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('DUPLICATE_LEAVE_TYPE');
    });

    it('LM-V-01 an edit with an empty or too long name is 422', async () => {
      const url = `${URL}/${SEED_TYPES.sick.id}`;
      const empty = await t.http.patch(url).set('Authorization', manager).send({ name: ' ' });
      expectValidationOn(empty, 'name');
      const long = await t.http
        .patch(url)
        .set('Authorization', manager)
        .send({ name: 'c'.repeat(51) });
      expectValidationOn(long, 'name');
    });
  });

  describe('LM-V-02 days per year', () => {
    it.each([0, 366, 1.5, -3, '5', null])('LM-V-02 days %p is refused with 422', async (days) => {
      expectValidationOn(
        await create({ name: `Days ${String(days)}`, daysPerYear: days }),
        'daysPerYear',
      );
    });

    it('LM-V-02 days missing is refused with 422', async () => {
      expectValidationOn(await create({ name: 'No Days' }), 'daysPerYear');
    });

    it('LM-V-02 days 1 and 365 are accepted', async () => {
      expect((await create({ name: 'One Day', daysPerYear: 1 })).status).toBe(201);
      expect((await create({ name: 'Full Year', daysPerYear: 365 })).status).toBe(201);
    });

    it('LM-V-02 an edit to 0 or 366 is refused with 422', async () => {
      const url = `${URL}/${SEED_TYPES.sick.id}`;
      for (const daysPerYear of [0, 366, 2.5]) {
        const response = await t.http
          .patch(url)
          .set('Authorization', manager)
          .send({ daysPerYear });
        expectValidationOn(response, 'daysPerYear');
      }
    });
  });

  describe('LM-V-05 unknown ids', () => {
    it('LM-V-05 editing an unknown leave type id is 404', async () => {
      const response = await t.http
        .patch(`${URL}/${UNKNOWN_ID}`)
        .set('Authorization', manager)
        .send({ daysPerYear: 3 });
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('NOT_FOUND');
    });

    it('LM-V-05 editing a malformed leave type id is 404', async () => {
      const response = await t.http
        .patch(`${URL}/not-a-uuid`)
        .set('Authorization', manager)
        .send({ daysPerYear: 3 });
      expect(response.status).toBe(404);
    });
  });

  describe('LM-FR-02 balances follow leave type changes', () => {
    it('LM-FR-02 creating a type gives active employees balances for this and next year only', async () => {
      const inactive = SEED.zahid;
      await t.prisma.db.employee.update({ where: { id: inactive.id }, data: { isActive: false } });
      const made = await create({ name: 'Paternity Leave', daysPerYear: 14 });
      const rows = await t.prisma.db.leaveBalance.findMany({
        where: { leaveTypeId: made.body.id },
      });
      const active = SEED_EMPLOYEES.length - 1;
      expect(rows).toHaveLength(active * 2);
      expect(new Set(rows.map((r) => r.year))).toEqual(new Set([2026, 2027]));
      expect(rows.every((r) => Number(r.allocatedDays) === 14)).toBe(true);
      expect(rows.some((r) => r.employeeId === inactive.id)).toBe(false);
      await t.prisma.db.employee.update({ where: { id: inactive.id }, data: { isActive: true } });
    });

    it('LM-FR-02 changing days per year does not alter existing balances', async () => {
      const made = await create({ name: 'Bonus Leave', daysPerYear: 10 });
      await t.http
        .patch(`${URL}/${made.body.id}`)
        .set('Authorization', manager)
        .send({ daysPerYear: 12 });
      const rows = await t.prisma.db.leaveBalance.findMany({
        where: { leaveTypeId: made.body.id },
      });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => Number(r.allocatedDays) === 10)).toBe(true);
    });
  });
});
