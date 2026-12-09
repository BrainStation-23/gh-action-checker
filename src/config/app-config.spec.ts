import { EnvValidationError, loadAppConfig } from './app-config';

const VALID_ENV = {
  DATABASE_URL: 'file:./data/test.db',
  JWT_SECRET: 'a-secret-that-is-at-least-thirty-two-chars',
};

describe('environment validation', () => {
  it('applies safe defaults: Friday and Saturday weekend, Asia/Dhaka, port 3000, 8h tokens', () => {
    const config = loadAppConfig(VALID_ENV);
    expect(config.weekendDays).toEqual(['FRI', 'SAT']);
    expect(config.timeZone).toBe('Asia/Dhaka');
    expect(config.port).toBe(3000);
    expect(config.jwtExpiresIn).toBe('8h');
    expect(config.corsOrigins).toEqual([]);
  });

  it('refuses to start without JWT_SECRET', () => {
    expect(() => loadAppConfig({ DATABASE_URL: VALID_ENV.DATABASE_URL })).toThrow(
      EnvValidationError,
    );
  });

  it('refuses a JWT_SECRET shorter than 32 characters without printing it', () => {
    const attempt = () => loadAppConfig({ ...VALID_ENV, JWT_SECRET: 'short-secret' });
    expect(attempt).toThrow(/JWT_SECRET: must be at least 32 characters/);
    expect(attempt).not.toThrow(/short-secret/);
  });

  it('refuses a missing or non-SQLite DATABASE_URL', () => {
    expect(() => loadAppConfig({ JWT_SECRET: VALID_ENV.JWT_SECRET })).toThrow(/DATABASE_URL/);
    expect(() => loadAppConfig({ ...VALID_ENV, DATABASE_URL: 'postgresql://x' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('reads WEEKEND_DAYS as codes or names, ignoring case and spaces', () => {
    expect(loadAppConfig({ ...VALID_ENV, WEEKEND_DAYS: 'friday, SAT' }).weekendDays).toEqual([
      'FRI',
      'SAT',
    ]);
    expect(loadAppConfig({ ...VALID_ENV, WEEKEND_DAYS: 'sun' }).weekendDays).toEqual(['SUN']);
  });

  it('refuses an unknown weekday, a bad time zone and a bad port', () => {
    expect(() => loadAppConfig({ ...VALID_ENV, WEEKEND_DAYS: 'FRI,FUNDAY' })).toThrow(
      /WEEKEND_DAYS/,
    );
    expect(() => loadAppConfig({ ...VALID_ENV, TZ: 'Mars/Base' })).toThrow(/TZ/);
    expect(() => loadAppConfig({ ...VALID_ENV, PORT: '70000' })).toThrow(/PORT/);
  });

  it('splits CORS_ORIGINS into a list', () => {
    const config = loadAppConfig({
      ...VALID_ENV,
      CORS_ORIGINS: 'https://a.example, https://b.example',
    });
    expect(config.corsOrigins).toEqual(['https://a.example', 'https://b.example']);
  });
});
