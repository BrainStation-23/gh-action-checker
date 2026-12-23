// One month of days to choose from. Arrow keys walk over the days and into the next month.
import '@/styles/calendar.css'
import type { KeyboardEvent } from 'react'
import { addDays, monthOf, today, weekdayOf, weeksOf } from '@/lib/calendar'
import { useWords } from '@/lib/words'

const STEPS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
const LEVELS = 4
const NONE: ReadonlyMap<string, number> = new Map()

interface MonthProps {
  month: string
  /** the chosen day, or the two ends of the chosen days */
  first: string
  last: string
  /** how much each day holds */
  counts?: ReadonlyMap<string, number>
  onDay: (day: string) => void
  /** the arrow keys went to a day of another month */
  onFar?: (day: string) => void
}
export function MonthGrid({ month, first, last, counts = NONE, onDay, onFar }: MonthProps) {
  const { digits, date, translate, full, lang } = useWords()
  const most = Math.max(1, ...counts.values())
  const now = today()
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  })
  const move = (event: KeyboardEvent<HTMLButtonElement>, day: string) => {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const next = addDays(day, step)
    const months = event.currentTarget.closest('.months')
    const button = () => months?.querySelector<HTMLElement>(`[data-day="${next}"]`)
    /* a narrow window hides the first of two months */
    if (button()?.offsetParent) {
      button()?.focus({ preventScroll: true })
      return
    }
    onFar?.(next)
    requestAnimationFrame(() => button()?.focus({ preventScroll: true }))
  }
  return (
    <table className="month">
      <caption>{title}</caption>
      <thead>
        <tr>
          {weeksOf(month)[0]?.map(day => (
            <th key={day} scope="col">
              {translate(`cal.${weekdayOf(day)}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeksOf(month).map(week => (
          <tr key={week[0]}>
            {week.map(day => {
              if (monthOf(day) !== month) return <td key={day} />
              const count = counts.get(day) ?? 0
              const within = first !== '' && day >= first && day <= last
              return (
                <td
                  key={day}
                  data-in={within || undefined}
                  data-first={day === first || undefined}
                  data-last={(within && day === last) || undefined}
                >
                  <button
                    type="button"
                    data-day={day}
                    data-level={count ? Math.ceil((count / most) * LEVELS) : 0}
                    aria-pressed={day === first || (within && day === last)}
                    aria-current={day === now ? 'date' : undefined}
                    aria-label={counts.size ? `${date(day, 'full')}, ${translate('rep.n', { n: count })}` : date(day, 'full')}
                    data-tip={counts.size ? `${date(day, 'full')}: ${full(count)}` : undefined}
                    onKeyDown={event => {
                      move(event, day)
                    }}
                    onClick={() => {
                      onDay(day)
                    }}
                  >
                    {digits(Number(day.slice(8)))}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
