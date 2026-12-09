import { AuditEventsRepository } from '../src/approvals/audit-events.repository';
import { BalancesRepository } from '../src/balances/balances.repository';
import { LeaveRequestsRepository } from '../src/leave-requests/leave-requests.repository';
import type { LeaveRequestRecord } from '../src/leave-requests/leave-requests.repository';
import { SEED, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

const ANNUAL = SEED_TYPES.annual.id;
const BANGLA_REASON = 'পারিবারিক অনুষ্ঠান';
const MAX_COMMENT = 500;
const UNKNOWN_ID = '00000000-0000-4000-8000-0000000000ff';

interface Seeded {
  employeeId: string;
  fromDate: string;
  toDate: string;
  days: { year: number; workingDays: number }[];
  leaveTypeId?: string;
  status?: LeaveRequestRecord['status'];
  reason?: string;
}

describe('Approval of leave requests', () => {
  let testApp: TestApp;
  let requests: LeaveRequestsRepository;
  let balances: BalancesRepository;
  let audit: AuditEventsRepository;

  beforeAll(async () => {
    testApp = await createTestApp();
    requests = testApp.app.get(LeaveRequestsRepository);
    balances = testApp.app.get(BalancesRepository);
    audit = testApp.app.get(AuditEventsRepository);
  });
  afterAll(() => testApp.close());

  beforeEach(async () => {
    const { db } = testApp.prisma;
    await db.leaveRequestEvent.deleteMany();
    await db.leaveRequest.deleteMany();
    await db.leaveBalance.updateMany({ data: { usedDays: 0, reservedDays: 0 } });
  });

  /** A request row plus the reserve a real apply would have made on each year's balance. */
  async function seedRequest(input: Seeded): Promise<LeaveRequestRecord> {
    const status = input.status ?? 'pending';
    const workingDays = input.days.reduce((sum, part) => sum + part.workingDays, 0);
    const created = await requests.create({
      employeeId: input.employeeId,
      leaveTypeId: input.leaveTypeId ?? ANNUAL,
      fromDate: input.fromDate,
      toDate: input.toDate,
      workingDays,
      reason: input.reason ?? 'Family visit',
      status,
      decidedBy: status === 'approved' || status === 'rejected' ? SEED.headProduction.id : null,
      days: input.days,
    });
    if (status === 'pending') {
      for (const part of input.days) await reserve(input.employeeId, part);
    }
    return created;
  }

  async function reserve(employeeId: string, part: { year: number; workingDays: number }) {
    const row = await balances.findOne(employeeId, ANNUAL, part.year);
    if (row) await balances.update(row.id, { reservedDays: part.workingDays });
  }

  async function balanceOf(employeeId: string, year = 2026) {
    const row = await balances.findOne(employeeId, ANNUAL, year);
    return { used: row!.usedDays, reserved: row!.reservedDays };
  }

  const rakibRequest = (overrides: Partial<Seeded> = {}) =>
    seedRequest({
      employeeId: SEED.rakib.id,
      fromDate: '2026-12-14',
      toDate: '2026-12-17',
      days: [{ year: 2026, workingDays: 4 }],
      ...overrides,
    });

  const post = async (as: string, path: string, body: object = {}) =>
    testApp.http
      .post(path)
      .set('Authorization', await testApp.bearer(as))
      .send(body);
  const approve = (as: string, id: string, body: object = {}) =>
    post(as, `/api/v1/leave-requests/${id}/approve`, body);
  const reject = (as: string, id: string, body: object = {}) =>
    post(as, `/api/v1/leave-requests/${id}/reject`, body);
  const inbox = async (as: string, query = '') =>
    testApp.http
      .get(`/api/v1/leave-requests/inbox${query}`)
      .set('Authorization', await testApp.bearer(as));

  describe('GET /leave-requests/inbox', () => {
    it('LM-FR-05 lists pending requests of direct reports only, with names and Bangla text intact', async () => {
      await rakibRequest({ reason: BANGLA_REASON });
      await seedRequest({
        employeeId: SEED.michael.id,
        fromDate: '2026-12-14',
        toDate: '2026-12-14',
        days: [{ year: 2026, workingDays: 1 }],
      });
      await rakibRequest({
        fromDate: '2026-12-20',
        toDate: '2026-12-20',
        days: [{ year: 2026, workingDays: 1 }],
        status: 'rejected',
      });

      const response = await inbox(SEED.headProduction.email);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toEqual(
        expect.objectContaining({
          employeeId: SEED.rakib.id,
          employeeName: 'রাকিব হাসান',
          leaveTypeName: 'Annual Leave',
          reason: BANGLA_REASON,
          status: 'pending',
          workingDays: 4,
        }),
      );
    });

    it('LM-FR-05 filters by status', async () => {
      await rakibRequest({ status: 'rejected' });
      const response = await inbox(SEED.headProduction.email, '?status=rejected');
      expect(response.body.map((r: { status: string }) => r.status)).toEqual(['rejected']);
    });

    it('LM-FR-05 refuses an unknown status filter with 422', async () => {
      const response = await inbox(SEED.headProduction.email, '?status=bogus');
      expect(response.status).toBe(422);
      expect(response.body.fields.map((f: { field: string }) => f.field)).toContain('status');
    });

    it('LM-FR-05 answers an empty list when the manager has nothing pending', async () => {
      const response = await inbox(SEED.headMerchandising.email);
      expect(response.body).toEqual([]);
    });

    it('LM-FR-05 refuses an employee with 403 and no token with 401', async () => {
      const forbidden = await inbox(SEED.rakib.email);
      expect(forbidden.status).toBe(403);
      expect(forbidden.body).toEqual({ error: expect.any(String), code: 'FORBIDDEN', fields: [] });
      const anonymous = await testApp.http.get('/api/v1/leave-requests/inbox');
      expect(anonymous.status).toBe(401);
      expect(anonymous.body.code).toBe('UNAUTHORIZED');
    });
  });

  describe('approve', () => {
    it('LM-FR-05 approves with a comment and records who decided and when', async () => {
      const request = await rakibRequest();

      const response = await approve(SEED.headProduction.email, request.id, {
        comment: 'Enjoy, ছুটি ভালো কাটুক',
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.objectContaining({
          id: request.id,
          status: 'approved',
          decidedBy: SEED.headProduction.id,
          decisionComment: 'Enjoy, ছুটি ভালো কাটুক',
          decidedAt: testApp.clock.now().toISOString(),
        }),
      );
    });

    it('LM-FR-05 approves without a comment', async () => {
      const request = await rakibRequest();
      const response = await approve(SEED.headProduction.email, request.id);
      expect(response.status).toBe(200);
      expect(response.body.decisionComment).toBeNull();
    });

    it('LM-FR-06 moves the days from reserved to used', async () => {
      const request = await rakibRequest();
      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 0, reserved: 4 });

      await approve(SEED.headProduction.email, request.id);

      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 4, reserved: 0 });
    });

    it('LM-FR-06 settles each year of a request that crosses the year end', async () => {
      const request = await seedRequest({
        employeeId: SEED.rakib.id,
        fromDate: '2026-12-28',
        toDate: '2027-01-03',
        days: [
          { year: 2026, workingDays: 4 },
          { year: 2027, workingDays: 1 },
        ],
      });

      const response = await approve(SEED.headProduction.email, request.id);

      expect(response.status).toBe(200);
      expect(await balanceOf(SEED.rakib.id, 2026)).toEqual({ used: 4, reserved: 0 });
      expect(await balanceOf(SEED.rakib.id, 2027)).toEqual({ used: 1, reserved: 0 });
    });

    it('LM-FR-06 leaves other balances untouched', async () => {
      const request = await rakibRequest();
      await approve(SEED.headProduction.email, request.id);
      expect(await balanceOf(SEED.sumaiya.id)).toEqual({ used: 0, reserved: 0 });
    });

    it('LM-FR-06 writes an audit event for the decision', async () => {
      const request = await rakibRequest();
      await approve(SEED.headProduction.email, request.id);
      const events = await audit.listForRequest(request.id);
      expect(events).toEqual([
        expect.objectContaining({
          actorId: SEED.headProduction.id,
          action: 'approved',
          fromStatus: 'pending',
          toStatus: 'approved',
        }),
      ]);
    });

    it('LM-FR-06 rolls everything back when a year has no balance row', async () => {
      const request = await seedRequest({
        employeeId: SEED.rakib.id,
        fromDate: '2026-12-28',
        toDate: '2027-01-03',
        days: [
          { year: 2026, workingDays: 4 },
          { year: 2028, workingDays: 1 },
        ],
      });

      const response = await approve(SEED.headProduction.email, request.id);

      expect(response.status).toBe(409);
      expect((await requests.findById(request.id))?.status).toBe('pending');
      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 0, reserved: 4 });
      expect(await audit.listForRequest(request.id)).toEqual([]);
    });

    it('LM-FR-05 refuses an employee with 403', async () => {
      const request = await rakibRequest();
      const response = await approve(SEED.sumaiya.email, request.id);
      expect(response.status).toBe(403);
      expect(response.body.fields).toEqual([]);
    });

    it('LM-FR-05 refuses a request without a token with 401', async () => {
      const request = await rakibRequest();
      const response = await testApp.http
        .post(`/api/v1/leave-requests/${request.id}/approve`)
        .send({});
      expect(response.status).toBe(401);
    });

    it('LM-V-04 refuses an approval comment over 500 characters and accepts exactly 500', async () => {
      const request = await rakibRequest();
      const tooLong = await approve(SEED.headProduction.email, request.id, {
        comment: 'a'.repeat(MAX_COMMENT + 1),
      });
      expect(tooLong.status).toBe(422);
      expect(tooLong.body.fields[0].field).toBe('comment');
      const exact = await approve(SEED.headProduction.email, request.id, {
        comment: 'a'.repeat(MAX_COMMENT),
      });
      expect(exact.status).toBe(200);
    });
  });

  describe('reject', () => {
    it('LM-FR-05 rejects with a comment and keeps the Bangla text', async () => {
      const request = await rakibRequest();

      const response = await reject(SEED.headProduction.email, request.id, {
        comment: 'এই সপ্তাহে সম্ভব নয়',
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.objectContaining({
          status: 'rejected',
          decidedBy: SEED.headProduction.id,
          decisionComment: 'এই সপ্তাহে সম্ভব নয়',
        }),
      );
    });

    it('LM-FR-06 releases the reserved days and leaves used unchanged', async () => {
      const request = await rakibRequest();
      await reject(SEED.headProduction.email, request.id, { comment: 'No' });
      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 0, reserved: 0 });
    });

    it('LM-FR-06 writes an audit event for the rejection', async () => {
      const request = await rakibRequest();
      await reject(SEED.headProduction.email, request.id, { comment: 'No' });
      const events = await audit.listForRequest(request.id);
      expect(events.map((e) => [e.action, e.fromStatus, e.toStatus])).toEqual([
        ['rejected', 'pending', 'rejected'],
      ]);
    });

    it.each([
      ['missing', {}],
      ['empty', { comment: '' }],
      ['blank', { comment: '   ' }],
      ['over 500 characters', { comment: 'a'.repeat(MAX_COMMENT + 1) }],
    ])('LM-V-04 refuses a %s reject comment with 422 on comment', async (_name, body) => {
      const request = await rakibRequest();
      const response = await reject(SEED.headProduction.email, request.id, body);
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('VALIDATION_FAILED');
      expect(response.body.fields.map((f: { field: string }) => f.field)).toContain('comment');
      expect((await requests.findById(request.id))?.status).toBe('pending');
    });

    it('LM-FR-05 refuses an employee with 403', async () => {
      const request = await rakibRequest();
      const response = await reject(SEED.sumaiya.email, request.id, { comment: 'No' });
      expect(response.status).toBe(403);
    });
  });

  describe('authority', () => {
    it('LM-E-05 refuses a manager deciding their own request with 403', async () => {
      const own = await seedRequest({
        employeeId: SEED.headProduction.id,
        fromDate: '2026-12-14',
        toDate: '2026-12-15',
        days: [{ year: 2026, workingDays: 2 }],
      });

      const response = await approve(SEED.headProduction.email, own.id);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: expect.any(String), code: 'FORBIDDEN', fields: [] });
      expect((await requests.findById(own.id))?.status).toBe('pending');
      expect(await balanceOf(SEED.headProduction.id)).toEqual({ used: 0, reserved: 2 });
    });

    it('LM-E-05 refuses a manager rejecting their own request with 403', async () => {
      const own = await seedRequest({
        employeeId: SEED.headProduction.id,
        fromDate: '2026-12-14',
        toDate: '2026-12-15',
        days: [{ year: 2026, workingDays: 2 }],
      });
      const response = await reject(SEED.headProduction.email, own.id, { comment: 'No' });
      expect(response.status).toBe(403);
    });

    it("LM-E-05 refuses a request of another manager's report with 403", async () => {
      const request = await rakibRequest();
      const approveResponse = await approve(SEED.headMerchandising.email, request.id);
      const rejectResponse = await reject(SEED.headMerchandising.email, request.id, {
        comment: 'No',
      });
      expect(approveResponse.status).toBe(403);
      expect(rejectResponse.status).toBe(403);
      expect((await requests.findById(request.id))?.status).toBe('pending');
      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 0, reserved: 4 });
    });

    it('LM-E-05 refuses the Director for a request of a report of a head of department', async () => {
      const request = await rakibRequest();
      const response = await approve(SEED.director.email, request.id);
      expect(response.status).toBe(403);
    });

    it('LM-E-05 lets the Director decide a request of a top-level manager', async () => {
      const request = await seedRequest({
        employeeId: SEED.headProduction.id,
        fromDate: '2026-12-14',
        toDate: '2026-12-15',
        days: [{ year: 2026, workingDays: 2 }],
      });
      const response = await approve(SEED.director.email, request.id);
      expect(response.status).toBe(200);
      expect(response.body.decidedBy).toBe(SEED.director.id);
    });
  });

  describe('state rules', () => {
    it.each(['approved', 'rejected', 'cancelled'] as const)(
      'LM-E-06 refuses to approve or reject a %s request with 409',
      async (status) => {
        const request = await rakibRequest({ status });
        const approveResponse = await approve(SEED.headProduction.email, request.id);
        const rejectResponse = await reject(SEED.headProduction.email, request.id, {
          comment: 'No',
        });
        for (const response of [approveResponse, rejectResponse]) {
          expect(response.status).toBe(409);
          expect(response.body).toEqual({
            error: expect.any(String),
            code: 'NOT_PENDING',
            fields: [],
          });
        }
        expect((await requests.findById(request.id))?.status).toBe(status);
      },
    );

    it('LM-E-06 does not change the balance when a decided request is decided again', async () => {
      const request = await rakibRequest();
      await approve(SEED.headProduction.email, request.id);
      await approve(SEED.headProduction.email, request.id);
      await reject(SEED.headProduction.email, request.id, { comment: 'No' });
      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 4, reserved: 0 });
      expect(await audit.listForRequest(request.id)).toHaveLength(1);
    });

    it('LM-E-06 lets exactly one of two simultaneous approvals win and counts the days once', async () => {
      const request = await rakibRequest();
      const token = await testApp.bearer(SEED.headProduction.email);
      const call = () =>
        testApp.http
          .post(`/api/v1/leave-requests/${request.id}/approve`)
          .set('Authorization', token)
          .send({});

      const responses = await Promise.all([call(), call()]);

      expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await balanceOf(SEED.rakib.id)).toEqual({ used: 4, reserved: 0 });
      expect(await audit.listForRequest(request.id)).toHaveLength(1);
    });

    it('LM-E-06 lets exactly one of a simultaneous approve and reject win', async () => {
      const request = await rakibRequest();
      const token = await testApp.bearer(SEED.headProduction.email);
      const base = `/api/v1/leave-requests/${request.id}`;

      const responses = await Promise.all([
        testApp.http.post(`${base}/approve`).set('Authorization', token).send({}),
        testApp.http.post(`${base}/reject`).set('Authorization', token).send({ comment: 'No' }),
      ]);

      expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
      const balance = await balanceOf(SEED.rakib.id);
      expect(balance.reserved).toBe(0);
      expect([0, 4]).toContain(balance.used);
    });
  });

  describe('unknown ids', () => {
    it('LM-V-05 answers 404 for an unknown request id on approve and reject', async () => {
      const approveResponse = await approve(SEED.headProduction.email, UNKNOWN_ID);
      const rejectResponse = await reject(SEED.headProduction.email, UNKNOWN_ID, { comment: 'No' });
      for (const response of [approveResponse, rejectResponse]) {
        expect(response.status).toBe(404);
        expect(response.body).toEqual({ error: expect.any(String), code: 'NOT_FOUND', fields: [] });
      }
    });

    it('LM-V-05 answers 404 for an id that is not a UUID', async () => {
      const response = await approve(SEED.headProduction.email, 'not-an-id');
      expect(response.status).toBe(404);
    });
  });
});
