import { addDays, IsoDate, weekdayOf, WeekdayCode, yearOf } from '../common/dates';
import type { RequestYearDays } from '../leave-requests/leave-requests.repository';

export interface WorkingRange {
  fromDate: IsoDate;
  toDate: IsoDate;
  workingDays: number;
  days: RequestYearDays[];
}

/**
 * Starts at the first working day on or after `startFrom` and walks forward until
 * `workingDays` working days are covered; counts them per calendar year.
 */
export function buildWorkingRange(
  startFrom: IsoDate,
  workingDays: number,
  weekend: WeekdayCode[],
): WorkingRange {
  const perYear = new Map<number, number>();
  let fromDate: IsoDate | undefined;
  let cursor = startFrom;
  let counted = 0;
  while (counted < workingDays) {
    if (!weekend.includes(weekdayOf(cursor))) {
      fromDate ??= cursor;
      perYear.set(yearOf(cursor), (perYear.get(yearOf(cursor)) ?? 0) + 1);
      counted += 1;
    }
    if (counted < workingDays) cursor = addDays(cursor, 1);
  }
  const days = [...perYear.entries()].map(([year, count]) => ({ year, workingDays: count }));
  return { fromDate: fromDate as IsoDate, toDate: cursor, workingDays, days };
}
