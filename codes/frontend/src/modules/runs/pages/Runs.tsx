// Every workflow run this site knows of, the ones going on first in mind: a list to narrow, and one run opened up.
import '@/styles/runs.css'
import '@/styles/graphs.css'
import { use, useMemo, useState } from 'react'
import { Fact } from '@/components/charts/Fact'
import { LineChart } from '@/components/charts/LineChart'
import { Panel } from '@/components/charts/panel'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { guarded, Safe, With } from '@/components/ui/safe'
import { Segments } from '@/components/ui/segments'
import { Select, type Option } from '@/components/ui/select'
import { WorkFilters } from '@/components/ui/work-filters'
import { ask, useMaybe } from '@/lib/api'
import { useTitle } from '@/lib/dom'
import type { Module } from '@/lib/dto'
import { RUN_HUE, RUN_ICON, RUN_RESULTS } from '@/lib/enums'
import { useLength } from '@/lib/length'
import { nameParts } from '@/lib/results'
import { go, useRoute, withQuery } from '@/lib/router'
import { CHECKER, useNewestRuns } from '@/lib/runs'
import { withBuilt } from '@/lib/tech'
import { askedOf } from '@/lib/uses'
import { useWords, type Words } from '@/lib/words'
import { LiveMark } from '@/modules/runs/components/LiveMark'
import { RunRows, useEventName } from '@/modules/runs/components/RunRows'
import { RunView } from '@/modules/runs/components/RunView'
import {
  countBy,
  daysOf,
  FILTER_ICON,
  FILTERS,
  isInModules,
  isMadeWith,
  isWanted,
  itemsOf,
  OF_ONE_MODULE,
  middleOf,
  signOf,
  valueOf,
  wantedOf,
  type Filter,
  type RunItem,
} from '@/modules/runs/lib/list'
import { PageHead } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'

const SHOWN = 60

function Facts({ items }: { items: readonly RunItem[] }) {
  const { t, full, num } = useWords()
  const length = useLength()
  const [passed, failed, running] = [countBy(items, 'passed'), countBy(items, 'failed'), countBy(items, 'running')]
  const ended = passed + failed
  const share = ended ? passed / ended : 0
  return (
    <ul className="facts">
      <Fact
        icon="play"
        hue="var(--blue)"
        label={t('run.now')}
        value={full(running)}
        note={t('run.now.note')}
        share={items.length ? running / items.length : 0}
      />
      <Fact
        icon="passed"
        hue="var(--green)"
        label={t('news.green')}
        value={ended ? `${num(share * 100)}%` : '–'}
        note={t('news.green.note', { a: passed, b: ended })}
        share={share}
      />
      <Fact
        icon="s-fail"
        hue="var(--red)"
        label={t('gh.result.failed')}
        value={full(failed)}
        note={t('run.of', { n: items.length })}
        share={items.length ? failed / items.length : 0}
      />
      <Fact icon="timer" hue="var(--chart-3)" label={t('news.time')} value={length(middleOf(items))} note={t('news.time.note')} />
    </ul>
  )
}

function DaysCard({ items }: { items: readonly RunItem[] }) {
  const { t, num, date } = useWords()
  const days = daysOf(items)
  if (days.length < 2) return null
  return (
    <Panel icon="graph" title={t('news.days')} note={t('run.days.text')}>
      <LineChart
        testid="runs-days"
        label={t('news.days')}
        format={num}
        moments={days.map(({ day }) => ({ key: day, label: date(day, 'short'), says: date(day, 'full') }))}
        series={RUN_RESULTS.values
          .filter(result => days.some(({ counts }) => counts[result]))
          .map(result => ({
            key: result,
            label: t(`gh.result.${result}`),
            hue: RUN_HUE[result],
            icon: RUN_ICON[result],
            values: days.map(({ counts }) => counts[result]),
          }))}
      />
    </Panel>
  )
}
const Days = guarded({ id: 'runs-days', icon: 'graph', title: 'news.days' }, DaysCard)

function optionsOf(
  items: readonly RunItem[],
  filter: Filter,
  modules: readonly Module[],
  eventName: (event: string) => string,
  words: Words,
): Option[] {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(valueOf(item, filter), (counts.get(valueOf(item, filter)) ?? 0) + 1)
  const counted = <Row extends Omit<Option, 'count'>>(options: Row[]) =>
    options.map(option => ({ ...option, count: counts.get(option.value) ?? 0 })).filter(({ count }) => count)
  const own = { value: CHECKER, label: words.t('run.own'), icon: words.site.host.runsIcon }
  if (filter === 'module') {
    const found = counted(modules.map(({ key, title }) => ({ value: key, label: title, icon: signOf(key, filter) })))
    return found.length > 1 ? [...counted([own]), ...found] : []
  }
  if (filter === 'repo') {
    const people = modules.flatMap(({ title, learners }) =>
      learners.map(({ id, name, repo }) => ({
        value: id,
        label: nameParts(name).name,
        face: { name, repo },
        ...(modules.length > 1 && { group: title }),
      })),
    )
    return counted<Omit<Option, 'count'>>([own, ...people])
  }
  return [...counts].map(([value, count]) => ({ value, count, label: filter === 'event' ? eventName(value) : value, icon: signOf(value, filter) }))
}

function Everything() {
  const words = useWords()
  const { t, digits, lang, site } = words
  const [shown, setShown] = useState(SHOWN)
  const eventName = useEventName()
  const { query } = useRoute()
  const [results, news, tech] = [use(ask('results', lang)), useMaybe('host', lang), useMaybe('tech', lang)]
  const live = useNewestRuns(CHECKER)
  const modules = useMemo(() => withBuilt(results, tech), [results, tech])
  const learners = useMemo(() => modules.flatMap(module => module.learners), [modules])
  const items = useMemo(() => itemsOf(news, learners, site.repo, live.data?.runs), [news, learners, site.repo, live.data])
  const running = useMemo(() => {
    const ids = new Set(items.map(item => item.id))
    return learners.filter(learner => ids.has(learner.id))
  }, [learners, items])
  const wanted = wantedOf(query)
  const asked = askedOf(query)
  const inside = items.filter(item => isInModules(item, wanted.picked.module))
  const list = inside.filter(item => isWanted(item, wanted) && isMadeWith(item, asked))
  const set = (changes: Record<string, string | null>) => {
    go(withQuery('/runs', query, changes), { replace: true, keepScroll: true, glide: true })
  }
  const narrowed = list.length < items.length
  return (
    <main className="wrap runs" id="page">
      <PageHead icon="play" title={t('run.title')} lede={t('run.lead', { n: items.length })}>
        <LiveMark moving={live.moving} seconds={live.data?.again ?? 0} onAgain={live.again} />
      </PageHead>
      {!news && (
        <Safe id="runs-saved" icon="play" title={t('run.title')} look="line">
          <With answer="host">{null}</With>
        </Safe>
      )}
      <Safe id="runs-facts" icon="play" title={t('run.title')} look="line">
        <Facts items={list} />
      </Safe>
      <Days items={list} />
      <section className="panel" id="runs-list">
        <div className="filters">
          <Segments
            label={t('result')}
            testid="runs-result"
            value={wanted.result}
            onPick={result => {
              set({ result: result === 'all' ? null : result })
            }}
            options={[
              { value: 'all', label: t('show.all'), icon: 'all' },
              ...RUN_RESULTS.values
                .filter(result => countBy(items, result))
                .map(result => ({ value: result, label: t(`gh.result.${result}`), icon: RUN_ICON[result] })),
            ]}
          />
          {FILTERS.map(filter => {
            const options = optionsOf(filter in OF_ONE_MODULE ? inside : items, filter, modules, eventName, words)
            return (
              options.length > 1 && (
                <Select
                  key={filter}
                  multiple
                  label={t(`run.${filter}`)}
                  icon={FILTER_ICON[filter]}
                  options={options}
                  value={[...wanted.picked[filter]]}
                  testid={`runs-${filter}`}
                  onPick={value => {
                    set({ ...(filter === 'module' && OF_ONE_MODULE), [filter]: value.join(',') || null })
                  }}
                />
              )
            )
          })}
          <WorkFilters learners={running} tools={tech?.tools ?? []} asked={asked} from="runs" onSet={set} />
          {narrowed && (
            <Button
              look="quiet"
              icon="undo"
              data-testid="runs-clear"
              onClick={() => {
                set({ result: null, module: null, repo: null, workflow: null, event: null, branch: null, stack: null, uses: null })
              }}
            >
              {t('clear')}
            </Button>
          )}
          <span className="count" role="status">
            <Rolling text={t('run.count', { a: list.length, b: items.length })} />
          </span>
        </div>
        {list.length ? (
          <Safe id="runs-rows" icon="list" title={t('run.title')} look="line">
            <RunRows items={list.slice(0, shown)} hrefOf={item => `/runs/${item.id}/${item.run.id}`} />
            {list.length > shown && (
              <Button
                icon="rows"
                data-testid="runs-more"
                onClick={() => {
                  setShown(shown + SHOWN)
                }}
              >
                {t('more', { count: digits(Math.min(SHOWN, list.length - shown)) })}
              </Button>
            )}
          </Safe>
        ) : (
          items.length > 0 && <Empty icon="play" title={t('run.none.missing')} />
        )}
      </section>
    </main>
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
          commitHref: (sha: string) => open({ tab: 'commits', commit: sha }),
          fileHref: (path: string, line: number) => open({ tab: 'code', path, line: line ? String(line) : '' }),
        })}
      />
    </main>
  )
}

export default function Runs({ id }: { id: string }) {
  const { t, site } = useWords()
  const [repo = '', run = ''] = id.split('/')
  useTitle(`${t('nav.play')} · ${t('app')}`)
  if (!site.news)
    return (
      <main className="wrap" id="page">
        <Empty icon="play" title={t('run.off')} />
      </main>
    )
  return repo && run ? <Opened id={repo} run={run} /> : <Everything />
}
