import { z } from 'zod';
import { isValidTimeZone, toWeekdayCode, WeekdayCode } from '../common/dates';

const DEFAULT_PORT = 3000;
const MIN_SECRET_LENGTH = 32;
const DEFAULT_LOGIN_LIMIT = 10;
const DEFAULT_LOGIN_WINDOW_SECONDS = 60;

const weekendDays = z
  .string()
  .default('FRI,SAT')
  .transform((text, ctx) => {
    const codes: WeekdayCode[] = [];
    for (const part of text.split(',').filter((item) => item.trim() !== '')) {
      const code = toWeekdayCode(part);
      if (!code) {
        ctx.addIssue({ code: 'custom', message: `"${part.trim()}" is not a weekday` });
        return z.NEVER;
      }
      if (!codes.includes(code)) codes.push(code);
    }
    return codes;
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_PORT),
  DATABASE_URL: z
    .string()
    .min(1, 'is required')
    .regex(/^file:.+/, 'must be a SQLite file URL such as file:./data/leave.db'),
  JWT_SECRET: z.string().min(MIN_SECRET_LENGTH, `must be at least ${MIN_SECRET_LENGTH} characters`),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+(s|m|h|d)$/, 'must look like 30m, 8h or 7d')
    .default('8h'),
  WEEKEND_DAYS: weekendDays,
  TZ: z
    .string()
    .default('Asia/Dhaka')
    .refine(isValidTimeZone, 'must be an IANA time zone such as Asia/Dhaka'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((text) =>
      text
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  BODY_LIMIT: z
    .string()
    .regex(/^\d+(b|kb|mb)$/i, 'must look like 100kb')
    .default('100kb'),
  LOGIN_RATE_LIMIT: z.coerce.number().int().min(1).default(DEFAULT_LOGIN_LIMIT),
  LOGIN_RATE_WINDOW_SECONDS: z.coerce.number().int().min(1).default(DEFAULT_LOGIN_WINDOW_SECONDS),
});

/** Validated, typed settings. Injected wherever configuration is needed. */
export class AppConfig {
  nodeEnv!: 'development' | 'test' | 'production';
  port!: number;
  databaseUrl!: string;
  jwtSecret!: string;
  jwtExpiresIn!: string;
  weekendDays!: WeekdayCode[];
  timeZone!: string;
  corsOrigins!: string[];
  bodyLimit!: string;
  loginRateLimit!: number;
  loginRateWindowSeconds!: number;
}

export class EnvValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'EnvValidationError';
  }
}

/** Validates raw environment variables. Messages name the variable but never print its value. */
export function loadAppConfig(
  raw: NodeJS.ProcessEnv | Record<string, string | undefined>,
): AppConfig {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`),
    );
  }
  const env = result.data;
  return Object.assign(new AppConfig(), {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    weekendDays: env.WEEKEND_DAYS,
    timeZone: env.TZ,
    corsOrigins: env.CORS_ORIGINS,
    bodyLimit: env.BODY_LIMIT,
    loginRateLimit: env.LOGIN_RATE_LIMIT,
    loginRateWindowSeconds: env.LOGIN_RATE_WINDOW_SECONDS,
  });
}
