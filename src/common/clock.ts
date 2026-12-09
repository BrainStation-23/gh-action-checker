import { Injectable } from '@nestjs/common';
import { formatDateInZone, IsoDate } from './dates';

/** The only source of "now" and "today". Tests replace it with a controllable clock. */
@Injectable()
export class Clock {
  constructor(private readonly timeZone: string) {}

  now(): Date {
    return new Date();
  }

  /** Today's date in the business time zone (Asia/Dhaka by default), `YYYY-MM-DD`. */
  today(): IsoDate {
    return formatDateInZone(this.now(), this.timeZone);
  }
}
