// Two amounts per day around one line: what came in above it, what went out below.
export interface DayBar {
  key: string
  label: string
  up: number
  down: number
  says: string
}

export function DayBars({ days, label, every }: { days: readonly DayBar[]; label: string; every: number }) {
  const most = Math.max(1, ...days.map(day => Math.max(day.up, day.down)))
  /* The root keeps a day with a large first import from flattening every other day; the tip gives the number. */
  const size = (value: number) => (value ? `${Math.max(2, Math.sqrt(value / most) * 100)}%` : '0')
  return (
    <ul className="day-bars" aria-label={label}>
      {days.map((day, at) => (
        <li key={day.key} data-tip={day.says}>
          <span className="sr">{day.says}</span>
          <i className="up" style={{ height: size(day.up) }} />
          <i className="down" style={{ height: size(day.down) }} />
          <small aria-hidden="true">{at % every === 0 ? day.label : ''}</small>
        </li>
      ))}
    </ul>
  )
}
