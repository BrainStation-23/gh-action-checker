/** Date-only helpers. Leave days are `YYYY-MM-DD` strings; no time zone is attached to them. */
export type IsoDate = string;

export const WEEKDAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
export type WeekdayCode = (typeof WEEKDAY_CODES)[number];

const WEEKDAY_NAMES: Record<string, WeekdayCode> = {
  sunday: 'SUN',
  monday: 'MON',
  tuesday: 'TUE',
  wednesday: 'WED',
  thursday: 'THU',
  friday: 'FRI',
  saturday: 'SAT',
};

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/** Accepts `FRI`, `fri` or `Friday`; returns undefined for anything else. */
export function toWeekdayCode(text: string): WeekdayCode | undefined {
  const key = text.trim().toLowerCase();
  const byName = WEEKDAY_NAMES[key];
  if (byName) return byName;
  return WEEKDAY_CODES.find((code) => code.toLowerCase() === key);
}

export function isValidIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function toDbDate(value: IsoDate): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function fromDbDate(value: Date): IsoDate {
  return value.toISOString().slice(0, 10);
}

export function addDays(value: IsoDate, days: number): IsoDate {
  return fromDbDate(new Date(toDbDate(value).getTime() + days * MS_PER_DAY));
}

export function weekdayOf(value: IsoDate): WeekdayCode {
  return WEEKDAY_CODES[toDbDate(value).getUTCDay()];
}

export function yearOf(value: IsoDate): number {
  return Number(value.slice(0, 4));
}

/** The calendar date of an instant as seen in the given IANA time zone. */
export function formatDateInZone(instant: Date, timeZone: string): IsoDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone });
    return true;
  } catch {
    return false;
  }
}
