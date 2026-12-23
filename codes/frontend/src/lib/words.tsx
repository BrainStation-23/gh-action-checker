// The words of the page in the chosen language (codes/backend/resources/lang/<lang>.json) with numbers and dates written its way.
import { createContext, use, useMemo, type ReactNode } from 'react'
import { ask, useRound, type Lang } from '@/lib/api'
import { today, DAY_MS } from '@/lib/calendar'
import type { Site } from '@/lib/dto'

type Values = Record<string, string | number>
export interface Words {
  lang: Lang
  setLang: (lang: Lang) => void
  /** A text by its key. "one|many" picks by `n`; numbers in the values are written in the language's digits. */
  translate: (key: string, values?: Values) => string
  /** a text that came from the server, with its values */
  say: (text: string, values?: Values) => string
  has: (key: string) => boolean
  num: (value: number) => string
  /** A count in full (92,622) and cut short (92.6K). */
  full: (value: number) => string
  short: (value: number) => string
  /** A plain date (2026-03-02), with no time zone to move it. */
  date: (day: string, style: 'short' | 'dated' | 'full') => string
  /** a length of time in its largest whole unit */
  span: (seconds: number, style?: 'long' | 'short') => string
  /** `2026-12` in words */
  month: (month: string) => string
  digits: (text: string | number) => string
  when: (stamp: string) => string
  /** A moment by the clock of whoever wrote it, not the reader's. */
  clock: (stamp: string, style?: 'dated') => string
  day: (stamp: string, style: 'long' | 'medium') => string
  ago: (stamp: string) => string
  /** How many days from today a day is, in words. */
  away: (day: string) => string
  list: (items: string[]) => string
  site: Site
}

const Context = createContext<Words | null>(null)
const LOCALE: Record<Lang, string> = { en: 'en-GB', bn: 'bn-BD' }
/** A time of day, 00 to 23 in both languages: Bangla would write an English AM or PM behind it. */
const HOURS = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
]

/** A page of an older build can ask for a word that was renamed: its last part reads better than the key. */
const spoken = (key: string) => {
  const last = key.slice(key.lastIndexOf('.') + 1)
  return last.charAt(0).toUpperCase() + last.slice(1)
}
/* A number or a date that damaged data leaves without sense is a dash, never "NaN" or "Invalid Date". */
const NONE = '–'
const ifNumber = (write: (value: number) => string) => (value: number) => (Number.isFinite(value) ? write(value) : NONE)
const utcOf = (stamp: string | null) => `${stamp?.slice(0, 16) ?? ''}Z`
function ifMoment(stamp: string | null, write: (moment: Date) => string): string {
  const moment = new Date(stamp ?? '')
  return Number.isNaN(moment.getTime()) ? NONE : write(moment)
}
// toFixed rounds the stored float the way the Python scorer does, so 55.15 reads 55.1 in both.
/* an exact quarter is a tie, which the scorer rounds to the even digit */
const tenth = (value: number) => String(Number((value % 1 === 0.25 ? value - 0.05 : value).toFixed(1)))

const DATES = {
  month: { timeZone: 'UTC', month: 'long', year: 'numeric' },
  date: { timeZone: 'UTC', day: 'numeric', month: 'short' },
  dated: { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' },
  fullDate: { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  when: { day: 'numeric', month: 'short', ...HOURS },
  clock: { timeZone: 'UTC', day: 'numeric', month: 'short', ...HOURS },
  datedClock: { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', ...HOURS },
  longDay: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  day: { day: 'numeric', month: 'short', year: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>
const DAY_STYLES = { short: 'date', dated: 'dated', full: 'fullDate' } as const
/** Each way to write a date is made once, when it is first wanted: making one costs more than a hundred dates written. */
function datesIn(locale: string) {
  const made = new Map<keyof typeof DATES, Intl.DateTimeFormat>()
  return (name: keyof typeof DATES) => (moment: Date) => {
    const found = made.get(name) ?? new Intl.DateTimeFormat(locale, DATES[name])
    made.set(name, found)
    return found.format(moment)
  }
}

function makeWords(lang: Lang, texts: Record<string, string>, site: Site, setLang: (lang: Lang) => void): Words {
  const locale = LOCALE[lang]
  const write = datesIn(locale)
  const numerals = [...new Intl.NumberFormat(locale, { useGrouping: false }).format(1234567890)]
  const figures = Object.fromEntries('1234567890'.split('').map((digit, index) => [digit, numerals[index] ?? digit]))
  const digits = (text: string | number) => String(text).replace(/\d/g, digit => figures[digit] ?? digit)
  const num = ifNumber(value => digits(tenth(value)))
  const list = new Intl.ListFormat(locale, { type: 'conjunction' })
  const near = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const lengthIn = (unit: 'second' | 'minute', unitDisplay: 'long' | 'short') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay })
  const lengths = {
    long: { second: lengthIn('second', 'long'), minute: lengthIn('minute', 'long') },
    short: { second: lengthIn('second', 'short'), minute: lengthIn('minute', 'short') },
  }
  /* Bangla has no short form people know: 34,400 is "৩৪.৪ হাজার", never "৩৪.৪ হা". */
  const compact = new Intl.NumberFormat(locale, {
    notation: 'compact',
    compactDisplay: lang === 'bn' ? 'long' : 'short',
    maximumFractionDigits: 1,
  })
  /* a number stays on the line of the word it counts */
  const say = (text: string, values: Values = {}) =>
    text.replace(/\{(\w+)\}( ?)/g, (whole, name: string, space: string) => {
      const value = values[name]
      if (value === undefined) return whole
      return typeof value === 'number' ? num(value) + (space && '\u00a0') : value + space
    })
  return {
    full: ifNumber(value => whole.format(value)),
    short: ifNumber(value => compact.format(value)),
    span: (seconds, style = 'long') =>
      ifNumber(length => (length < 60 ? lengths[style].second.format(length) : lengths[style].minute.format(Math.round(length / 60))))(
        seconds,
      ),
    month: month => ifMoment(`${month}-01T00:00:00Z`, write('month')),
    date: (day, style) => ifMoment(`${day}T00:00:00Z`, write(DAY_STYLES[style])),
    lang,
    setLang,
    digits,
    num,
    site,
    say,
    has: key => key in texts,
    translate(key, values = {}) {
      const [one = key, many = one] = (texts[key] ?? spoken(key)).split('|')
      const text = values.n === 1 ? one : many
      return say(text, values)
    },
    when: stamp => ifMoment(stamp, write('when')),
    clock: (stamp, style) => ifMoment(utcOf(stamp), write(style ? 'datedClock' : 'clock')),
    day: (stamp, style) => ifMoment(stamp, write(style === 'long' ? 'longDay' : 'day')),
    ago: stamp =>
      ifMoment(stamp, moment => {
        const seconds = (moment.getTime() - Date.now()) / 1000
        const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) ?? ['minute', 60]
        return near.format(Math.round(seconds / size), unit)
      }),
    away: day =>
      ifMoment(`${day}T00:00:00Z`, date => near.format(Math.round((date.getTime() - Date.parse(`${today()}T00:00:00Z`)) / DAY_MS), 'day')),
    list: items => list.format(items),
  }
}

export function WordsProvider({ lang, setLang, children }: { lang: Lang; setLang: (lang: Lang) => void; children: ReactNode }) {
  useRound()
  const site = use(ask('site', lang))
  const texts = use(ask('lang', lang))
  const words = useMemo(() => makeWords(lang, texts, site, setLang), [lang, texts, site, setLang])
  return <Context value={words}>{children}</Context>
}

export function useWords(): Words {
  const words = use(Context)
  if (!words) throw new Error('useWords needs WordsProvider')
  return words
}
