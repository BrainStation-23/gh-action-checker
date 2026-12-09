import { DEV_SEED_PASSWORD, SEED } from '../src/seed/seed-data';
import { createTestApp, TestApp } from './support/create-test-app';
import { ProbeController } from './support/probe.controller';

describe('Authentication and roles', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ controllers: [ProbeController] });
  });
  afterAll(() => testApp.close());

  describe('POST /api/v1/auth/login', () => {
    it('signs in with the right password and returns a token and the user without the hash', async () => {
      const response = await testApp.http
        .post('/api/v1/auth/login')
        .send({ email: SEED.headProduction.email, password: DEV_SEED_PASSWORD });

      expect(response.status).toBe(200);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toEqual(
        expect.objectContaining({ id: SEED.headProduction.id, role: 'manager' }),
      );
      expect(JSON.stringify(response.body)).not.toContain('passwordHash');
      expect(JSON.stringify(response.body)).not.toContain('$2');
    });

    it('ignores the case of the email', async () => {
      const response = await testApp.http
        .post('/api/v1/auth/login')
        .send({ email: SEED.rakib.email.toUpperCase(), password: DEV_SEED_PASSWORD });
      expect(response.status).toBe(200);
    });

    it('refuses a wrong password with 401', async () => {
      const response = await testApp.http
        .post('/api/v1/auth/login')
        .send({ email: SEED.rakib.email, password: 'not-the-password' });
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('gives the same 401 answer for an unknown email as for a wrong password', async () => {
      const unknown = await testApp.http
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@acme-textiles.example', password: DEV_SEED_PASSWORD });
      const wrong = await testApp.http
        .post('/api/v1/auth/login')
        .send({ email: SEED.rakib.email, password: 'wrong' });
      expect(unknown.status).toBe(401);
      expect(unknown.body).toEqual(wrong.body);
    });

    it('refuses a missing password with 422 and a field list', async () => {
      const response = await testApp.http.post('/api/v1/auth/login').send({ email: 'a@b.example' });
      expect(response.status).toBe(422);
      expect(response.body.fields.map((f: { field: string }) => f.field)).toContain('password');
    });

    it('limits repeated login attempts with 429', async () => {
      const limited = await createTestApp({ env: { LOGIN_RATE_LIMIT: '3' } });
      try {
        const attempt = () =>
          limited.http
            .post('/api/v1/auth/login')
            .send({ email: SEED.rakib.email, password: 'bad' });
        const statuses = [];
        for (let i = 0; i < 4; i += 1) statuses.push((await attempt()).status);
        expect(statuses).toEqual([401, 401, 401, 429]);
      } finally {
        await limited.close();
      }
    });
  });

  describe('token checks on private routes', () => {
    it('refuses a request without a token with 401', async () => {
      const response = await testApp.http.get('/api/v1/me');
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: 'Authentication required',
        code: 'UNAUTHORIZED',
        fields: [],
      });
    });

    it('refuses a garbage token with 401', async () => {
      const response = await testApp.http
        .get('/api/v1/me')
        .set('Authorization', 'Bearer abc.def.ghi');
      expect(response.status).toBe(401);
    });

    it('refuses a token signed with another secret with 401', async () => {
      const other = await createTestApp({
        env: { JWT_SECRET: 'another-secret-another-secret-another-secret' },
      });
      try {
        const foreignToken = await other.login(SEED.rakib.email);
        const response = await testApp.http
          .get('/api/v1/me')
          .set('Authorization', `Bearer ${foreignToken}`);
        expect(response.status).toBe(401);
      } finally {
        await other.close();
      }
    });

    it('denies by default: a route without @Public needs a token', async () => {
      const response = await testApp.http.get('/api/v1/probe/anyone');
      expect(response.status).toBe(401);
    });

    it('returns the signed-in employee on GET /api/v1/me, Bangla name intact', async () => {
      const response = await testApp.http
        .get('/api/v1/me')
        .set('Authorization', await testApp.bearer(SEED.rakib.email));
      expect(response.status).toBe(200);
      expect(response.body.fullName).toBe('রাকিব হাসান');
      expect(response.headers['content-type']).toContain('application/json');
    });
  });

  describe('roles', () => {
    it('lets a manager use a manager-only route', async () => {
      const response = await testApp.http
        .get('/api/v1/probe/manager-only')
        .set('Authorization', await testApp.bearer(SEED.headMerchandising.email));
      expect(response.status).toBe(200);
    });

    it('refuses an employee on a manager-only route with 403', async () => {
      const response = await testApp.http
        .get('/api/v1/probe/manager-only')
        .set('Authorization', await testApp.bearer(SEED.emily.email));
      expect(response.status).toBe(403);
      expect(response.body.code).toBe('FORBIDDEN');
    });
  });
});
