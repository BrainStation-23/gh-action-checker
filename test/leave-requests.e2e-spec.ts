import { AuditEventsRepository } from '../src/approvals/audit-events.repository';
import { BalancesRepository } from '../src/balances/balances.repository';
import { LeaveRequestsRepository } from '../src/leave-requests/leave-requests.repository';
import { SEED, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

const URL = '/api/v1/leave-requests';
/** Today in the test clock is Wednesday 2026-12-09 (Dhaka); the weekend is Friday and Saturday. */
const SUN = '2026-12-13';
const TUE = '2026-12-15';
const THU = '2026-12-17';

interface FieldError {
  field: string;
}

describe('Apply, preview, list and cancel leave', () => {
  let testApp: TestApp;
  let rakib: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    rakib = await testApp.bearer(SEED.rakib.email);
  });
  afterEach(() => testApp.close());

  const apply = (
    body: Record<string, unknown>,
    token: string = rakib,
  ): ReturnType<typeof testApp.http.post> =>
    testApp.http.post(URL).set('Authorization', token).send(body);

  const body = (fromDate: string, toDate: string, extra: Record<string, unknown> = {}) => ({
    leaveTypeId: SEED_TYPES.casual.id,
    fromDate,
    toDate,
    reason: 'Family visit',
    ...extra,
  });

  const balance = (year: number, type = SEED_TYPES.casual.id) =>
    testApp.app.get(BalancesRepository).findOne(SEED.rakib.id, type, year);

  const fieldsOf = (response: { body: { fields: FieldError[] } }) =>
    response.body.fields.map((f) => f.field);

  describe('LM-FR-03 apply and preview', () => {
    it('LM-FR-03 previews working days and available balance without storing anything', async () => {
      const response = await testApp.http
        .post(`${URL}/preview`)
        .set('Authorization', rakib)
        .send({ leaveTypeId: SEED_TYPES.casual.id, fromDate: SUN, toDate: THU });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.objectContaining({
          workingDays: 5,
          available: 7,
          sufficient: true,
          perYear: [{ year: 2026, workingDays: 5, available: 7 }],
        }),
      );
      const list = await testApp.http.get(URL).set('Authorization', rakib);
      expect(list.body).toEqual([]);
      expect((await balance(2026))?.reservedDays).toBe(0);
    });

    it('LM-FR-03 preview does not count the weekend and reports a short balance without refusing', async () => {
      const response = await testApp.http
        .post(`${URL}/preview`)
        .set('Authorization', rakib)
        .send({ leaveTypeId: SEED_TYPES.casual.id, fromDate: SUN, toDate: '2026-12-31' });
      expect(response.status).toBe(200);
      expect(response.body.sufficient).toBe(false);
      expect(response.body.workingDays).toBe(15);
    });

    it('LM-FR-03 creates a pending request, reserves the days and writes a created audit event', async () => {
      const response = await apply(body(SUN, THU));

      expect(response.status).toBe(201);
      expect(response.body).toEqual(
        expect.objectContaining({
          employeeId: SEED.rakib.id,
          leaveTypeId: SEED_TYPES.casual.id,
          leaveTypeName: 'Casual Leave',
          fromDate: SUN,
          toDate: THU,
          workingDays: 5,
          status: 'pending',
          days: [{ year: 2026, workingDays: 5 }],
        }),
      );
      const stored = await balance(2026);
      expect(stored?.reservedDays).toBe(5);
      expect(stored?.usedDays).toBe(0);
      const events = await testApp.app
        .get(AuditEventsRepository)
        .listForRequest(response.body.id as string);
      expect(events).toEqual([
        expect.objectContaining({
          action: 'created',
          actorId: SEED.rakib.id,
          fromStatus: null,
          toStatus: 'pending',
        }),
      ]);
    });

    it('LM-FR-03 lets a manager apply for their own leave', async () => {
      const manager = await testApp.bearer(SEED.headProduction.email);
      const response = await apply(body(SUN, SUN), manager);
      expect(response.status).toBe(201);
      expect(response.body.employeeId).toBe(SEED.headProduction.id);
    });

    it('LM-FR-03 uses the configured weekend (Saturday and Sunday)', async () => {
      await testApp.close();
      testApp = await createTestApp({ env: { WEEKEND_DAYS: 'SAT,SUN' } });
      rakib = await testApp.bearer(SEED.rakib.email);
      const response = await apply(body('2026-12-12', '2026-12-17'));
      expect(response.status).toBe(201);
      expect(response.body.workingDays).toBe(4);
    });

    it('LM-FR-03 refuses preview and apply without a token with 401', async () => {
      const preview = await testApp.http.post(`${URL}/preview`).send({});
      const create = await testApp.http.post(URL).send({});
      const list = await testApp.http.get(URL);
      const cancel = await testApp.http.post(`${URL}/x/cancel`);
      for (const response of [preview, create, list, cancel]) {
        expect(response.status).toBe(401);
        expect(response.body).toEqual(
          expect.objectContaining({ code: 'UNAUTHORIZED', fields: expect.any(Array) }),
        );
      }
    });
  });

  describe('LM-V-03 dates', () => {
    it.each([['2026-13-01'], ['2026-02-30'], ['12/12/2026'], ['']])(
      'LM-V-03 refuses the invalid date "%s" with 422 and the field',
      async (bad) => {
        const response = await apply(body(bad, THU));
        expect(response.status).toBe(422);
        expect(response.body.code).toBe('VALIDATION_FAILED');
        expect(fieldsOf(response)).toContain('fromDate');
      },
    );

    it('LM-V-03 refuses a missing toDate with 422', async () => {
      const response = await apply({ ...body(SUN, THU), toDate: undefined });
      expect(response.status).toBe(422);
      expect(fieldsOf(response)).toContain('toDate');
    });

    it('LM-V-03 refuses from after to with 422 on toDate', async () => {
      const response = await apply(body(THU, SUN));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('VALIDATION_FAILED');
      expect(fieldsOf(response)).toContain('toDate');
    });

    it('LM-V-03 refuses a from date in the past with 422 PAST_DATE', async () => {
      const response = await apply(body('2026-12-08', THU));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('PAST_DATE');
      expect(fieldsOf(response)).toContain('fromDate');
    });

    it('LM-V-03 accepts today in Asia/Dhaka', async () => {
      testApp.clock.set('2026-12-12T10:00:00+06:00');
      const response = await apply(body('2026-12-12', SUN));
      expect(response.status).toBe(201);
    });

    it('LM-V-03 judges the past in Dhaka time: 00:30 Dhaka on the 13th is already past the 12th', async () => {
      testApp.clock.set('2026-12-12T18:30:00Z');
      const response = await apply(body('2026-12-12', SUN));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('PAST_DATE');
    });

    it('LM-V-03 applies the same date validation to the preview', async () => {
      const response = await testApp.http
        .post(`${URL}/preview`)
        .set('Authorization', rakib)
        .send({ leaveTypeId: SEED_TYPES.casual.id, fromDate: THU, toDate: SUN });
      expect(response.status).toBe(422);
    });
  });

  describe('LM-V-04 reason', () => {
    it.each([[''], ['   '], [undefined]])(
      'LM-V-04 refuses the reason %j with 422',
      async (reason) => {
        const response = await apply(body(SUN, THU, { reason }));
        expect(response.status).toBe(422);
        expect(fieldsOf(response)).toContain('reason');
      },
    );

    it('LM-V-04 accepts 500 characters and refuses 501', async () => {
      expect((await apply(body(SUN, SUN, { reason: 'a'.repeat(500) }))).status).toBe(201);
      const response = await apply(body(TUE, TUE, { reason: 'a'.repeat(501) }));
      expect(response.status).toBe(422);
      expect(fieldsOf(response)).toContain('reason');
    });

    it('LM-V-04 accepts 500 Bangla characters', async () => {
      const response = await apply(body(SUN, SUN, { reason: 'ক'.repeat(500) }));
      expect(response.status).toBe(201);
    });

    it('LM-V-04 stores and returns a Bangla reason unchanged', async () => {
      const reason = 'পারিবারিক অনুষ্ঠানে যোগদান';
      const created = await apply(body(SUN, SUN, { reason }));
      expect(created.body.reason).toBe(reason);
      const list = await testApp.http.get(URL).set('Authorization', rakib);
      expect(list.body[0].reason).toBe(reason);
    });
  });

  describe('LM-V-05 unknown leave type', () => {
    it('LM-V-05 answers 404 for an unknown leave type id', async () => {
      const response = await apply(
        body(SUN, THU, { leaveTypeId: '00000000-0000-4000-9000-0000000000ff' }),
      );
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('NOT_FOUND');
    });

    it('LM-V-05 answers 404 for a leave type id that is not even a uuid', async () => {
      const response = await apply(body(SUN, THU, { leaveTypeId: 'nope' }));
      expect(response.status).toBe(404);
    });

    it('LM-V-05 answers 404 on preview and on cancel of an unknown request', async () => {
      const preview = await testApp.http
        .post(`${URL}/preview`)
        .set('Authorization', rakib)
        .send({ leaveTypeId: 'nope', fromDate: SUN, toDate: THU });
      expect(preview.status).toBe(404);
      const cancel = await testApp.http
        .post(`${URL}/00000000-0000-4000-a000-000000000001/cancel`)
        .set('Authorization', rakib);
      expect(cancel.status).toBe(404);
      const notUuid = await testApp.http.post(`${URL}/abc/cancel`).set('Authorization', rakib);
      expect(notUuid.status).toBe(404);
    });
  });

  describe('LM-E-01 no working days', () => {
    it('LM-E-01 refuses a request of only weekend days with 422 NO_WORKING_DAYS', async () => {
      const response = await apply(body('2026-12-11', '2026-12-12'));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('NO_WORKING_DAYS');
      expect(fieldsOf(response)).toEqual(expect.arrayContaining(['fromDate', 'toDate']));
      expect((await balance(2026))?.reservedDays).toBe(0);
    });

    it('LM-E-01 accepts a single Friday-to-Sunday request that has one working day', async () => {
      const response = await apply(body('2026-12-11', SUN));
      expect(response.status).toBe(201);
      expect(response.body.workingDays).toBe(1);
    });
  });

  describe('LM-E-02 balance', () => {
    it('LM-E-02 accepts a request equal to the available days', async () => {
      const response = await apply(body(SUN, '2026-12-21'));
      expect(response.status).toBe(201);
      expect(response.body.workingDays).toBe(7);
      expect((await balance(2026))?.reservedDays).toBe(7);
    });

    it('LM-E-02 refuses one more day than available with 422 INSUFFICIENT_BALANCE on toDate', async () => {
      const response = await apply(body(SUN, '2026-12-22'));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('INSUFFICIENT_BALANCE');
      expect(fieldsOf(response)).toContain('toDate');
      expect((await balance(2026))?.reservedDays).toBe(0);
    });

    it('LM-E-02 counts pending days as taken: 5 pending leaves 2 available', async () => {
      expect((await apply(body(SUN, THU))).status).toBe(201);
      const tooMany = await apply(body('2026-12-20', '2026-12-22'));
      expect(tooMany.status).toBe(422);
      expect(tooMany.body.code).toBe('INSUFFICIENT_BALANCE');
      const fits = await apply(body('2026-12-20', '2026-12-21'));
      expect(fits.status).toBe(201);
    });

    it('LM-E-02 counts used days too', async () => {
      const current = await balance(2026);
      await testApp.app
        .get(BalancesRepository)
        .update((current as { id: string }).id, { usedDays: 3 });
      expect((await apply(body(SUN, '2026-12-17', { reason: 'x' }))).status).toBe(422);
      expect((await apply(body(SUN, '2026-12-16'))).status).toBe(201);
    });
  });

  describe('LM-E-03 overlap', () => {
    beforeEach(async () => {
      expect((await apply(body('2026-12-14', '2026-12-16'))).status).toBe(201);
    });

    it.each([
      ['starts on the last day of an existing request', '2026-12-16', '2026-12-17'],
      ['ends on the first day of an existing request', '2026-12-13', '2026-12-14'],
      ['sits inside an existing request', '2026-12-15', '2026-12-15'],
      ['contains an existing request', '2026-12-13', '2026-12-17'],
    ])('LM-E-03 %s is refused as overlap', async (_name, from, to) => {
      const response = await apply(body(from, to));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('OVERLAP');
      expect(fieldsOf(response)).toEqual(expect.arrayContaining(['fromDate', 'toDate']));
    });

    it('LM-E-03 accepts the day after the existing request ends', async () => {
      expect((await apply(body('2026-12-17', '2026-12-17'))).status).toBe(201);
    });

    it('LM-E-03 refuses overlap with an approved request', async () => {
      const repo = testApp.app.get(LeaveRequestsRepository);
      const [pending] = await repo.listByEmployee(SEED.rakib.id);
      await repo.updateStatus(pending.id, {
        status: 'approved',
        decidedBy: SEED.headProduction.id,
        decidedAt: new Date(),
      });
      const response = await apply(body('2026-12-16', '2026-12-16'));
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('OVERLAP');
    });

    it('LM-E-03 ignores cancelled requests', async () => {
      const [pending] = await testApp.app
        .get(LeaveRequestsRepository)
        .listByEmployee(SEED.rakib.id);
      await testApp.http.post(`${URL}/${pending.id}/cancel`).set('Authorization', rakib);
      expect((await apply(body('2026-12-14', '2026-12-16'))).status).toBe(201);
    });

    it('LM-E-03 allows another employee to take the same days', async () => {
      const sumaiya = await testApp.bearer(SEED.sumaiya.email);
      expect((await apply(body('2026-12-14', '2026-12-16'), sumaiya)).status).toBe(201);
    });
  });

  describe('LM-E-04 year end split', () => {
    const crossing = () =>
      apply({
        leaveTypeId: SEED_TYPES.annual.id,
        fromDate: '2026-12-28',
        toDate: '2027-01-03',
        reason: 'New year',
      });

    it('LM-E-04 splits 28 Dec to 3 Jan into 4 days in 2026 and 1 day in 2027', async () => {
      const response = await crossing();
      expect(response.status).toBe(201);
      expect(response.body.workingDays).toBe(5);
      expect(response.body.days).toEqual([
        { year: 2026, workingDays: 4 },
        { year: 2027, workingDays: 1 },
      ]);
      expect((await balance(2026, SEED_TYPES.annual.id))?.reservedDays).toBe(4);
      expect((await balance(2027, SEED_TYPES.annual.id))?.reservedDays).toBe(1);
    });

    it('LM-E-04 refuses the whole request when 2027 is short and reserves nothing', async () => {
      const next = await balance(2027, SEED_TYPES.annual.id);
      await testApp.app.get(BalancesRepository).update((next as { id: string }).id, {
        allocatedDays: 0,
      });
      const response = await crossing();
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('INSUFFICIENT_BALANCE');
      expect(response.body.error).toContain('2027');
      expect((await balance(2026, SEED_TYPES.annual.id))?.reservedDays).toBe(0);
    });

    it('LM-E-04 refuses the whole request when 2026 is short', async () => {
      const current = await balance(2026, SEED_TYPES.annual.id);
      await testApp.app.get(BalancesRepository).update((current as { id: string }).id, {
        allocatedDays: 3,
      });
      const response = await crossing();
      expect(response.status).toBe(422);
      expect(response.body.error).toContain('2026');
      expect((await balance(2027, SEED_TYPES.annual.id))?.reservedDays).toBe(0);
    });

    it('LM-E-04 previews both years', async () => {
      const response = await testApp.http
        .post(`${URL}/preview`)
        .set('Authorization', rakib)
        .send({ leaveTypeId: SEED_TYPES.annual.id, fromDate: '2026-12-28', toDate: '2027-01-03' });
      expect(response.body.perYear).toEqual([
        { year: 2026, workingDays: 4, available: 20 },
        { year: 2027, workingDays: 1, available: 20 },
      ]);
    });
  });

  describe('LM-FR-04 list own and cancel', () => {
    it('LM-FR-04 lists only my requests, newest first, and filters by status', async () => {
      const first = await apply(body(SUN, SUN));
      const second = await apply(body(TUE, TUE));
      await testApp.http.post(`${URL}/${first.body.id}/cancel`).set('Authorization', rakib);
      const sumaiya = await testApp.bearer(SEED.sumaiya.email);
      await apply(body(SUN, SUN), sumaiya);

      const all = await testApp.http.get(URL).set('Authorization', rakib);
      expect(all.status).toBe(200);
      expect(all.body.map((r: { id: string }) => r.id)).toEqual([second.body.id, first.body.id]);

      const pending = await testApp.http.get(`${URL}?status=pending`).set('Authorization', rakib);
      expect(pending.body.map((r: { id: string }) => r.id)).toEqual([second.body.id]);

      const bad = await testApp.http.get(`${URL}?status=bogus`).set('Authorization', rakib);
      expect(bad.status).toBe(422);
    });

    it('LM-FR-04 cancels a pending request, releases the days and writes a cancelled audit event', async () => {
      const created = await apply(body(SUN, THU));
      const response = await testApp.http
        .post(`${URL}/${created.body.id}/cancel`)
        .set('Authorization', rakib);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('cancelled');
      expect((await balance(2026))?.reservedDays).toBe(0);
      const events = await testApp.app
        .get(AuditEventsRepository)
        .listForRequest(created.body.id as string);
      expect(events.map((e) => e.action)).toEqual(['created', 'cancelled']);
    });

    it('LM-FR-04 releases both years when a year-end request is cancelled', async () => {
      const created = await apply({
        leaveTypeId: SEED_TYPES.annual.id,
        fromDate: '2026-12-28',
        toDate: '2027-01-03',
        reason: 'New year',
      });
      await testApp.http.post(`${URL}/${created.body.id}/cancel`).set('Authorization', rakib);
      expect((await balance(2026, SEED_TYPES.annual.id))?.reservedDays).toBe(0);
      expect((await balance(2027, SEED_TYPES.annual.id))?.reservedDays).toBe(0);
    });

    it('LM-FR-04 answers 404 when another employee, even their manager, cancels my request', async () => {
      const created = await apply(body(SUN, THU));
      for (const email of [SEED.sumaiya.email, SEED.headProduction.email]) {
        const response = await testApp.http
          .post(`${URL}/${created.body.id}/cancel`)
          .set('Authorization', await testApp.bearer(email));
        expect(response.status).toBe(404);
        expect(response.body.code).toBe('NOT_FOUND');
      }
      expect((await balance(2026))?.reservedDays).toBe(5);
    });
  });

  describe('LM-E-07 cancel only pending', () => {
    const decide = async (status: 'approved' | 'rejected', id: string) =>
      testApp.app.get(LeaveRequestsRepository).updateStatus(id, {
        status,
        decidedBy: SEED.headProduction.id,
        decidedAt: new Date(),
      });

    it.each(['approved', 'rejected'] as const)(
      'LM-E-07 refuses to cancel a %s request with 409 NOT_PENDING_CANCEL',
      async (status) => {
        const created = await apply(body(SUN, THU));
        await decide(status, created.body.id as string);
        const response = await testApp.http
          .post(`${URL}/${created.body.id}/cancel`)
          .set('Authorization', rakib);
        expect(response.status).toBe(409);
        expect(response.body).toEqual(
          expect.objectContaining({ code: 'NOT_PENDING_CANCEL', fields: [] }),
        );
        const stored = await testApp.app
          .get(LeaveRequestsRepository)
          .findById(created.body.id as string);
        expect(stored?.status).toBe(status);
      },
    );

    it('LM-E-07 refuses to cancel twice with 409 and releases the days only once', async () => {
      const created = await apply(body(SUN, THU));
      await apply(body('2026-12-20', '2026-12-21'));
      const url = `${URL}/${created.body.id}/cancel`;
      expect((await testApp.http.post(url).set('Authorization', rakib)).status).toBe(200);
      expect((await testApp.http.post(url).set('Authorization', rakib)).status).toBe(409);
      expect((await balance(2026))?.reservedDays).toBe(2);
    });
  });

  describe('concurrency', () => {
    it('LM-E-02 two simultaneous applies cannot overspend: 5 + 5 days against 7 leaves one winner', async () => {
      const results = await Promise.all([
        apply(body(SUN, THU)),
        apply(body('2026-12-20', '2026-12-24')),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 422]);
      const loser = results.find((r) => r.status === 422);
      expect(loser?.body.code).toBe('INSUFFICIENT_BALANCE');
      expect((await balance(2026))?.reservedDays).toBe(5);
    });

    it('LM-E-03 two simultaneous identical applies leave exactly one request', async () => {
      const results = await Promise.all([apply(body(SUN, TUE)), apply(body(SUN, TUE))]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 422]);
      expect(results.find((r) => r.status === 422)?.body.code).toBe('OVERLAP');
      const list = await testApp.http.get(URL).set('Authorization', rakib);
      expect(list.body).toHaveLength(1);
      expect((await balance(2026))?.reservedDays).toBe(3);
    });

    it('LM-E-07 a cancel racing an apply keeps reserved days consistent', async () => {
      const created = await apply(body(SUN, THU));
      const cancel = testApp.http
        .post(`${URL}/${created.body.id}/cancel`)
        .set('Authorization', rakib);
      const results = await Promise.all([cancel, apply(body('2026-12-20', '2026-12-22'))]);
      expect(results[0].status).toBe(200);
      const live = await testApp.app
        .get(LeaveRequestsRepository)
        .listByEmployee(SEED.rakib.id, 'pending');
      const expected = live.reduce((sum, r) => sum + r.workingDays, 0);
      expect((await balance(2026))?.reservedDays).toBe(expected);
    });
  });
});
