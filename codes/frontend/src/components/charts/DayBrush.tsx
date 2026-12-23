// A bar per day that is also the range picker: press on a day, drag to another, and the days between are chosen.
import { useState, type PointerEvent } from 'react'
import { callout } from '@/lib/callout'
import { daysBetween } from '@/lib/calendar'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'

interface Props {
  days: readonly (readonly [day: string, count: number])[]
  from: string
  to: string
  label: string
  onPick: (first: string, last: string) => void
}
const LABEL_WIDTH = 64

export function DayBrush({ days, from, to, label, onPick }: Props) {
  const { date, t } = useWords()
  const [watch, width] = useWidth<HTMLUListElement>()
  const [drag, setDrag] = useState<readonly [string, string] | null>(null)
  const counts = new Map(days)
  const [first, last] = [days[0]?.[0], days.at(-1)?.[0]]
  if (!first || !last) return null
  const all = daysBetween(first, last)
  const most = Math.max(1, ...counts.values())
  const [low, high] = drag ? [...drag].sort() : [from.slice(0, 10), to.slice(0, 10)]
  const chosen = (day: string) => (!low && !high) || (day >= (low ?? '') && (!high || day <= high))
  const every = width ? Math.max(1, Math.ceil((all.length * LABEL_WIDTH) / width)) : all.length
  const under = (event: PointerEvent) =>
    document
      .elementsFromPoint(event.clientX, event.currentTarget.getBoundingClientRect().top + 20)
      .find(node => node.closest('[data-day]'))
      ?.closest<HTMLElement>('[data-day]')?.dataset.day
  return (
    <ul
      ref={watch}
      className="day-brush"
      aria-label={label}
      onPointerDown={event => {
        const day = event.button === 0 ? under(event) : undefined
        if (!day) return
        event.currentTarget.setPointerCapture(event.pointerId)
        setDrag([day, day])
      }}
      onPointerMove={event => {
        const day = drag ? under(event) : undefined
        if (drag && day && day !== drag[1]) setDrag([drag[0], day])
      }}
      onPointerUp={() => {
        const [start, end] = drag ? [...drag].sort() : []
        if (start && end) onPick(start, end)
        setDrag(null)
      }}
      onPointerCancel={() => {
        setDrag(null)
      }}
    >
      {all.map((day, at) => {
        const count = counts.get(day) ?? 0
        return (
          <li
            key={day}
            data-day={day}
            data-off={!chosen(day) || undefined}
            {...callout({ title: date(day, 'full'), value: t('rep.n', { n: count }), hue: 'var(--chart-1)' })}
          >
            <span className="sr">{`${date(day, 'full')}: ${t('rep.n', { n: count })}`}</span>
            <i data-point style={{ height: count ? `${Math.max(3, (count / most) * 100)}%` : '0', '--i': at }} aria-hidden="true" />
            <small aria-hidden="true">{at % every === 0 ? date(day, 'short') : ''}</small>
          </li>
        )
      })}
    </ul>
  )
}
