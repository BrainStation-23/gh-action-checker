import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createTestApp, TestApp } from './support/create-test-app';

const PUBLIC_DIR = join(__dirname, '..', 'public');
const read = (name: string): string => readFileSync(join(PUBLIC_DIR, name), 'utf8');

describe('Web page', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  it('LM-FR-08 serves the page at / without a token, as UTF-8 HTML', async () => {
    const response = await testApp.http.get('/');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/text\/html; charset=utf-8/i);
    expect(response.text).toContain('<html lang="en">');
    expect(response.text).toContain('id="login-form"');
    expect(response.text).toContain('id="apply-form"');
  });

  it('LM-FR-08 serves the script and the stylesheet as UTF-8 without a token', async () => {
    const script = await testApp.http.get('/app.js');
    const styles = await testApp.http.get('/styles.css');
    expect(script.status).toBe(200);
    expect(script.headers['content-type']).toMatch(/javascript; charset=utf-8/i);
    expect(styles.status).toBe(200);
    expect(styles.headers['content-type']).toMatch(/text\/css; charset=utf-8/i);
  });

  it('LM-FR-08 uses no inline script, inline style or inline event handler (helmet CSP)', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/<style[\s>]/i);
    expect(html).not.toMatch(/\sstyle\s*=/i);
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    scripts.forEach((tag) => expect(tag).toMatch(/\ssrc="\/(endpoints|app)\.js"/));
    expect(html).not.toMatch(/<script[^>]*>[^<\s]/i);
  });

  it('LM-FR-08 loads nothing from another origin', () => {
    expect(read('index.html')).not.toMatch(/(src|href)="https?:\/\//i);
    expect(read('styles.css')).not.toMatch(/https?:\/\//i);
  });

  it('LM-FR-08 never renders API data with innerHTML', () => {
    expect(read('app.js')).not.toMatch(
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/,
    );
  });

  it('LM-FR-08 declares Bangla text support and a mobile viewport', () => {
    expect(read('index.html')).toContain('name="viewport"');
    expect(read('index.html')).toContain('lang="bn"');
    expect(read('styles.css')).toContain('Noto Sans Bengali');
  });

  it('LM-FR-08 serves the endpoint table before the app script', async () => {
    const html = read('index.html');
    expect(html.indexOf('/endpoints.js')).toBeGreaterThan(-1);
    expect(html.indexOf('/endpoints.js')).toBeLessThan(html.indexOf('/app.js'));
    const response = await testApp.http.get('/endpoints.js');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/javascript; charset=utf-8/i);
  });

  it('LM-FR-08 contract: every endpoint the page calls exists in the OpenAPI document', async () => {
    type Endpoint = { method: string; path: string };
    const table = runInNewContext(`${read('endpoints.js')}\nLM_ENDPOINTS`) as Record<
      string,
      Endpoint
    >;
    const entries = Object.entries(table);
    expect(entries.length).toBeGreaterThanOrEqual(12);

    const doc = await testApp.http.get('/api/docs-json');
    expect(doc.status).toBe(200);
    const paths = (doc.body as { paths: Record<string, Record<string, unknown>> }).paths;
    entries.forEach(([name, { method, path }]) => {
      const operations = paths[`/api/v1${path}`];
      expect({ name, path, found: Boolean(operations) }).toEqual({ name, path, found: true });
      expect({ name, method, found: Boolean(operations[method.toLowerCase()]) }).toEqual({
        name,
        method,
        found: true,
      });
    });
  });

  it('LM-FR-08 app.js only calls endpoints named in the table', () => {
    const table = runInNewContext(`${read('endpoints.js')}\nLM_ENDPOINTS`) as Record<
      string,
      unknown
    >;
    const used = [...read('app.js').matchAll(/\b(?:json|call)\('([a-z]+)'/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    used.forEach((name) => expect(Object.keys(table)).toContain(name));
    expect(read('app.js')).not.toMatch(/'\/(auth|leave-|balances)/);
  });

  it('LM-FR-08 reads the response fields the API documents', () => {
    const script = read('app.js');
    [
      'leaveTypeName',
      'entitlementDays',
      'pendingDays',
      'availableDays',
      'employeeName',
      'sufficient',
      'perYear',
    ].forEach((field) => expect(script).toContain(field));
    ['reservedDays', 'allocatedDays', 'data.items', 'data.data'].forEach((guess) =>
      expect(script).not.toContain(guess),
    );
  });
});
