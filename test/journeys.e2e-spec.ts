import { SEED, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

const API = '/api/v1';
const ANNUAL = SEED_TYPES.annual.id;
const CASUAL = SEED_TYPES.casual.id;
const UNKNOWN_ID = '00000000-0000-4000-8000-0000000000ff';
const BANGLA_REASON = 'পারিবারিক অনুষ্ঠানে যোগ দেওয়ার জন্য';
const INJECTIONS = [
  "'; DROP TABLE leave_requests; --",
  "' OR '1'='1",
  '"; DELETE FROM employees WHERE 1=1; --',
];

interface Body {
  [key: string]: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

describe('Cross-unit journeys (HTTP only)', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    const { db } = app.prisma;
    await db.leaveRequestEvent.deleteMany();
    await db.leaveRequest.deleteMany();
    await db.leaveBalance.updateMany({ data: { usedDays: 0, reservedDays: 0 } });
    app.clock.set('2026-12-09T04:00:00.000Z'); // Wednesday 9 Dec 2026, Dhaka
  });

  const call = async (
    as: string | null,
    method: 'get' | 'post' | 'patch',
    path: string,
    body?: object,
  ) => {
    let req = app.http[method](`${API}${path}`);
    if (as) req = req.set('Authorization', await app.bearer(as));
    return body ? req.send(body) : req;
  };
  const apply = (
    as: string,
    leaveTypeId: string,
    fromDate: string,
    toDate: string,
    reason = 'Family visit',
  ) => call(as, 'post', '/leave-requests', { leaveTypeId, fromDate, toDate, reason });
  const approve = (as: string, id: string, comment?: string) =>
    call(as, 'post', `/leave-requests/${id}/approve`, comment ? { comment } : {});
  const reject = (as: string, id: string, comment = 'Not possible that week') =>
    call(as, 'post', `/leave-requests/${id}/reject`, { comment });
  const balance = async (as: string, leaveTypeId: string, year: number) => {
    const res = await call(as, 'get', `/balances?year=${year}`);
    expect(res.status).toBe(200);
    return (res.body as Body[]).find((b) => b.leaveTypeId === leaveTypeId)!;
  };
  const expectErrorShape = (res: { status: number; body: Body }, status: number, code?: string) => {
    expect(res.status).toBe(status);
    expect(Object.keys(res.body).sort()).toEqual(['code', 'error', 'fields']);
    expect(typeof res.body.error).toBe('string');
    expect(typeof res.body.code).toBe('string');
    expect(Array.isArray(res.body.fields)).toBe(true);
    if (code) expect(res.body.code).toBe(code);
  };

  describe('journey 1: apply, preview, approve, balances, letter', () => {
    it('LM-FR-03 LM-FR-06 LM-FR-07 Thu to Sat counts only Thursday, manager approves, balances move, letter has no placeholder', async () => {
      const rakib = SEED.rakib.email;
      const manager = SEED.headProduction.email;
      // Thu 17 Dec to Sat 19 Dec 2026: Friday and Saturday are weekend, so 1 working day.
      const preview = await call(rakib, 'post', '/leave-requests/preview', {
        leaveTypeId: ANNUAL,
        fromDate: '2026-12-17',
        toDate: '2026-12-19',
      });
      expect(preview.status).toBe(200);
      expect(preview.body.workingDays).toBe(1);
      expect(preview.body.perYear).toEqual([
        expect.objectContaining({ year: 2026, workingDays: 1, available: 20 }),
      ]);
      expect(preview.body.sufficient).toBe(true);
      expect((await call(rakib, 'get', '/leave-requests')).body).toEqual([]); // preview stores nothing

      const created = await apply(rakib, ANNUAL, '2026-12-17', '2026-12-19');
      expect(created.status).toBe(201);
      expect(created.body).toEqual(expect.objectContaining({ status: 'pending', workingDays: 1 }));
      expect(await balance(rakib, ANNUAL, 2026)).toEqual(
        expect.objectContaining({
          entitlementDays: 20,
          usedDays: 0,
          pendingDays: 1,
          availableDays: 19,
        }),
      );

      // Letter is not available while pending.
      expectErrorShape(
        await call(rakib, 'get', `/leave-requests/${created.body.id}/letter`),
        409,
        'NOT_APPROVED',
      );

      const inbox = await call(manager, 'get', '/leave-requests/inbox');
      expect(inbox.body.map((r: Body) => r.id)).toContain(created.body.id);

      const approved = await approve(manager, created.body.id, 'Approved, enjoy');
      expect(approved.status).toBe(200);
      expect(approved.body).toEqual(
        expect.objectContaining({
          status: 'approved',
          decidedBy: SEED.headProduction.id,
          decisionComment: 'Approved, enjoy',
        }),
      );
      expect(await balance(rakib, ANNUAL, 2026)).toEqual(
        expect.objectContaining({ usedDays: 1, pendingDays: 0, availableDays: 19 }),
      );

      const letter = await call(rakib, 'get', `/leave-requests/${created.body.id}/letter`);
      expect(letter.status).toBe(200);
      expect(letter.headers['content-type']).toBe('text/html; charset=utf-8');
      expect(letter.text).not.toContain('{{');
      expect(letter.text).toContain('Annual Leave');
      expect(letter.text).toContain('2026-12-17');
      expect(letter.text).toContain('2026-12-19');
      // The manager can download it as well.
      expect((await call(manager, 'get', `/leave-requests/${created.body.id}/letter`)).status).toBe(
        200,
      );
    });
  });

  describe('journey 2: the spreadsheet lied', () => {
    it('LM-E-03 a request starting on the last day of an existing one is refused as an overlap', async () => {
      const first = await apply(SEED.rakib.email, ANNUAL, '2026-12-20', '2026-12-24');
      expect(first.status).toBe(201);
      const overlap = await apply(SEED.rakib.email, ANNUAL, '2026-12-24', '2026-12-27');
      expectErrorShape(overlap, 422, 'OVERLAP');
      const next = await apply(SEED.rakib.email, ANNUAL, '2026-12-25', '2026-12-26');
      expect(next.status).toBe(422); // Friday and Saturday only: no working days
      expect(next.body.code).toBe('NO_WORKING_DAYS');
      expect((await apply(SEED.rakib.email, ANNUAL, '2026-12-27', '2026-12-28')).status).toBe(201);
    });

    it('LM-E-02 a request over the remaining balance is refused while a pending one reserves it', async () => {
      // Casual leave has 7 days. Pending 5 (Sun 13 to Thu 17 Dec) leaves 2.
      expect((await apply(SEED.michael.email, CASUAL, '2026-12-13', '2026-12-17')).status).toBe(
        201,
      );
      const tooMany = await apply(SEED.michael.email, CASUAL, '2026-12-20', '2026-12-24');
      expectErrorShape(tooMany, 422, 'INSUFFICIENT_BALANCE');
      // Exactly the remaining 2 days is accepted.
      expect((await apply(SEED.michael.email, CASUAL, '2026-12-20', '2026-12-21')).status).toBe(
        201,
      );
      expect((await balance(SEED.michael.email, CASUAL, 2026)).availableDays).toBe(0);
    });

    it('LM-E-05 a manager cannot approve their own request nor one of a non-report', async () => {
      const own = await apply(SEED.headProduction.email, ANNUAL, '2026-12-14', '2026-12-15');
      expect(own.status).toBe(201);
      expectErrorShape(await approve(SEED.headProduction.email, own.body.id), 403, 'FORBIDDEN');
      expectErrorShape(await reject(SEED.headProduction.email, own.body.id), 403, 'FORBIDDEN');

      const rakib = await apply(SEED.rakib.email, ANNUAL, '2026-12-14', '2026-12-15');
      expectErrorShape(
        await approve(SEED.headMerchandising.email, rakib.body.id),
        403,
        'FORBIDDEN',
      );
      // Rakib is still pending and nothing was used.
      expect((await balance(SEED.rakib.email, ANNUAL, 2026)).usedDays).toBe(0);
      // The Director approves the manager's request.
      expect((await approve(SEED.director.email, own.body.id)).status).toBe(200);
    });

    it('LM-FR-04 LM-E-06 LM-E-07 a rejected request releases the reserve and a later request fits; decided requests cannot be decided or cancelled again', async () => {
      const rakib = SEED.rakib.email;
      const first = await apply(rakib, CASUAL, '2026-12-13', '2026-12-17'); // 5 of 7
      expectErrorShape(
        await apply(rakib, CASUAL, '2026-12-20', '2026-12-24'),
        422,
        'INSUFFICIENT_BALANCE',
      );

      const rejected = await reject(
        SEED.headProduction.email,
        first.body.id,
        'Team is short that week',
      );
      expect(rejected.status).toBe(200);
      expect(rejected.body).toEqual(
        expect.objectContaining({ status: 'rejected', decisionComment: 'Team is short that week' }),
      );
      expect(await balance(rakib, CASUAL, 2026)).toEqual(
        expect.objectContaining({ usedDays: 0, pendingDays: 0, availableDays: 7 }),
      );

      const later = await apply(rakib, CASUAL, '2026-12-20', '2026-12-24');
      expect(later.status).toBe(201);
      expectErrorShape(await reject(SEED.headProduction.email, first.body.id), 409, 'NOT_PENDING');
      expect((await approve(SEED.headProduction.email, later.body.id)).status).toBe(200);
      expectErrorShape(
        await call(rakib, 'post', `/leave-requests/${later.body.id}/cancel`),
        409,
        'NOT_PENDING_CANCEL',
      );
      expect((await balance(rakib, CASUAL, 2026)).usedDays).toBe(5);
    });

    it('LM-FR-04 a cancelled pending request releases its reserve and the manager inbox drops it', async () => {
      const made = await apply(SEED.rakib.email, ANNUAL, '2026-12-14', '2026-12-17');
      const cancelled = await call(
        SEED.rakib.email,
        'post',
        `/leave-requests/${made.body.id}/cancel`,
      );
      expect(cancelled.status).toBe(200);
      expect(cancelled.body.status).toBe('cancelled');
      expect((await balance(SEED.rakib.email, ANNUAL, 2026)).pendingDays).toBe(0);
      expect((await call(SEED.headProduction.email, 'get', '/leave-requests/inbox')).body).toEqual(
        [],
      );
    });
  });

  describe('journey 3: year end split', () => {
    it('LM-E-04 28 Dec to 3 Jan splits 4 and 1 working days, reserves then deducts per year', async () => {
      const preview = await call(SEED.sumaiya.email, 'post', '/leave-requests/preview', {
        leaveTypeId: ANNUAL,
        fromDate: '2026-12-28',
        toDate: '2027-01-03',
      });
      expect(preview.status).toBe(200);
      expect(preview.body.workingDays).toBe(5);
      expect(preview.body.perYear.map((p: Body) => [p.year, p.workingDays])).toEqual([
        [2026, 4],
        [2027, 1],
      ]);

      const created = await apply(SEED.sumaiya.email, ANNUAL, '2026-12-28', '2027-01-03');
      expect(created.status).toBe(201);
      expect(created.body.days.map((d: Body) => [d.year, d.workingDays])).toEqual([
        [2026, 4],
        [2027, 1],
      ]);
      expect(await balance(SEED.sumaiya.email, ANNUAL, 2026)).toEqual(
        expect.objectContaining({ pendingDays: 4, usedDays: 0 }),
      );
      expect(await balance(SEED.sumaiya.email, ANNUAL, 2027)).toEqual(
        expect.objectContaining({ pendingDays: 1, usedDays: 0 }),
      );

      expect((await approve(SEED.headProduction.email, created.body.id)).status).toBe(200);
      expect(await balance(SEED.sumaiya.email, ANNUAL, 2026)).toEqual(
        expect.objectContaining({ pendingDays: 0, usedDays: 4, availableDays: 16 }),
      );
      expect(await balance(SEED.sumaiya.email, ANNUAL, 2027)).toEqual(
        expect.objectContaining({ pendingDays: 0, usedDays: 1, availableDays: 19 }),
      );
    });

    it('LM-E-04 refused when the first year is short, and nothing is reserved', async () => {
      // Casual: 7 days. 5 pending in 2026 leaves 2; the split needs 4 in 2026.
      expect((await apply(SEED.emily.email, CASUAL, '2026-12-13', '2026-12-17')).status).toBe(201);
      const refused = await apply(SEED.emily.email, CASUAL, '2026-12-28', '2027-01-03');
      expectErrorShape(refused, 422, 'INSUFFICIENT_BALANCE');
      expect((await balance(SEED.emily.email, CASUAL, 2027)).pendingDays).toBe(0);
    });

    it('LM-E-04 refused when the second year is short, and nothing is reserved', async () => {
      // 20 working days from Sun 10 Jan to Thu 4 Feb 2027 use all of the 2027 annual balance.
      const fill = await apply(SEED.zahid.email, ANNUAL, '2027-01-10', '2027-02-04');
      expect(fill.status).toBe(201);
      expect(fill.body.workingDays).toBe(20);
      const refused = await apply(SEED.zahid.email, ANNUAL, '2026-12-28', '2027-01-03');
      expectErrorShape(refused, 422, 'INSUFFICIENT_BALANCE');
      expect((await balance(SEED.zahid.email, ANNUAL, 2026)).pendingDays).toBe(0);
    });
  });

  describe('journey 4: Bangla end to end', () => {
    it('LM-E-09 Bangla name and reason survive apply, list, inbox and letter', async () => {
      const rakib = SEED.rakib.email; // name: রাকিব হাসান
      const made = await apply(rakib, ANNUAL, '2026-12-14', '2026-12-15', BANGLA_REASON);
      expect(made.status).toBe(201);
      expect(made.body.reason).toBe(BANGLA_REASON);

      const mine = await call(rakib, 'get', '/leave-requests');
      expect(mine.body[0].reason).toBe(BANGLA_REASON);
      const me = await call(rakib, 'get', '/me');
      expect(me.body.fullName).toBe('রাকিব হাসান');

      const inbox = await call(SEED.headProduction.email, 'get', '/leave-requests/inbox');
      expect(inbox.body[0]).toEqual(
        expect.objectContaining({ employeeName: 'রাকিব হাসান', reason: BANGLA_REASON }),
      );

      expect(
        (await approve(SEED.headProduction.email, made.body.id, 'অনুমোদিত')).body.decisionComment,
      ).toBe('অনুমোদিত');
      const letter = await call(rakib, 'get', `/leave-requests/${made.body.id}/letter`);
      expect(letter.status).toBe(200);
      expect(letter.headers['content-type']).toContain('charset=utf-8');
      expect(letter.text).toContain('রাকিব হাসান');
      expect(letter.text).not.toContain('{{');
      expect(letter.text).not.toContain('�');
    });

    it('LM-V-04 a 500 character Bangla reason is accepted and 501 is refused', async () => {
      const ok = await apply(
        SEED.sumaiya.email,
        ANNUAL,
        '2026-12-14',
        '2026-12-14',
        'অ'.repeat(500),
      );
      expect(ok.status).toBe(201);
      expect(ok.body.reason).toHaveLength(500);
      const tooLong = await apply(
        SEED.sumaiya.email,
        ANNUAL,
        '2026-12-15',
        '2026-12-15',
        'অ'.repeat(501),
      );
      expectErrorShape(tooLong, 422);
      expect(tooLong.body.fields.map((f: Body) => f.field)).toContain('reason');
    });
  });

  describe('journey 5: authentication, other people, one error shape', () => {
    it('LM-SRS-001 LM-SRS-NFR-02 every protected route answers 401 without a token, in the single error shape', async () => {
      const routes: ['get' | 'post' | 'patch', string][] = [
        ['get', '/me'],
        ['get', '/balances'],
        ['get', '/leave-types'],
        ['post', '/leave-types'],
        ['patch', `/leave-types/${ANNUAL}`],
        ['get', '/leave-requests'],
        ['post', '/leave-requests'],
        ['post', '/leave-requests/preview'],
        ['get', '/leave-requests/inbox'],
        ['post', `/leave-requests/${UNKNOWN_ID}/approve`],
        ['post', `/leave-requests/${UNKNOWN_ID}/reject`],
        ['post', `/leave-requests/${UNKNOWN_ID}/cancel`],
        ['get', `/leave-requests/${UNKNOWN_ID}/letter`],
      ];
      for (const [method, path] of routes) {
        const res = await call(null, method, path, method === 'get' ? undefined : {});
        expectErrorShape(res, 401, 'UNAUTHORIZED');
      }
      const garbage = await app.http.get(`${API}/me`).set('Authorization', 'Bearer not.a.token');
      expectErrorShape(garbage, 401);
    });

    it("LM-V-05 LM-SRS-021 other people's records answer 404, the same as unknown ids", async () => {
      const made = await apply(SEED.rakib.email, ANNUAL, '2026-12-14', '2026-12-15');
      const id = made.body.id;
      await approve(SEED.headProduction.email, id);

      const michael = SEED.michael.email;
      expectErrorShape(
        await call(michael, 'get', `/leave-requests/${id}/letter`),
        404,
        'NOT_FOUND',
      );
      expectErrorShape(
        await call(michael, 'post', `/leave-requests/${id}/cancel`),
        404,
        'NOT_FOUND',
      );
      expectErrorShape(
        await call(SEED.headMerchandising.email, 'post', `/leave-requests/${id}/approve`, {}),
        403,
        'FORBIDDEN',
      ); // LM-E-05: a manager deciding a non-report
      expectErrorShape(
        await call(michael, 'get', `/balances?employeeId=${SEED.rakib.id}`),
        404,
        'NOT_FOUND',
      );
      expectErrorShape(
        await call(michael, 'get', `/leave-requests/${UNKNOWN_ID}/letter`),
        404,
        'NOT_FOUND',
      );
      expect((await call(michael, 'get', '/leave-requests')).body).toEqual([]);
      expect(
        (await call(SEED.headMerchandising.email, 'get', '/leave-requests/inbox')).body,
      ).toEqual([]);
    });

    it('LM-SRS-028 validation, role, conflict and unknown-type failures all use { error, code, fields }', async () => {
      const failures = [
        await call(SEED.rakib.email, 'post', '/leave-requests', {
          leaveTypeId: ANNUAL,
          fromDate: '2026-02-30',
          toDate: 'x',
          reason: '',
        }),
        await call(SEED.rakib.email, 'post', '/leave-requests', {
          leaveTypeId: ANNUAL,
          fromDate: '2026-12-01',
          toDate: '2026-12-02',
          reason: 'past',
        }),
        await apply(SEED.rakib.email, UNKNOWN_ID, '2026-12-14', '2026-12-15'),
        await call(SEED.rakib.email, 'post', '/leave-types', { name: 'X', daysPerYear: 3 }),
        await call(SEED.rakib.email, 'get', '/leave-requests/inbox'),
        await call(null, 'post', '/auth/login', { email: SEED.rakib.email, password: 'wrong' }),
        await call(null, 'post', '/auth/login', { email: 'not-an-email' }),
        await call(SEED.headProduction.email, 'post', `/leave-requests/${UNKNOWN_ID}/reject`, {
          comment: ' ',
        }),
      ];
      failures.forEach((res) => expectErrorShape(res, res.status));
      expect(failures.map((f) => f.status)).toEqual([422, 422, 404, 403, 403, 401, 422, 422]);
      expect(failures[0].body.fields.length).toBeGreaterThanOrEqual(2);
      expect(failures[2].body.fields).toEqual([]);
      expect(failures[5].body.fields).toEqual([]);
    });
  });

  describe('journey 6: SQL looking text stays data', () => {
    it.each(INJECTIONS)(
      'LM-NFR-05 reason and decision comment %j are stored and returned unchanged, tables survive',
      async (text) => {
        const made = await apply(SEED.rakib.email, ANNUAL, '2026-12-14', '2026-12-15', text);
        expect(made.status).toBe(201);
        expect(made.body.reason).toBe(text);
        const rejected = await reject(SEED.headProduction.email, made.body.id, text);
        expect(rejected.body.decisionComment).toBe(text);
        const list = await call(SEED.rakib.email, 'get', '/leave-requests');
        expect(list.body).toHaveLength(1);
        expect(list.body[0].reason).toBe(text);
        expect(
          (await call(SEED.rakib.email, 'get', '/balances?year=2026')).body.length,
        ).toBeGreaterThan(0);
      },
    );

    it('LM-V-01 a leave type named like SQL and HTML is saved as text and escaped in the letter', async () => {
      const name = "x'); DROP TABLE leave_types;--<b>";
      const created = await call(SEED.headProduction.email, 'post', '/leave-types', {
        name,
        daysPerYear: 5,
      });
      expect(created.status).toBe(201);
      expect(created.body.name).toBe(name);
      const list = await call(SEED.headProduction.email, 'get', '/leave-types');
      expect(list.body.map((t: Body) => t.name)).toContain(name);
      expect(list.body.length).toBeGreaterThanOrEqual(5);

      // Balance rows exist only through seed, so use an existing type for the letter and check escaping of the reason path.
      const made = await apply(
        SEED.rakib.email,
        ANNUAL,
        '2026-12-14',
        '2026-12-14',
        '<script>alert(1)</script>',
      );
      await approve(SEED.headProduction.email, made.body.id);
      const letter = await call(SEED.rakib.email, 'get', `/leave-requests/${made.body.id}/letter`);
      expect(letter.status).toBe(200);
      expect(letter.text).not.toContain('<script>alert(1)</script>');
    });

    it('LM-SRS-001 injection in login fields is refused as bad credentials, never a server error', async () => {
      const res = await call(null, 'post', '/auth/login', {
        email: SEED.rakib.email,
        password: "' OR '1'='1",
      });
      expectErrorShape(res, 401, 'INVALID_CREDENTIALS');
      const res2 = await call(null, 'post', '/auth/login', {
        email: "admin'--@x.example",
        password: 'x',
      });
      expectErrorShape(res2, res2.status);
      expect([401, 422]).toContain(res2.status);
    });
  });
});
