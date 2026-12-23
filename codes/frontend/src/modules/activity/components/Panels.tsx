// The panels that read the same for one repo and for a whole module.
import { AmountList } from '@/components/charts/AmountList'
import { DayBars } from '@/components/charts/DayBars'
import { Donut } from '@/components/charts/Donut'
import { HeatGrid } from '@/components/charts/HeatGrid'
import { Panel } from '@/components/charts/panel'
import { Legend } from '@/components/charts/StackBar'
import { Treemap } from '@/components/charts/Treemap'
import { guarded } from '@/components/ui/safe'
import type { RepoActivity } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { bucketsOf, commitKinds, fileKinds, hoursOf, languagesOf, sumOf, within, type Bucket } from '@/modules/activity/lib/activity'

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
  return part => {
    if (part > 0 && part < 0.01) return `<${num(1)}%`
    if (part > 0.99 && part < 1) return `>${num(99)}%`
    return `${num(Math.round(part * 100))}%`
  }
}

function HoursCard({ repos }: PanelProps) {
  const { t, lang, digits } = useWords()
  const hours = hoursOf(repos)
  const name = (day: number, weekday: 'short' | 'long') => weekdayDate(day).toLocaleDateString(lang, { weekday, timeZone: 'UTC' })
  return (
    <Panel hint="hours" icon="clock" title={t('act.hours')} note={t('act.hours.text')}>
      <div>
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
        <p className="axis-name">{t('act.axis.hour')}</p>
      </div>
    </Panel>
  )
}
export const Hours = guarded({ id: 'hours', icon: 'clock', title: 'act.hours' }, HoursCard)

function LanguagesCard({ repos }: PanelProps) {
  const { t, short, full, site } = useWords()
  const share = useShare()
  const parts = languagesOf(site, repos)
  return (
    <Panel id="code" wide icon="code" title={t('act.languages')} note={t('act.languages.text')}>
      <Treemap
        parts={parts}
        height={250}
        note={value => t('act.lines.n', { n: value, count: short(value) })}
        brief={short}
        says={(part, size) => `${part.label}: ${t('act.lines.n', { n: part.value, count: full(part.value) })}, ${share(size)}`}
      />
      <AmountList
        parts={parts}
        label={t('act.languages')}
        amount={full}
        share={share}
        all={t('act.languages.all', { n: parts.length })}
        testid="activity-languages-all"
      />
    </Panel>
  )
}
export const Languages = guarded({ id: 'code', icon: 'code', title: 'act.languages', wide: true }, LanguagesCard)

function CommitKindsCard({ repos }: PanelProps) {
  const { t, full } = useWords()
  const parts = commitKinds(repos, kind => t(`act.kind.${kind}`))
  const total = sumOf(parts, part => part.value)
  return (
    <Panel hint="kinds" icon="commit" title={t('act.kinds')} note={t('act.kinds.text')}>
      <Donut parts={parts} center={full(total)} unit={t('act.commits')} amount={full} share={useShare()} />
    </Panel>
  )
}
export const CommitKinds = guarded({ id: 'commit-kinds', icon: 'commit', title: 'act.kinds' }, CommitKindsCard)

function FileKindsCard({ repos }: PanelProps) {
  const { t, full, short } = useWords()
  const parts = fileKinds(repos, kind => t(`act.file.${kind}`))
  return (
    <Panel hint="files" icon="layers" title={t('act.files')} note={t('act.files.text')}>
      <Donut parts={parts} center={short(sumOf(parts, part => part.value))} unit={t('act.lines')} amount={full} share={useShare()} />
    </Panel>
  )
}
export const FileKinds = guarded({ id: 'file-kinds', icon: 'layers', title: 'act.files' }, FileKindsCard)

const LABELS = 7
function LinesCard({ repos }: PanelProps) {
  const { t, full, short, date } = useWords()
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
          { label: t('act.added'), value: full(up), hue: 'var(--green)' },
          { label: t('act.removed'), value: full(down), hue: 'var(--red)' },
        ],
      },
      label: date(bucket.from, 'short'),
      up,
      down,
      texts: [short(up), short(down)] as const,
      says: `${text(bucket)}: ${t('act.updown', { up: full(up), down: full(down) })}`,
    }
  })
  return (
    <Panel hint="change" icon="plusminus" title={t('act.change')} note={t('act.change.text')}>
      <DayBars days={days} label={t('act.change')} every={Math.max(1, Math.ceil(days.length / LABELS))} />
      <Legend
        parts={[
          { key: 'up', label: `${t('act.added')}: ${short(sumOf(days, day => day.up))}`, hue: 'var(--green)' },
          { key: 'down', label: `${t('act.removed')}: ${short(sumOf(days, day => day.down))}`, hue: 'var(--red)' },
        ]}
      />
    </Panel>
  )
}
export const Lines = guarded({ id: 'lines', icon: 'plusminus', title: 'act.change' }, LinesCard)
