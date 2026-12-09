import { addDays, IsoDate, weekdayOf, WeekdayCode, yearOf } from '../common/dates';
import type { RequestYearDays } from './leave-requests.repository';

export interface WorkingDaysCount {
  /** Total over all years. */
  workingDays: number;
  /** Working days per calendar year, ascending, only years with at least one working day. */
  days: RequestYearDays[];
}

/**
 * Counts the days from `fromDate` to `toDate` (both included) that are not weekend days,
 * split by calendar year (year-end split, LM-E-04). `fromDate` must not be after `toDate`.
 */
export function countWorkingDays(
  fromDate: IsoDate,
  toDate: IsoDate,
  weekend: readonly WeekdayCode[],
): WorkingDaysCount {
  const perYear = new Map<number, number>();
  let total = 0;
  for (let day = fromDate; day <= toDate; day = addDays(day, 1)) {
    if (weekend.includes(weekdayOf(day))) continue;
    const year = yearOf(day);
    perYear.set(year, (perYear.get(year) ?? 0) + 1);
    total += 1;
  }
  const days = [...perYear.entries()]
    .map(([year, workingDays]) => ({ year, workingDays }))
    .sort((a, b) => a.year - b.year);
  return { workingDays: total, days };
}
