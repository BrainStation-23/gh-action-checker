// When a schedule starts next. A code host reads its five fields in UTC: minute, hour, day, month, weekday.
type Span = readonly [low: number, high: number]
const SPANS: readonly Span[] = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 6],
]
const [MINUTE_MS, HOUR_MS] = [60_000, 3_600_000]
/** a schedule that waits longer than a year is as good as none */
const LONGEST_DAYS = 366

/** The numbers a field stands for: `*`, `5`, `1-5`, `*\/15` and lists of them. */
const valuesOf = (field: string, [low, high]: Span): number[] =>
  field.split(',').flatMap(part => {
    const [range = '*', step = ''] = part.split('/')
    const [from = low, to = step ? high : from] = range === '*' ? [low, high] : range.split('-').map(Number)
    return Array.from({ length: high - low + 1 }, (_, index) => low + index).filter(
      value => value >= from && value <= to && (value - from) % Number(step || 1) === 0,
    )
  })

export function nextOf(cron: string, now: number): number | null {
  const fields = cron.trim().split(/\s+/)
  if (fields.length !== SPANS.length) return null
  const [minutes = [], hours = [], days = [], months = [], weekdays = []] = SPANS.map((span, index) => valuesOf(fields[index] ?? '', span))
  const [, , anyDay, , anyWeekday] = fields.map(field => field === '*')
  const isDay = (day: Date) => {
    const [byDate, byWeekday] = [days.includes(day.getUTCDate()), weekdays.includes(day.getUTCDay())]
    /* two limits at once mean either of them */
    return months.includes(day.getUTCMonth() + 1) && (anyDay || anyWeekday ? byDate && byWeekday : byDate || byWeekday)
  }
  const midnight = new Date(now).setUTCHours(0, 0, 0, 0)
  for (let ahead = 0; ahead <= LONGEST_DAYS; ahead++) {
    const day = midnight + ahead * 24 * HOUR_MS
    if (!isDay(new Date(day))) continue
    const times = hours.flatMap(hour => minutes.map(minute => day + hour * HOUR_MS + minute * MINUTE_MS))
    const next = times.filter(time => time > now)
    if (next.length) return Math.min(...next)
  }
  return null
}
