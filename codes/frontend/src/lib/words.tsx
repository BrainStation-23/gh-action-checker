// The words of the page in the chosen language (codes/backend/resources/lang/<lang>.json) with numbers and dates written its way.
import { createContext, use, useMemo, type ReactNode } from 'react'
import { ask, useRound, type Lang } from '@/lib/api'
import type { Site } from '@/lib/dto'

type Values = Record<string, string | number>
export interface Words {
  lang: Lang
  setLang: (lang: Lang) => void
  /** A text by its key. "one|many" picks by `n`; numbers in the values are written in the language's digits. */
  t: (key: string, values?: Values) => string
  has: (key: string) => boolean
  num: (value: number) => string
  /** A count in full (92,622) and cut short (92.6K). */
  full: (value: number) => string
  short: (value: number) => string
  /** A plain date (2026-03-02), with no time zone to move it. */
  date: (day: string, style: 'short' | 'full') => string
  digits: (text: string | number) => string
  when: (stamp: string) => string
  day: (stamp: string, style: 'long' | 'medium') => string
  ago: (stamp: string) => string
  list: (items: string[]) => string
  site: Site
}

const Context = createContext<Words | null>(null)
const LOCALE: Record<Lang, string> = { en: 'en-GB', bn: 'bn-BD' }
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
]

// toFixed rounds the stored float the way the Python scorer does, so 55.15 reads 55.1 in both.
const tenth = (value: number) => String(Number(value.toFixed(1)))

export function makeWords(lang: Lang, texts: Record<string, string>, site: Site, setLang: (lang: Lang) => void): Words {
  const locale = LOCALE[lang]
  const numerals = [...new Intl.NumberFormat(locale, { useGrouping: false }).format(1234567890)]
  const figures = Object.fromEntries('1234567890'.split('').map((digit, at) => [digit, numerals[at] ?? digit]))
  const digits = (text: string | number) => String(text).replace(/\d/g, digit => figures[digit] ?? digit)
  const num = (value: number) => digits(tenth(value))
  const list = new Intl.ListFormat(locale, { type: 'conjunction' })
  const near = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })
  return {
    full: value => whole.format(value),
    short: value => compact.format(value),
    date: (day, style) =>
      new Date(`${day}T00:00:00Z`).toLocaleDateString(
        locale,
        style === 'short'
          ? { timeZone: 'UTC', day: 'numeric', month: 'short' }
          : { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
      ),
    lang,
    setLang,
    digits,
    num,
    site,
    has: key => key in texts,
    t(key, values = {}) {
      const [one = key, many = one] = (texts[key] ?? key).split('|')
      const text = values.n === 1 ? one : many
      return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
        const value = values[name]
        if (value === undefined) return whole
        return typeof value === 'number' ? num(value) : value
      })
    },
    when(stamp) {
      const date = new Date(stamp)
      if (Number.isNaN(date.getTime())) return ''
      return date.toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    },
    day: (stamp, style) =>
      new Date(stamp).toLocaleDateString(
        locale,
        style === 'long'
          ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
          : { day: 'numeric', month: 'short', year: 'numeric' },
      ),
    ago(stamp) {
      const seconds = (new Date(stamp).getTime() - Date.now()) / 1000
      const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) ?? ['minute', 60]
      return near.format(Math.round(seconds / size), unit)
    },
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
