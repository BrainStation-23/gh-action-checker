import { createTestApp, TestApp } from './support/create-test-app';

describe('Health, security headers, static page and Swagger', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  it('answers GET /health without a token', async () => {
    const response = await testApp.http.get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('answers 503 when the database is not reachable', async () => {
    const broken = await createTestApp();
    await broken.prisma.client.$disconnect();
    jest.spyOn(broken.prisma, 'ping').mockResolvedValue(false);
    const response = await broken.http.get('/health');
    await broken.close();
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('sets security headers', async () => {
    const response = await testApp.http.get('/health');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['content-security-policy']).toBeDefined();
  });

  it('serves the static page at / without a token', async () => {
    const response = await testApp.http.get('/');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
  });

  it('serves Swagger UI at /api/docs without a token', async () => {
    const response = await testApp.http.get('/api/docs');
    expect(response.status).toBe(200);
  });

  it('does not allow cross-origin browser calls unless CORS_ORIGINS lists the origin', async () => {
    const response = await testApp.http.get('/health').set('Origin', 'https://evil.example');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
