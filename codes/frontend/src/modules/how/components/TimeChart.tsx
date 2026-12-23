// The time limits of a run on one line of minutes: jobs run side by side, unless one waits for another.
import { Panel } from '@/components/charts/panel'
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { Flow, How } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { warm, warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

const TICK = 15
const NOTES = ['sync', 'download', 'database', 'cube'] as const

interface Span {
  key: string
  from: number
  minutes: number
}
/** When each job may begin at the latest, and how long it may take. */
function spansOf(how: How, { stages, after }: Flow) {
  let from = 0
  const spans: Span[] = []
  for (const stage of stages) {
    const start = from
    const minutesOf = (key: string | undefined) => how.stops[key ?? '']?.minutes ?? 0
    const jobs = stage.map(key => ({ key, from: start + minutesOf(after[key]), minutes: minutesOf(key) })).filter(job => job.minutes > 0)
    spans.push(...jobs)
    from = Math.max(start, ...jobs.map(job => job.from + job.minutes))
  }
  return { spans, most: from, row: spans.reduce((sum, job) => sum + job.minutes, 0) }
}

export function TimeChart({ how }: { how: How }) {
  const { translate, num, site } = useWords()
  const { spans, most, row } = spansOf(how, site.flow)
  const longest = Math.max(1, ...spans.map(span => span.minutes))
  const share = (minutes: number) => (minutes / (most || 1)) * 100
  return (
    <Panel id="time" icon="timer" title={translate('how.time')} note={translate('how.time.text')}>
      <p className="pair-of">
        <span>
          <b>{num(most)}</b>
          {translate('how.time.most')}
        </span>
        <span className="other">
          <b>{num(row)}</b>
          {translate('how.time.row')}
        </span>
      </p>
      <ol className="spans">
        {spans.map(({ key, from, minutes }) => {
          const title = how.stops[key]?.title ?? key
          const icon = site.flow.icons[key] ?? 'timer'
          const part = minutes / longest
          return (
            <li
              key={key}
              {...callout({
                title,
                value: translate('minutes', { n: minutes }),
                icon,
                hue: warm(part),
                share: part,
              })}
            >
              <span className="who">
                <Icon name={icon} />
                {title}
              </span>
              <span className="track">
                <i className="pc-wide" {...measured({ left: share(from), breadth: share(minutes), hue: warmHue(part) })}>
                  <b>{num(minutes)}</b>
                </i>
              </span>
            </li>
          )
        })}
        <li className="minutes" aria-hidden="true">
          <small className="unit">{translate('how.time.axis')}</small>
          <span className="scale-line">
            {Array.from({ length: Math.floor(most / TICK) + 1 }, (_, index) => (
              <small key={index} className="pc-left" {...measured({ left: share(index * TICK) })}>
                {num(index * TICK)}
              </small>
            ))}
          </span>
        </li>
      </ol>
      <ul className="chips">
        {NOTES.map((icon, index) => (
          <li
            key={icon}
            className="chip"
            tabIndex={0}
            {...callout({ title: translate(`how.quick.${index + 1}`), note: translate(`how.quick.${index + 1}.text`), icon })}
          >
            <Icon name={icon} />
            {translate(`how.quick.${index + 1}`)}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
