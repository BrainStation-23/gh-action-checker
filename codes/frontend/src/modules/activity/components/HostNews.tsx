// What the code host itself knows: the runs of this checker, and what the learners' repos have there.
import { use } from 'react'
import { Donut } from '@/components/charts/Donut'
import { DotMeter } from '@/components/charts/DotMeter'
import { Fact } from '@/components/charts/Fact'
import { Panel } from '@/components/charts/panel'
import { RunBars } from '@/components/charts/RunBars'
import { SegmentRings } from '@/components/charts/SegmentRings'
import { Legend } from '@/components/charts/StackBar'
import { StackColumns } from '@/components/charts/StackColumns'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { guarded, Safe } from '@/components/ui/safe'
import { ask } from '@/lib/api'
import { callout } from '@/lib/callout'
import type { Learner, RepoNews } from '@/lib/dto'
import { RUN_HUE, RUN_ICON, RUN_RESULTS } from '@/lib/enums'
import { useLength } from '@/lib/length'
import { nameParts } from '@/lib/results'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import { sumOf } from '@/modules/activity/lib/activity'
import { BASICS, countOf, isTold, toldOf, type Told } from '@/modules/activity/lib/news'

type Runs = RepoNews['runs']
const HUES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']
const hueAt = (at: number) => HUES[at] ?? 'var(--chart-rest)'

function RunFacts({ runs }: { runs: Runs }) {
  const { t, full, site } = useWords()
  const [share, length] = [useShare(), useLength()]
  const [passed, failed] = [countOf(runs, 'passed'), countOf(runs, 'failed')]
  const ended = passed + failed
  return (
    <ul className="facts">
      <Fact
        icon={site.host.runsIcon}
        hue="var(--chart-4)"
        label={t('news.runs')}
        value={full(runs.read)}
        note={t('news.runs.note', { n: runs.total })}
      />
      <Fact
        icon="passed"
        hue="var(--green)"
        label={t('news.green')}
        value={ended ? share(passed / ended) : '–'}
        note={t('news.green.note', { a: passed, b: ended })}
        share={ended ? passed / ended : 0}
      />
      <Fact icon="timer" hue="var(--chart-3)" label={t('news.time')} value={length(runs.seconds)} note={t('news.time.note')} />
    </ul>
  )
}

function LastRuns({ runs }: { runs: Runs }) {
  const { t, when, date, site } = useWords()
  const length = useLength()
  const bars = runs.last.toReversed().map(run => {
    const [result, time] = [t(`gh.result.${run.result}`), length(run.seconds)]
    return {
      key: run.id,
      href: `/runs/checker/${run.id}`,
      hue: RUN_HUE[run.result],
      icon: RUN_ICON[run.result],
      value: run.seconds ?? 0,
      day: date(run.at.slice(0, 10), 'short'),
      says: t('news.run.says', { name: run.name, result, time, when: when(run.at) }),
      card: { title: run.name, value: time, note: `${result}, ${when(run.at)}`, hue: RUN_HUE[run.result] },
    }
  })
  return (
    <Panel id="host" wide icon={site.host.runsIcon} title={t('news.checker')} note={`${t('news.checker.text')} ${t('news.last.text')}`}>
      <RunFacts runs={runs} />
      <RunBars runs={bars} label={t('news.last')} length={length} />
      <Legend
        parts={RUN_RESULTS.values
          .filter(result => countOf(runs, result))
          .map(result => ({ key: result, label: t(`gh.result.${result}`), hue: RUN_HUE[result] }))}
      />
    </Panel>
  )
}

function RunDaysCard({ runs }: { runs: Runs }) {
  const { t, digits, date } = useWords()
  const columns = runs.days.map(([day, ...counts]) => {
    const parts = RUN_RESULTS.values.map((result, at) => ({
      key: result,
      label: t(`gh.result.${result}`),
      value: counts[at] ?? 0,
      hue: RUN_HUE[result],
    }))
    const rows = parts.filter(part => part.value).map(part => ({ label: part.label, value: digits(part.value), hue: part.hue }))
    const total = digits(sumOf(parts, part => part.value))
    const says = `${date(day, 'full')}: ${rows.map(row => `${row.label} ${row.value}`).join(', ')}`
    return { key: day, label: date(day, 'short'), total, parts, says, card: { title: date(day, 'full'), value: total, rows } }
  })
  return (
    <Panel hint="run-days" icon="calendar" title={t('news.days')} note={t('news.days.text')}>
      <StackColumns columns={columns} label={t('news.days')} />
      <Legend
        parts={RUN_RESULTS.values
          .filter((_, at) => runs.days.some(([, ...counts]) => counts[at]))
          .map(result => ({ key: result, label: t(`gh.result.${result}`), hue: RUN_HUE[result] }))}
      />
    </Panel>
  )
}

const RunDays = guarded({ id: 'run-days', icon: 'calendar', title: 'news.days' }, RunDaysCard)

function EventsCard({ runs }: { runs: Runs }) {
  const { t, has, full } = useWords()
  const share = useShare()
  const name = (event: string) => (has(`news.event.${event}`) ? t(`news.event.${event}`) : event)
  return (
    <Panel hint="events" icon="play" title={t('news.events')} note={t('news.events.text')}>
      <Donut
        parts={runs.events.map(([event, value], at) => ({ key: event, label: name(event), value, hue: hueAt(at) }))}
        center={full(runs.read)}
        unit={t('news.runs').toLowerCase()}
        amount={full}
        share={share}
      />
    </Panel>
  )
}

const Events = guarded({ id: 'events', icon: 'play', title: 'news.events' }, EventsCard)

function WorkflowsCard({ runs }: { runs: Runs }) {
  const { t } = useWords()
  const [share, length] = [useShare(), useLength()]
  const box = useShuffle<HTMLUListElement>(runs.workflows.map(flow => flow.name).join())
  return (
    <Panel wide hint="workflows" icon="diagram" title={t('news.workflows')} note={t('news.workflows.text')}>
      <ul className="meters flows" ref={box}>
        {runs.workflows.map(flow => {
          const ended = flow.passed + flow.failed
          const part = ended ? flow.passed / ended : 0
          const about = t('news.workflows.n', { runs: flow.runs, time: length(flow.seconds) })
          return (
            <li
              key={flow.name}
              data-row={flow.name}
              {...callout({ title: flow.name, value: ended ? share(part) : '–', note: about, share: part, hue: RUN_HUE.passed })}
            >
              <Icon name="diagram" />
              <span>
                {flow.name}
                <small>
                  <Rolling text={about} />
                </small>
              </span>
              <DotMeter share={part} hue={RUN_HUE.passed} />
              <b>
                <Rolling text={ended ? share(part) : '–'} />
              </b>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

const Workflows = guarded({ id: 'workflows', icon: 'diagram', title: 'news.workflows', wide: true }, WorkflowsCard)

function Basics({ told, every }: { told: readonly Told[]; every: string }) {
  const { t, list, site } = useWords()
  const rings = BASICS.map(([key, icon, has], at) => {
    const parts = told
      .map(({ learner, news }) => [nameParts(learner.name).name, has(news)] as const)
      .toSorted((one, two) => Number(two[1]) - Number(one[1]))
    const text = t('news.basics.n', { a: parts.filter(([, yes]) => yes).length, b: parts.length })
    return { key, icon, label: t(`news.basic.${key}`), hue: hueAt(at), text, parts }
  })
  return (
    <Panel wide hint="basics" icon={site.host.icon} title={t('news.basics')} note={t('news.basics.text')}>
      <SegmentRings rings={rings} label={t('news.basics')} names={list} />
      <p className="note">{t(every ? 'news.source' : 'news.source.asked', { n: every })}</p>
    </Panel>
  )
}

function News({ learners }: { learners: readonly Learner[] }) {
  const { t, lang, site } = useWords()
  const news = use(ask('host', lang))
  const length = useLength()
  const told = toldOf(news, learners)
  const runs = isTold(news.checker) && news.checker.runs.read ? news.checker.runs : null
  return (
    <>
      {runs && (
        <>
          <Safe id="host" icon={site.host.runsIcon} title={t('news.checker')} wide>
            <LastRuns runs={runs} />
          </Safe>
          <RunDays runs={runs} />
          <Events runs={runs} />
          <Workflows runs={runs} />
        </>
      )}
      {told.length > 0 && (
        <Safe id="basics" icon={site.host.icon} title={t('news.basics')} wide>
          <Basics told={told} every={news.minutes ? length(news.minutes * 60) : ''} />
        </Safe>
      )}
    </>
  )
}

/** Its panels, for the grid of the Git and AI page. */
export function HostNews(props: { learners: readonly Learner[] }) {
  const { t, site } = useWords()
  return (
    <Safe id="host" icon={site.host.runsIcon} title={t('news.checker')} wide>
      <News {...props} />
    </Safe>
  )
}
