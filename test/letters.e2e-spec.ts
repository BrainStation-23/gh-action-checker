import { SEED, SEED_TYPES } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';

const email = (employee: { email: string }) => employee.email;

let nextSlot = 4;
const DECIDER_ID = SEED.headProduction.id;

describe('Leave letter (U5)', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  async function createRequest(
    employeeId: string,
    status: string,
    reason = 'family',
  ): Promise<string> {
    const offset = nextSlot;
    nextSlot += 3;
    const row = await app.prisma.db.leaveRequest.create({
      data: {
        employeeId,
        leaveTypeId: SEED_TYPES.annual.id,
        fromDate: new Date(Date.UTC(2027, 0, offset)),
        toDate: new Date(Date.UTC(2027, 0, offset + 2)),
        workingDays: 3,
        reason,
        status,
        decidedBy: DECIDER_ID,
        decidedAt: new Date(),
      },
    });
    return row.id;
  }

  const getLetter = async (id: string, who?: string) => {
    const call = app.http.get(`/api/v1/leave-requests/${id}/letter`);
    return who ? call.set('Authorization', await app.bearer(who)) : call;
  };

  it('LM-FR-07 the owner downloads the letter of an approved request as UTF-8 HTML', async () => {
    const id = await createRequest(SEED.michael.id, 'approved');
    const res = await getLetter(id, email(SEED.michael));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(res.text).toContain('Michael Turner');
    expect(res.text).toContain('Annual Leave');
    expect(res.text).toContain('2027-01-04');
    expect(res.text).toContain('2027-01-06');
    expect(res.text).toContain('(3 working days)');
  });

  it('LM-FR-07 the direct manager downloads the letter', async () => {
    const id = await createRequest(SEED.michael.id, 'approved');
    expect((await getLetter(id, email(SEED.headMerchandising))).status).toBe(200);
  });

  it('LM-FR-07 the director downloads the letter', async () => {
    const id = await createRequest(SEED.michael.id, 'approved');
    expect((await getLetter(id, email(SEED.director))).status).toBe(200);
  });

  it('LM-FR-07 another employee and a manager of another team get 404', async () => {
    const id = await createRequest(SEED.michael.id, 'approved');
    for (const other of [SEED.emily, SEED.headProduction]) {
      const res = await getLetter(id, email(other));
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ code: 'NOT_FOUND', fields: [] });
    }
  });

  it('LM-FR-07 a request that is not approved answers 409 NOT_APPROVED', async () => {
    for (const status of ['pending', 'rejected', 'cancelled']) {
      const id = await createRequest(SEED.emily.id, status);
      const res = await getLetter(id, email(SEED.emily));
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'NOT_APPROVED', fields: [] });
    }
  });

  it('LM-FR-07 an unknown or malformed id answers 404', async () => {
    for (const id of ['11111111-1111-4111-8111-111111111111', 'not-an-id']) {
      const res = await getLetter(id, email(SEED.emily));
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    }
  });

  it('LM-FR-07 no token answers 401', async () => {
    const id = await createRequest(SEED.emily.id, 'approved');
    const res = await getLetter(id);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('LM-E-09 a Bangla employee name is printed correctly with charset and lang', async () => {
    const id = await createRequest(SEED.rakib.id, 'approved');
    const res = await getLetter(id, email(SEED.rakib));
    expect(res.status).toBe(200);
    expect(res.text).toContain('রাকিব হাসান');
    expect(res.text).toContain('<meta charset="utf-8">');
    expect(res.text).toMatch(/<html lang="[a-z]+">/);
    expect(res.headers['content-type']).toContain('charset=utf-8');
  });

  it('LM-E-09 a Bangla name is saved and listed through the employee record', async () => {
    const row = await app.prisma.db.employee.findUnique({ where: { id: SEED.zahid.id } });
    expect(row?.fullName).toBe('মোঃ জাহিদ ইসলাম');
  });

  it('LM-E-08 a name with markup or braces is escaped and the letter never shows {{', async () => {
    await app.prisma.db.employee.update({
      where: { id: SEED.emily.id },
      data: { fullName: '<script>x</script> {{type}}' },
    });
    const id = await createRequest(SEED.emily.id, 'approved');
    const res = await getLetter(id, email(SEED.emily));
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('<script>');
    expect(res.text).not.toContain('{{');
    expect(res.text).toContain('&lt;script&gt;');
  });

  it('LM-E-08 a value that is empty answers 422 LETTER_MISSING_VALUE naming the field', async () => {
    await app.prisma.db.employee.update({
      where: { id: SEED.michael.id },
      data: { fullName: '   ' },
    });
    const id = await createRequest(SEED.michael.id, 'approved');
    const res = await getLetter(id, email(SEED.headMerchandising));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('LETTER_MISSING_VALUE');
    expect(res.body.fields).toEqual([expect.objectContaining({ field: 'name' })]);
    expect(res.text).not.toContain('{{');
  });
});
