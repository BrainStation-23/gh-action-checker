import { Clock } from './clock';

class FixedClock extends Clock {
  constructor(private readonly instant: string) {
    super('Asia/Dhaka');
  }
  override now(): Date {
    return new Date(this.instant);
  }
}

describe('Clock "today" in Asia/Dhaka', () => {
  it('is still the same day one second before midnight in Dhaka', () => {
    expect(new FixedClock('2026-12-31T17:59:59Z').today()).toBe('2026-12-31');
  });

  it('is the next day at midnight in Dhaka, which is 18:00 UTC', () => {
    expect(new FixedClock('2026-12-31T18:00:00Z').today()).toBe('2027-01-01');
  });

  it('is already tomorrow in Dhaka while UTC is still today', () => {
    expect(new FixedClock('2026-03-10T20:30:00Z').today()).toBe('2026-03-11');
  });

  it('follows the instant, not the machine time zone', () => {
    const original = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    try {
      expect(new FixedClock('2026-06-15T19:00:00Z').today()).toBe('2026-06-16');
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  it('uses the real current time by default', () => {
    expect(new Clock('Asia/Dhaka').today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
