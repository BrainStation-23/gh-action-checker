import { countWorkingDays } from './working-days';

const FRI_SAT = ['FRI', 'SAT'] as const;
const SAT_SUN = ['SAT', 'SUN'] as const;

describe('countWorkingDays', () => {
  it('counts a single working day inclusive of both ends', () => {
    expect(countWorkingDays('2026-12-14', '2026-12-14', FRI_SAT)).toEqual({
      workingDays: 1,
      days: [{ year: 2026, workingDays: 1 }],
    });
  });

  it('skips Friday and Saturday by default (Sunday to Sunday has 6 working days)', () => {
    expect(countWorkingDays('2026-12-13', '2026-12-20', FRI_SAT).workingDays).toBe(6);
  });

  it('skips the configured weekend (Saturday and Sunday)', () => {
    expect(countWorkingDays('2026-12-14', '2026-12-20', SAT_SUN).workingDays).toBe(5);
    expect(countWorkingDays('2026-12-14', '2026-12-20', FRI_SAT).workingDays).toBe(5);
    expect(countWorkingDays('2026-12-13', '2026-12-19', SAT_SUN).workingDays).toBe(5);
  });

  it('returns 0 for a range of weekend days only', () => {
    expect(countWorkingDays('2026-12-11', '2026-12-12', FRI_SAT)).toEqual({
      workingDays: 0,
      days: [],
    });
  });

  it('counts every day when there is no weekend', () => {
    expect(countWorkingDays('2026-12-11', '2026-12-12', []).workingDays).toBe(2);
  });

  it('splits 28 Dec 2026 to 3 Jan 2027 into 4 days in 2026 and 1 in 2027', () => {
    expect(countWorkingDays('2026-12-28', '2027-01-03', FRI_SAT)).toEqual({
      workingDays: 5,
      days: [
        { year: 2026, workingDays: 4 },
        { year: 2027, workingDays: 1 },
      ],
    });
  });

  it('handles a leap day', () => {
    expect(countWorkingDays('2028-02-28', '2028-03-01', []).workingDays).toBe(3);
  });
});
