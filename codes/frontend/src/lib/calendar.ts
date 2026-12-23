// Plain days as text, YYYY-MM-DD. All of it is counted in UTC, so no time zone can move a day.
export const DAY_MS = 86_400_000
const DAYS = 7

const startOf = (day: string) => Date.parse(`${day}T00:00:00Z`)
const text = (time: number) => new Date(time).toISOString().slice(0, 10)

export const addDays = (day: string, count: number) => text(startOf(day) + count * DAY_MS)
export const weekdayOf = (day: string) => new Date(startOf(day)).getUTCDay()
export const monthOf = (day: string) => day.slice(0, 7)
/** The day and the time of a moment, YYYY-MM-DDTHH:MM. */
export const dayOf = (moment: string) => moment.slice(0, 10)
export const timeOf = (moment: string) => moment.slice(11, 16)

/** Today where the reader is. */
export function today(): string {
  const now = new Date()
  return text(now.getTime() - now.getTimezoneOffset() * 60_000)
}

export function addMonths(month: string, count: number): string {
  const first = new Date(startOf(`${month}-01`))
  first.setUTCMonth(first.getUTCMonth() + count)
  return monthOf(text(first.getTime()))
}

/** The weeks of a month from Sunday, with the days of its neighbours that share them. */
export function weeksOf(month: string): string[][] {
  const first = `${month}-01`
  const start = addDays(first, -weekdayOf(first))
  const days = weekdayOf(first) + new Date(startOf(`${addMonths(month, 1)}-01`) - DAY_MS).getUTCDate()
  return Array.from({ length: Math.ceil(days / DAYS) }, (_, week) =>
    Array.from({ length: DAYS }, (_day, day) => addDays(start, week * DAYS + day)),
  )
}

/** Every day from the first to the last, both in. */
export function daysBetween(first: string, last: string): string[] {
  const count = Math.max(0, Math.round((startOf(last) - startOf(first)) / DAY_MS)) + 1
  return Array.from({ length: count }, (_, step) => addDays(first, step))
}
