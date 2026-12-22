// The panels that read the same for one repo and for a whole module.
import { DayBars } from '@/components/charts/DayBars'
import { Donut } from '@/components/charts/Donut'
import { HeatGrid } from '@/components/charts/HeatGrid'
import { Panel } from '@/components/charts/panel'
import { Legend } from '@/components/charts/StackBar'
import { Treemap } from '@/components/charts/Treemap'
import type { RepoActivity } from '@/lib/dto'
import { useWords } from '@/lib/words'
import {
  bucketsOf,
  commitKinds,
  fileKinds,
  hoursOf,
  SERIES,
  languagesOf,
  sumOf,
  within,
  type Bucket,
} from '@/modules/activity/lib/activity'

interface PanelProps {
  repos: readonly RepoActivity[]
}
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const
/* 2024-01-01 was a Monday. */
const weekdayDate = (day: number) => new Date(Date.UTC(2024, 0, 1 + day))

export function useBucketText(): (bucket: Bucket) => string {
  const { date } = useWords()
  return bucket => (bucket.from === bucket.to ? date(bucket.from, 'full') : `${date(bucket.from, 'short')} – ${date(bucket.to, 'short')}`)
}
export function useShare(): (part: number) => string {
  const { num } = useWords()
  return part => `${part > 0 && part < 0.01 ? '<' : ''}${num(Math.max(part > 0 ? 1 : 0, Math.round(part * 100)))}%`
}

export function Hours({ repos }: PanelProps) {
  const { t, lang, digits } = useWords()
  const hours = hoursOf(repos)
  const name = (day: number, weekday: 'short' | 'long') => weekdayDate(day).toLocaleDateString(lang, { weekday, timeZone: 'UTC' })
  return (
    <Panel icon="clock" title={t('act.hours')} note={t('act.hours.text')}>
      <HeatGrid
        label={t('act.hours')}
        className="small"
        rows={WEEKDAYS.map(day => ({ key: day, label: name(day, 'short'), says: name(day, 'long') }))}
        columns={HOURS.map(hour => ({
          key: hour,
          label: hour % 3 ? '' : digits(hour),
          says: `${digits(String(hour).padStart(2, '0'))}:${digits('00')}`,
        }))}
        value={(day, hour) => hours[day * 24 + hour] ?? 0}
        says={value => t('act.commits.n', { n: value })}
      />
    </Panel>
  )
}

export function Languages({ repos }: PanelProps) {
  const { t, short, full } = useWords()
  const share = useShare()
  const parts = languagesOf(repos)
  return (
    <Panel icon="code" title={t('act.languages')} note={t('act.languages.text')}>
      <Treemap
        parts={parts}
        height={250}
        note={part => t('act.lines.n', { n: part.value, count: short(part.value) })}
        says={(part, size) => `${part.label}: ${t('act.lines.n', { n: part.value, count: full(part.value) })}, ${share(size)}`}
      />
      <Legend parts={parts.slice(0, SERIES)} />
    </Panel>
  )
}

export function CommitKinds({ repos }: PanelProps) {
  const { t, full } = useWords()
  const parts = commitKinds(repos, kind => t(`act.kind.${kind}`))
  const total = sumOf(parts, part => part.value)
  return (
    <Panel icon="commit" title={t('act.kinds')} note={t('act.kinds.text')}>
      <Donut parts={parts} center={full(total)} unit={t('act.commits')} amount={full} share={useShare()} />
    </Panel>
  )
}

export function FileKinds({ repos }: PanelProps) {
  const { t, full, short } = useWords()
  const parts = fileKinds(repos, kind => t(`act.file.${kind}`))
  return (
    <Panel icon="layers" title={t('act.files')} note={t('act.files.text')}>
      <Donut parts={parts} center={short(sumOf(parts, part => part.value))} unit={t('act.lines')} amount={full} share={useShare()} />
    </Panel>
  )
}

const LABELS = 7
export function Lines({ repos }: PanelProps) {
  const { t, full, date } = useWords()
  const text = useBucketText()
  const all = repos.flatMap(repo => repo.days)
  const days = bucketsOf(repos).map(bucket => {
    const inside = within(all, bucket)
    const [up, down] = [sumOf(inside, ([, , added]) => added), sumOf(inside, ([, , , removed]) => removed)]
    return {
      key: bucket.key,
      label: date(bucket.from, 'short'),
      up,
      down,
      says: `${text(bucket)}: ${t('act.updown', { up: full(up), down: full(down) })}`,
    }
  })
  return (
    <Panel icon="plusminus" title={t('act.change')} note={t('act.change.text')}>
      <DayBars days={days} label={t('act.change')} every={Math.max(1, Math.ceil(days.length / LABELS))} />
    </Panel>
  )
}
