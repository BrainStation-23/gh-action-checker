// The panels that read the same for one repo and for a whole module.
import type { ReposProps } from '@/modules/activity/lib/props'
import { sumOf } from '@/lib/numbers'
import { AmountList } from '@/components/charts/AmountList'
import { DayBars } from '@/components/charts/DayBars'
import { Donut } from '@/components/charts/Donut'
import { HeatGrid } from '@/components/charts/HeatGrid'
import { Panel } from '@/components/charts/panel'
import { Legend } from '@/components/charts/StackBar'
import { Treemap } from '@/components/charts/Treemap'
import { guarded } from '@/components/ui/safe'
import { callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import { bucketsOf, fileKinds, hoursOf, languagesOf, within, type Bucket } from '@/modules/activity/lib/activity'

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const
/* 2024-01-01 was a Monday. */
const weekdayDate = (day: number) => new Date(Date.UTC(2024, 0, 1 + day))

export function useBucketText(): (bucket: Bucket) => string {
  const { date } = useWords()
  return bucket => (bucket.from === bucket.to ? date(bucket.from, 'full') : `${date(bucket.from, 'short')} – ${date(bucket.to, 'short')}`)
}
/** What would be rounded to nothing, or to all, is neither. */
const LEAST = 0.001
export function useShare(): (part: number) => string {
  const { num } = useWords()
  return part => {
    if (part > 0 && part < LEAST) return `<${num(LEAST * 100)}%`
    if (part > 1 - LEAST && part < 1) return `>${num(100 - LEAST * 100)}%`
    return `${num(part * 100)}%`
  }
}

/** The commits of one hour on all seven days, as a bar over its column. */
function HourSum({ value, most, title }: { value: number; most: number; title: string }) {
  const { translate, digits } = useWords()
  return (
    <span
      className="hour-sum"
      data-peak={value === most || undefined}
      {...callout({ title, value: translate('act.commits.n', { n: value }) })}
    >
      {value > 0 && (
        <i className="pc-tall" {...measured({ tall: Math.max(3, (value / most) * 100) })}>
          <b data-counts="commit">{digits(value)}</b>
        </i>
      )}
    </span>
  )
}

function HoursCard({ repos }: ReposProps) {
  const { translate, lang, digits } = useWords()
  const hours = hoursOf(repos)
  const madeAt = (day: number, hour: number) => hours[day * 24 + hour] ?? 0
  const [byHour, byDay] = [
    HOURS.map(hour => sumOf(WEEKDAYS, day => madeAt(day, hour))),
    WEEKDAYS.map(day => sumOf(HOURS, hour => madeAt(day, hour))),
  ]
  const [busiest, fullest] = [Math.max(1, ...byHour), Math.max(1, ...byDay)]
  const peaks = HOURS.filter(hour => byHour[hour] === busiest)
  const name = (day: number, weekday: 'short' | 'long') => weekdayDate(day).toLocaleDateString(lang, { weekday, timeZone: 'UTC' })
  const clock = (hour = 0) => digits(`${String(hour).padStart(2, '0')}:00`)
  return (
    <Panel hint="hours" wide icon="clock" title={translate('act.hours')} note={translate('act.hours.text')}>
      {peaks.length === 1 && (
        <p className="chart-says">
          {translate('act.clock.peak', { hour: clock(peaks[0]), commits: translate('act.commits.n', { n: busiest }) })}
        </p>
      )}
      <div className="week-map">
        <HeatGrid
          label={translate('act.hours')}
          className="small"
          rows={WEEKDAYS.map(day => ({ key: day, label: name(day, 'short'), says: name(day, 'long') }))}
          columns={HOURS.map(hour => ({ key: hour, label: hour % 3 ? '' : digits(hour), says: clock(hour) }))}
          value={madeAt}
          says={value => translate('act.commits.n', { n: value })}
          over={hour => <HourSum value={byHour[hour] ?? 0} most={busiest} title={clock(hour)} />}
          end={day => (
            <span className="day-sum">
              <i className="thin hue-chart-1" {...measured({ v: (byDay[day] ?? 0) / fullest })} />
              <b data-counts="commit">{digits(byDay[day] ?? 0)}</b>
            </span>
          )}
        />
        <p className="axis-name">{translate('act.axis.hour')}</p>
      </div>
    </Panel>
  )
}
export const Hours = guarded({ id: 'hours', icon: 'clock', title: 'act.hours', wide: true }, HoursCard)

function LanguagesCard({ repos }: ReposProps) {
  const { translate, short, full, site } = useWords()
  const share = useShare()
  const parts = languagesOf(site, repos)
  return (
    <Panel id="code" wide icon="code" title={translate('act.languages')} note={translate('act.languages.text')}>
      <Treemap
        parts={parts}
        height={250}
        note={value => translate('act.lines.n', { n: value, count: short(value) })}
        brief={short}
        says={(part, size) => `${part.label}: ${translate('act.lines.n', { n: part.value, count: full(part.value) })}, ${share(size)}`}
      />
      <AmountList
        parts={parts}
        label={translate('act.languages')}
        amount={full}
        share={share}
        all={translate('act.languages.all', { n: parts.length })}
        testid="activity-languages-all"
      />
    </Panel>
  )
}
export const Languages = guarded({ id: 'code', icon: 'code', title: 'act.languages', wide: true }, LanguagesCard)

function FileKindsCard({ repos }: ReposProps) {
  const { translate, full, short } = useWords()
  const parts = fileKinds(repos, kind => translate(`act.file.${kind}`))
  return (
    <Panel hint="files" icon="layers" title={translate('act.files')} note={translate('act.files.text')}>
      <Donut
        parts={parts}
        center={short(sumOf(parts, part => part.value))}
        unit={translate('act.lines')}
        amount={full}
        share={useShare()}
      />
    </Panel>
  )
}
export const FileKinds = guarded({ id: 'file-kinds', icon: 'layers', title: 'act.files' }, FileKindsCard)

const LABELS = 7
function LinesCard({ repos }: ReposProps) {
  const { translate, full, short, date } = useWords()
  const text = useBucketText()
  const all = repos.flatMap(repo => repo.days)
  const days = bucketsOf(repos).map(bucket => {
    const inside = within(all, bucket)
    const [up, down] = [sumOf(inside, ([, , added]) => added), sumOf(inside, ([, , , removed]) => removed)]
    return {
      key: bucket.key,
      card: {
        title: text(bucket),
        rows: [
          { label: translate('act.added'), value: full(up), hue: 'hue-green' },
          { label: translate('act.removed'), value: full(down), hue: 'hue-red' },
        ],
      },
      label: date(bucket.from, 'short'),
      up,
      down,
      texts: [short(up), short(down)] as const,
      says: `${text(bucket)}: ${translate('act.updown', { up: full(up), down: full(down) })}`,
    }
  })
  return (
    <Panel hint="change" icon="plusminus" title={translate('act.change')} note={translate('act.change.text')}>
      <DayBars days={days} label={translate('act.change')} every={Math.max(1, Math.ceil(days.length / LABELS))} />
      <Legend
        parts={[
          { key: 'up', label: `${translate('act.added')}: ${short(sumOf(days, day => day.up))}`, hue: 'hue-green' },
          { key: 'down', label: `${translate('act.removed')}: ${short(sumOf(days, day => day.down))}`, hue: 'hue-red' },
        ]}
      />
    </Panel>
  )
}
export const Lines = guarded({ id: 'lines', icon: 'plusminus', title: 'act.change' }, LinesCard)
