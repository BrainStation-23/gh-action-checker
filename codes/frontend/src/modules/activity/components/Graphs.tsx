// The graphs of how the work was done, for one repo or a whole module. Every count comes from /api/activity.
import type { ReposProps } from '@/modules/activity/lib/props'
import { sumOf } from '@/lib/numbers'
import { useState } from 'react'
import { AreaChart } from '@/components/charts/AreaChart'
import { Honeycomb } from '@/components/charts/Honeycomb'
import { Panel } from '@/components/charts/panel'
import { Pills } from '@/components/charts/Pills'
import { Ribbons } from '@/components/charts/Ribbons'
import { Rings } from '@/components/charts/Rings'
import { Legend } from '@/components/charts/StackBar'
import { StackColumns } from '@/components/charts/StackColumns'
import { Ticks } from '@/components/charts/Ticks'
import { guarded } from '@/components/ui/safe'
import { Segments } from '@/components/ui/segments'
import type { Activity, LatestCommit } from '@/lib/dto'
import { COMMIT_HUE, COMMIT_KINDS, COMMIT_SIZES, FILE_HUE, FILE_KINDS, HABIT_HUE, HABITS } from '@/lib/enums'
import { nameParts } from '@/lib/results'
import { useWords } from '@/lib/words'
import { useBucketText, useShare } from '@/modules/activity/components/Panels'
import {
  bucketsOf,
  dayKindsIn,
  hoursOf,
  METRIC_ICON,
  METRICS,
  movesOf,
  runningTotal,
  type Metric,
  type Row,
} from '@/modules/activity/lib/activity'

function GrowthCard({ repos }: ReposProps) {
  const { translate, short, full, date } = useWords()
  const text = useBucketText()
  const [metric, setMetric] = useState<Metric>('commits')
  const points = runningTotal(repos, metric).map(({ bucket, total, fresh }) => ({
    key: bucket.key,
    label: date(bucket.from, 'short'),
    value: total,
    card: { title: text(bucket), value: full(total), note: translate('act.growth.new', { count: full(fresh) }) },
    says: translate('act.growth.says', {
      when: text(bucket),
      total: translate(`act.${metric}.n`, { n: total, count: full(total) }),
      count: full(fresh),
    }),
  }))
  return (
    <Panel
      hint="sum"
      icon="trend"
      {...(metric === 'commits' && { counts: 'commit' })}
      title={translate('act.growth')}
      note={translate('act.growth.text')}
    >
      <Segments
        label={translate('act.show')}
        testid="activity-growth"
        value={metric}
        onPick={setMetric}
        options={METRICS.map(value => ({ value, label: translate(`act.metric.${value}`), icon: METRIC_ICON[value] }))}
      />
      <AreaChart points={points} label={translate('act.growth')} tick={short} />
    </Panel>
  )
}
export const Growth = guarded({ id: 'growth', icon: 'trend', title: 'act.growth' }, GrowthCard)

function DayKindsCard({ repos }: ReposProps) {
  const { translate, digits, date, list } = useWords()
  const text = useBucketText()
  const name = (kind: (typeof COMMIT_KINDS.values)[number]) => translate(`act.kind.${kind}`)
  const columns = bucketsOf(repos).map(bucket => {
    const parts = dayKindsIn(repos, bucket, name)
    const total = sumOf(parts, part => part.value)
    const named = parts.filter(part => part.value > 0).map(part => `${part.label} ${digits(part.value)}`)
    const rows = parts.filter(part => part.value > 0).map(part => ({ label: part.label, value: digits(part.value), hue: part.hue }))
    const card = { title: text(bucket), value: digits(total), rows }
    const says = [`${text(bucket)}: ${translate('act.commits.n', { n: total })}`, ...(named.length ? [list(named)] : [])].join('. ')
    return { key: bucket.key, label: date(bucket.from, 'short'), total: digits(total), parts, says, card }
  })
  const used = COMMIT_KINDS.values.filter(kind => repos.some(repo => repo.kinds[kind]))
  return (
    <Panel hint="daykinds" icon="layers" title={translate('act.daykinds')} note={translate('act.daykinds.text')}>
      <StackColumns columns={columns} label={translate('act.daykinds')} counts="commit" />
      <Legend parts={used.map(kind => ({ key: kind, label: name(kind), hue: COMMIT_HUE[kind] }))} />
    </Panel>
  )
}
export const DayKinds = guarded({ id: 'day-kinds', icon: 'layers', title: 'act.daykinds' }, DayKindsCard)

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
function ClockCard({ repos }: ReposProps) {
  const { translate, digits } = useWords()
  const week = hoursOf(repos)
  const day = HOURS.map(hour => sumOf([0, 1, 2, 3, 4, 5, 6], weekday => week[weekday * 24 + hour] ?? 0))
  const peak = day.indexOf(Math.max(...day))
  const name = (hour: number) => digits(`${String(hour).padStart(2, '0')}:00`)
  const commits = (hour: number) => translate('act.commits.n', { n: day[hour] ?? 0 })
  return (
    <Panel hint="clock" icon="clock" title={translate('act.clock')} note={translate('act.clock.text')}>
      <p className="chart-says">{translate('act.clock.peak', { hour: name(peak), commits: commits(peak) })}</p>
      <div>
        <Ticks
          counts="commit"
          label={translate('act.clock')}
          ticks={HOURS.map(hour => ({
            key: hour,
            label: hour % 3 ? '' : digits(hour),
            value: day[hour] ?? 0,
            text: digits(day[hour] ?? 0),
            says: `${name(hour)}: ${commits(hour)}`,
            card: { title: name(hour), note: commits(hour), hue: 'hue-chart-1' },
          }))}
        />
        <p className="axis-name">{translate('act.axis.hour')}</p>
      </div>
    </Panel>
  )
}
export const Clock = guarded({ id: 'clock', icon: 'clock', title: 'act.clock' }, ClockCard)

const MOST_CELLS = 600
function CombCard({ rows }: { rows: readonly Row[] }) {
  const { translate, full, date } = useWords()
  const latest = rows.flatMap(row => row.repo.latest.map(commit => ({ row, commit })))
  const shown = latest.toSorted((one, two) => Date.parse(two.commit[1]) - Date.parse(one.commit[1])).slice(0, MOST_CELLS)
  const all = sumOf(rows, row => row.repo.written)
  const cell = ({ row: { learner }, commit }: { row: Row; commit: LatestCommit }) => {
    const [sha, time, kind, size, added, removed] = commit
    const [who, day, name] = [nameParts(learner.name).name, date(time.slice(0, 10), 'short'), translate(`act.kind.${kind}`)]
    return {
      key: `${learner.id}/${sha}`,
      href: `/learner/${learner.id}?tab=commits&commit=${sha}`,
      hue: COMMIT_HUE[kind],
      depth: COMMIT_SIZES.values.indexOf(size) / (COMMIT_SIZES.values.length - 1),
      says: translate('act.comb.says', { who, day, kind: name, change: translate('act.updown', { up: full(added), down: full(removed) }) }),
      card: { title: name, note: `${who} · ${day}`, value: `+${full(added)} −${full(removed)}` },
    }
  }
  const used = COMMIT_KINDS.values.filter(kind => shown.some(({ commit }) => commit[2] === kind))
  return (
    <Panel id="work" wide icon="all" title={translate('act.comb')} note={translate('act.comb.text')}>
      <Honeycomb label={translate('act.comb')} cells={shown.map(cell)} />
      <Legend parts={used.map(kind => ({ key: kind, label: translate(`act.kind.${kind}`), hue: COMMIT_HUE[kind] }))} />
      {shown.length < all && <p className="note">{translate('act.comb.newest', { n: shown.length, all })}</p>}
    </Panel>
  )
}
export const Comb = guarded({ id: 'work', icon: 'all', title: 'act.comb', wide: true }, CombCard)

function MovesCard({ repos }: ReposProps) {
  const { translate, short, full } = useWords()
  const share = useShare()
  const moves = movesOf(repos)
  if (!moves.length) return null
  return (
    <Panel wide hint="moves" icon="route" title={translate('act.moves')} note={translate('act.moves.text')}>
      <Ribbons
        moves={moves}
        order={{ from: COMMIT_KINDS.values, to: FILE_KINDS.values }}
        from={kind => ({ label: translate(`act.kind.${kind}`), hue: COMMIT_HUE[kind] })}
        to={kind => ({ label: translate(`act.file.${kind}`), hue: FILE_HUE[kind] })}
        heads={[translate('act.moves.from'), translate('act.moves.to')]}
        amount={short}
        says={(from, to, value, part) =>
          translate('act.moves.says', { from, to, lines: translate('act.lines.n', { n: value, count: full(value) }), share: share(part) })
        }
      />
    </Panel>
  )
}
export const Moves = guarded({ id: 'moves', icon: 'route', title: 'act.moves', wide: true }, MovesCard)

function SizesCard({ repos, sizes }: ReposProps & { sizes: Activity['sizes'] }) {
  const { translate, full } = useWords()
  const note = (index: number) => {
    const most = sizes[index]?.[1]
    return typeof most === 'number'
      ? translate('act.size.upto', { n: full(most) })
      : translate('act.size.above', { n: full(sizes[index - 1]?.[1] ?? 0) })
  }
  return (
    <Panel hint="sizes" icon="rows" counts="commit" title={translate('act.sizes')} note={translate('act.sizes.text')}>
      <Pills
        hue="hue-chart-2"
        share={useShare()}
        pills={sizes.map(([size], index) => {
          const value = sumOf(repos, repo => repo.sizes[size] ?? 0)
          return { key: size, label: translate(`act.size.${size}`), note: note(index), value, text: full(value) }
        })}
      />
    </Panel>
  )
}
export const Sizes = guarded({ id: 'sizes', icon: 'rows', title: 'act.sizes' }, SizesCard)

function HabitsCard({ repos }: ReposProps) {
  const { translate } = useWords()
  const all = sumOf(repos, repo => repo.written)
  return (
    <Panel hint="habits" icon="medal" title={translate('act.habits')} note={translate('act.habits.text')}>
      <Rings
        label={translate('act.habits')}
        share={useShare()}
        rings={HABITS.values.map(habit => {
          const count = sumOf(repos, repo => repo.habits[habit])
          return {
            key: habit,
            label: translate(`act.habit.${habit}`),
            text: translate('act.habit.n', { n: count, all }),
            value: all ? count / all : 0,
            hue: HABIT_HUE[habit],
          }
        })}
      />
    </Panel>
  )
}
export const Habits = guarded({ id: 'habits', icon: 'medal', title: 'act.habits' }, HabitsCard)
