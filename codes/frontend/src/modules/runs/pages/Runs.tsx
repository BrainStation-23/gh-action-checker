// Every workflow run this site knows of, the ones going on first in mind: a list to narrow, and one run opened up.
import '@/styles/calendar.css'
import '@/styles/runs.css'
import '@/styles/graphs.css'
import { use, useMemo, useState } from 'react'
import { Fact } from '@/components/charts/Fact'
import { LineChart } from '@/components/charts/LineChart'
import { Panel } from '@/components/charts/panel'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { guarded, Safe, With } from '@/components/ui/safe'
import { Avatar } from '@/components/ui/avatar'
import { FilterBar } from '@/components/ui/filter-bar'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { ProjectTag } from '@/components/ui/work-tags'
import { ask, useMaybe } from '@/lib/api'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
import { useTitle } from '@/lib/dom'
import type { Learner, News } from '@/lib/dto'
import { RUN_HUE, RUN_ICON, RUN_RESULTS } from '@/lib/enums'
import { useLength } from '@/lib/length'
import { moduleKeyOf, nameParts } from '@/lib/results'
import { go, Link, queryNow, useRoute, withQuery } from '@/lib/router'
import { CHECKER, useNewestRuns } from '@/lib/runs'
import { withBuilt } from '@/lib/tech'
import { projectKey } from '@/lib/uses'
import { useWords } from '@/lib/words'
import { LiveMark } from '@/modules/runs/components/LiveMark'
import { Results } from '@/modules/runs/components/Results'
import { runChange, RunDays, useRunFields } from '@/modules/runs/components/RunFilters'
import { RunRows } from '@/modules/runs/components/RunRows'
import { RunView } from '@/modules/runs/components/RunView'
import {
  ANY_RUN,
  countBy,
  daysOf,
  FILTERS,
  isOf,
  isWanted,
  itemsOf,
  middleOf,
  olderIn,
  wantedOf,
  type RunItem,
} from '@/modules/runs/lib/list'
import { PageHead } from '@/components/ui/page-head'

const SHOWN = 60
const PARTS: readonly PagePart[] = [
  ['runs-facts', 'gauge'],
  ['runs-days', 'graph'],
  ['runs-list', 'list'],
]

function Facts({ items }: { items: readonly RunItem[] }) {
  const { translate, full, num } = useWords()
  const length = useLength()
  const [passed, failed, running] = [countBy(items, 'passed'), countBy(items, 'failed'), countBy(items, 'running')]
  const ended = passed + failed
  const share = ended ? passed / ended : 0
  return (
    <ul className="facts" id="runs-facts">
      <Fact
        icon="play"
        hue="hue-blue"
        label={translate('run.now')}
        value={full(running)}
        note={translate('run.now.note')}
        share={items.length ? running / items.length : 0}
      />
      <Fact
        icon="passed"
        hue="hue-green"
        label={translate('news.green')}
        value={ended ? `${num(share * 100)}%` : '–'}
        note={translate('news.green.note', { a: passed, b: ended })}
        share={share}
      />
      <Fact
        icon="s-fail"
        hue="hue-red"
        label={translate('gh.result.failed')}
        value={full(failed)}
        note={translate('run.of', { n: ended })}
        share={ended ? failed / ended : 0}
      />
      <Fact
        icon="timer"
        hue="hue-chart-3"
        label={translate('news.time')}
        value={length(middleOf(items))}
        note={translate('news.time.note')}
      />
    </ul>
  )
}

/** What the numbers above leave out, and why a run of the checker can be red. */
function Notes({ items, news }: { items: readonly RunItem[]; news: News | null }) {
  const { translate } = useWords()
  const older = olderIn(news, items)
  const isRed = items.some(({ id, run }) => id === CHECKER && run.result === 'failed')
  if (!older && !isRed) return null
  return (
    <p className="note">
      {[isRed ? translate('run.red') : '', older ? translate('run.older', { n: older }) : ''].filter(Boolean).join(' ')}
    </p>
  )
}

function DaysCard({ items }: { items: readonly RunItem[] }) {
  const { translate, num, date } = useWords()
  const days = daysOf(items)
  if (days.length < 2) return null
  return (
    <Panel icon="graph" title={translate('news.days')} note={translate('run.days.text')}>
      <LineChart
        testid="runs-days"
        label={translate('news.days')}
        format={num}
        moments={days.map(({ day }) => ({ key: day, label: date(day, 'short'), says: date(day, 'full') }))}
        series={RUN_RESULTS.values
          .filter(result => days.some(({ counts }) => counts[result]))
          .map(result => ({
            key: result,
            label: translate(`gh.result.${result}`),
            hue: RUN_HUE[result],
            icon: RUN_ICON[result],
            values: days.map(({ counts }) => counts[result]),
          }))}
      />
    </Panel>
  )
}
const Days = guarded({ id: 'runs-days', icon: 'graph', title: 'news.days' }, DaysCard)

function Everything() {
  const words = useWords()
  const { translate, digits, lang, site } = words
  const [shown, setShown] = useState(SHOWN)
  const { query } = useRoute()
  const [results, news, tech] = [use(ask('results', lang)), useMaybe('host', lang), useMaybe('tech', lang)]
  const live = useNewestRuns(CHECKER)
  const modules = useMemo(() => withBuilt(results, tech), [results, tech])
  const learners = useMemo(() => modules.flatMap(module => module.learners), [modules])
  const items = useMemo(() => itemsOf(news, learners, site.repo, live.data?.runs), [news, learners, site.repo, live.data])
  const wanted = wantedOf(name => query.get(name) ?? '')
  const list = items.filter(item => isWanted(item, wanted))
  const rows = list.filter(item => isOf(item, wanted.result))
  const set = (changes: Record<string, string | null>) => {
    go(withQuery('/runs', queryNow(), changes), { replace: true, keepScroll: true, glide: true })
  }
  const fields = useRunFields({ items, modules, tools: tech?.tools ?? [], models: tech?.models ?? {}, wanted, filters: FILTERS })
  usePageParts('runs', list.length ? PARTS : NO_PARTS)
  return (
    <main className="wrap runs" id="page">
      <PageHead icon="play" title={translate('run.title')} lede={translate('run.lead')}>
        <LiveMark moving={live.moving} seconds={live.data?.again ?? 0} onAgain={live.again} />
      </PageHead>
      {!news && (
        <Safe id="runs-saved" icon="play" title={translate('run.title')} look="line">
          <With answer="host">{null}</With>
        </Safe>
      )}
      <FilterBar
        from="runs"
        fields={fields}
        narrowed={rows.length < items.length}
        count={translate('run.count', { a: list.length, b: items.length })}
        onSet={(filter, values) => {
          set(runChange(filter, values))
        }}
        onClear={() => {
          set(ANY_RUN)
        }}
      >
        <RunDays items={items} wanted={wanted} from="runs" onSet={set} />
      </FilterBar>
      <Safe id="runs-facts" icon="play" title={translate('run.title')} look="line">
        <Facts items={list} />
        <Notes items={list} news={news} />
      </Safe>
      <Days items={list} />
      <section className="panel" id="runs-list">
        <header className="run-list-head">
          <h2 className="titled">
            <span className="well">
              <Icon name="list" />
            </span>
            {translate('jump.runs-list')}
          </h2>
          <Results items={list} value={wanted.result} from="runs" onSet={set} />
        </header>
        {rows.length ? (
          <Safe id="runs-rows" icon="list" title={translate('run.title')} look="line">
            <RunRows items={rows.slice(0, shown)} hrefOf={item => `/runs/${item.id}/${item.run.id}`} />
            {rows.length > shown && (
              <Button
                icon="rows"
                data-testid="runs-more"
                onClick={() => {
                  setShown(shown + SHOWN)
                }}
              >
                {translate('more', { count: digits(Math.min(SHOWN, rows.length - shown)) })}
              </Button>
            )}
          </Safe>
        ) : (
          items.length > 0 && <Empty icon="play" title={translate('run.none.missing')} />
        )}
      </section>
    </main>
  )
}

/** Everyone with the same project. */
const toProject = (learner: Learner) =>
  withQuery('/results', new URLSearchParams(), { module: moduleKeyOf(learner.id), project: projectKey(learner) })

/** Whose run it is, before their project, their branch and the way to the repo. */
function About({ learner }: { learner: Learner }) {
  const { name, code } = nameParts(learner.name)
  return (
    <>
      <Link className="run-person" href={`/learner/${learner.id}`} data-testid="run-learner">
        <Avatar name={learner.name} repo={learner.repo} size="sm" />
        <b>{name}</b>
        {code && <small>{code}</small>}
      </Link>
      <ProjectTag learner={learner} href={toProject(learner)} testid="run-project" />
      <RepoLink learner={learner} from="run" bare />
    </>
  )
}

function Opened({ id, run }: { id: string; run: string }) {
  const { lang, site } = useWords()
  const { query } = useRoute()
  const { modules } = use(ask('results', lang))
  const learner = modules.flatMap(module => module.learners).find(one => one.id === id)
  const page = `/learner/${id}`
  const open = (values: Record<string, string>) => withQuery(page, new URLSearchParams(), values)
  return (
    <main className="wrap runs" id="page">
      <RunView
        id={id}
        repo={learner?.repo ?? site.repo}
        run={run}
        job={query.get('job') ?? ''}
        hrefOf={job => `/runs/${id}/${run}?job=${job}`}
        {...(learner && {
          about: <About learner={learner} />,
          branchHref: (name: string) => open({ tab: 'commits', ref: name }),
          commitHref: (sha: string) => open({ tab: 'commits', commit: sha }),
          fileHref: (path: string, line: number) => open({ tab: 'code', path, line: line ? String(line) : '' }),
        })}
      />
    </main>
  )
}

export default function Runs({ id }: { id: string }) {
  const { translate, site } = useWords()
  const [repo = '', run = ''] = id.split('/')
  useTitle(`${translate('nav.play')} · ${translate('app')}`)
  if (!site.news)
    return (
      <main className="wrap" id="page">
        <Empty icon="play" title={translate('run.off')} />
      </main>
    )
  return repo && run ? <Opened id={repo} run={run} /> : <Everything />
}
