import { SEED } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';
import { ProbeController } from './support/probe.controller';

describe('Error format', () => {
  let testApp: TestApp;
  let auth: string;

  beforeAll(async () => {
    testApp = await createTestApp({ controllers: [ProbeController] });
    auth = await testApp.bearer(SEED.emily.email);
  });
  afterAll(() => testApp.close());

  it('answers 422 VALIDATION_FAILED with one entry per invalid field', async () => {
    const response = await testApp.http
      .post('/api/v1/probe/validate')
      .set('Authorization', auth)
      .send({ name: 'too long name', days: 400 });
    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      error: 'Validation failed',
      code: 'VALIDATION_FAILED',
      fields: expect.arrayContaining([
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'days' }),
      ]),
    });
  });

  it('refuses unknown properties with 422', async () => {
    const response = await testApp.http
      .post('/api/v1/probe/validate')
      .set('Authorization', auth)
      .send({ name: 'ok', days: 2, role: 'manager' });
    expect(response.status).toBe(422);
    expect(response.body.fields).toEqual([expect.objectContaining({ field: 'role' })]);
  });

  it('answers 404 with the same body shape', async () => {
    const response = await testApp.http.get('/api/v1/probe/not-found').set('Authorization', auth);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: 'Leave request not found',
      code: 'NOT_FOUND',
      fields: [],
    });
  });

  it('answers 404 JSON for an unknown route', async () => {
    const response = await testApp.http.get('/api/v1/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body).toEqual(expect.objectContaining({ code: 'NOT_FOUND', fields: [] }));
  });

  it('answers 409 with a business code', async () => {
    const response = await testApp.http.get('/api/v1/probe/conflict').set('Authorization', auth);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('NOT_PENDING');
  });

  it('answers 403 in the same shape', async () => {
    const response = await testApp.http
      .get('/api/v1/probe/manager-only')
      .set('Authorization', auth);
    expect(response.status).toBe(403);
    expect(Object.keys(response.body).sort()).toEqual(['code', 'error', 'fields']);
  });

  it('answers 500 with a generic message and no stack trace or internal detail', async () => {
    const response = await testApp.http.get('/api/v1/probe/boom').set('Authorization', auth);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: 'Internal server error',
      code: 'INTERNAL_ERROR',
      fields: [],
    });
    expect(response.text).not.toContain('hunter2');
    expect(response.text).not.toContain('at ');
  });

  it('answers 400 for malformed JSON', async () => {
    const response = await testApp.http
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('BAD_REQUEST');
  });

  it('answers 413 when the body is over the size limit', async () => {
    const response = await testApp.http
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.example', password: 'x'.repeat(200_000) });
    expect(response.status).toBe(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('accepts Bangla text in a JSON body (UTF-8)', async () => {
    const response = await testApp.http
      .post('/api/v1/probe/validate')
      .set('Authorization', auth)
      .send({ name: 'রাকিব', days: 2 });
    expect(response.status).toBe(201);
    expect(response.body.name).toBe('রাকিব');
  });
});
