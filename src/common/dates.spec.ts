import { addDays, isValidIsoDate, toWeekdayCode, weekdayOf, yearOf } from './dates';

describe('date helpers', () => {
  it('accepts real calendar dates and refuses impossible ones', () => {
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2027-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-1-1')).toBe(false);
    expect(isValidIsoDate(20260101)).toBe(false);
  });

  it('adds days across a year end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('knows weekdays (28 Dec 2026 is a Monday, 1 Jan 2027 a Friday)', () => {
    expect(weekdayOf('2026-12-28')).toBe('MON');
    expect(weekdayOf('2027-01-01')).toBe('FRI');
    expect(yearOf('2027-01-01')).toBe(2027);
  });

  it('reads weekday codes and names in any case', () => {
    expect(toWeekdayCode('fri')).toBe('FRI');
    expect(toWeekdayCode(' Saturday ')).toBe('SAT');
    expect(toWeekdayCode('funday')).toBeUndefined();
  });
});
