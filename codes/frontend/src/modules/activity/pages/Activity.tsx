// The whole module's git history: when it was made, what it is made of, and which AI tools it shows.
import { sumOf } from '@/lib/numbers'
import '@/styles/activity.css'
import '@/styles/graphs.css'
import '@/styles/ai.css'
import { use, useMemo } from 'react'
import { DayWave } from '@/components/charts/DayWave'
import { Fact } from '@/components/charts/Fact'
import { ActivityCards } from '@/components/shapes/work'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
import { Joined } from '@/components/ui/joined'
import { Empty } from '@/components/ui/feedback'
import { LockChip } from '@/components/ui/lock'
import { guarded, Quiet, Safe, With } from '@/components/ui/safe'
import { ModulePick } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { Settle } from '@/components/ui/settle'
import { FilterBar } from '@/components/ui/filter-bar'
import { WorkFilters } from '@/components/ui/work-filters'
import { ask, useMaybe } from '@/lib/api'
import type { Module } from '@/lib/dto'
import { useTitle } from '@/lib/dom'
import { useModule } from '@/lib/module'
import { go, queryNow, useRoute, withQuery } from '@/lib/router'
import { withBuilt } from '@/lib/tech'
import { ANY_WORK, askedOf, isAsked, KINDS } from '@/lib/uses'
import { useWords } from '@/lib/words'
import { Papers, Talk } from '@/modules/activity/components/AiLog'
import { AiDials } from '@/modules/activity/components/AiDials'
import { AiMatrix } from '@/modules/activity/components/AiMatrix'
import { AiTable } from '@/modules/activity/components/AiTable'
import { Teams } from '@/modules/activity/components/Contributors'
import { HostNews } from '@/modules/activity/components/HostNews'
import { Clock, Comb, DayKinds, Growth, Habits, Moves, Sizes } from '@/modules/activity/components/Graphs'
import { CommitKinds, Hours, Languages, Lines, useBucketText } from '@/modules/activity/components/Panels'
import { Repos } from '@/modules/activity/components/Repos'
import { Roads } from '@/modules/activity/components/Roads'
import { Timeline } from '@/modules/activity/components/Timeline'
import { Waiting } from '@/modules/activity/components/Waiting'
import { AiWays } from '@/modules/activity/components/Ways'
import { activeDays, amountIn, bucketsOf, isWaiting, languagesOf, rowsOf, type Row } from '@/modules/activity/lib/activity'
import { PageHead, PageSign } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'

function FactsCard({ rows }: { rows: readonly Row[] }) {
  const { translate, full, short, site } = useWords()
  const repos = rows.map(row => row.repo)
  const total = (pick: (repo: Row['repo']) => number) => sumOf(repos, pick)
  const [commits, signed] = [total(repo => repo.commits), total(repo => repo.signed)]
  const people = total(repo => repo.peopleCount)
  const languages = languagesOf(site, repos)
  return (
    <ul className="facts">
      <Fact
        icon="commit"
        hue="hue-tile-sky"
        label={translate('act.commits')}
        value={full(commits)}
        note={translate('act.people.n', { n: people })}
      />
      <Fact
        icon="calendar"
        hue="hue-tile-violet"
        label={translate('act.active')}
        value={full(activeDays(repos))}
        note={translate('act.active.text')}
      />
      <Fact
        icon="plusminus"
        hue="hue-green"
        label={translate('act.added')}
        value={short(total(repo => repo.added))}
        note={translate('act.removed.n', { count: short(total(repo => repo.removed)) })}
      />
      <Fact
        icon="file"
        hue="hue-tile-peach"
        label={translate('act.filecount')}
        value={full(total(repo => repo.files))}
        note={translate('act.languages.n', { n: languages.length })}
      />
      <Fact
        icon="branch"
        hue="hue-tile-pink"
        label={translate('act.branches')}
        value={full(total(repo => repo.branches))}
        note={translate('act.merges.n', { n: total(repo => repo.merges) })}
      />
      <Fact
        icon="spark"
        hue="hue-chart-1"
        label={translate('act.signed')}
        value={full(signed)}
        note={translate('act.of.commits', { n: commits })}
        share={commits ? signed / commits : 0}
      />
    </ul>
  )
}

function WaveCard({ rows }: { rows: readonly Row[] }) {
  const { translate, digits, date } = useWords()
  const text = useBucketText()
  const repos = rows.map(row => row.repo)
  const all = repos.flatMap(repo => repo.days)
  const days = bucketsOf(repos).map(bucket => {
    const commits = amountIn(all, bucket, 'commits')
    const card = { title: text(bucket), value: digits(commits), note: translate('act.commits.n', { n: commits }) }
    return { key: bucket.key, label: date(bucket.from, 'short'), value: commits, text: digits(commits), card }
  })
  return days.length > 1 ? <DayWave days={days} label={translate('act.wave')} /> : null
}

const Wave = guarded({ id: 'wave', icon: 'pulse', title: 'act.wave', look: 'line' }, WaveCard)
const Facts = guarded({ id: 'facts', icon: 'pulse', title: 'tab.activity', look: 'line' }, FactsCard)

function Lead({ module, rows }: { module: Module; rows: readonly Row[] }) {
  const { translate, full } = useWords()
  const commits = sumOf(rows, row => row.repo.commits)
  const helped = rows.filter(row => row.repo.tools.length).length
  const later = sumOf(module.learners, learner => learner.lock?.later ?? 0)
  return (
    <section className="stage lead">
      <header data-lock={module.lock && ''}>
        <PageSign icon="pulse" />
        <h1>{translate('nav.pulse')}</h1>
        <p>{translate('act.lede')}</p>
        <p>
          <Rolling text={translate('act.lead', { commits: full(commits), n: rows.length })} />{' '}
          <Rolling text={translate('act.lead.ai', { n: helped, all: rows.length, module: module.title })} />
        </p>
        <LockChip lock={module.lock && { ...module.lock, later }} />
      </header>
      <Wave rows={rows} />
      <Facts rows={rows} />
    </section>
  )
}

/* the cards about AI, each with its own guard */
const SafeDials = guarded({ id: 'ai', icon: 'gauge', title: 'ai.dials', wide: true }, AiDials)
const SafeWays = guarded({ id: 'ai-ways', icon: 'search', title: 'ai.ways', wide: true }, AiWays)
const SafeMatrix = guarded({ id: 'ai-tools', icon: 'spark', title: 'act.ai', wide: true }, AiMatrix)
const SafeRoads = guarded({ id: 'ai-roads', icon: 'route', title: 'ai.road', wide: true }, Roads)
const SafeTalk = guarded({ id: 'ai-talk', icon: 'chat', title: 'ai.talk' }, Talk)
const SafePapers = guarded({ id: 'ai-papers', icon: 'papers', title: 'act.papers' }, Papers)
const SafeTable = guarded({ id: 'ai-table', icon: 'table', title: 'ai.table', wide: true }, AiTable)

const PARTS: readonly PagePart[] = [
  ['when', 'calendar'],
  ['work', 'commit'],
  ['repos', 'layers'],
  ['code', 'code'],
  ['ai', 'spark'],
  ['host', 'play'],
]
/* without the code host, and while no repo is on the page */
const QUIET = PARTS.slice(0, -1)

/** What the cards under it are about, in plain words. */
function PartName({ part }: { part: 'when' | 'work' | 'repos' | 'ai' | 'host' }) {
  const { translate } = useWords()
  return <h2 className="group-name">{translate(`act.part.${part}`)}</h2>
}

function Counted() {
  const { translate, lang, site } = useWords()
  const [results, tech] = [use(ask('results', lang)), useMaybe('tech', lang)]
  const modules = useMemo(() => withBuilt(results, tech), [results, tech])
  const activity = useMaybe('activity', lang)
  const { query } = useRoute()
  const [module, onModule] = useModule(modules, { without: ANY_WORK })
  const asked = askedOf(query)
  const all = module && activity ? rowsOf(activity, module.learners) : []
  const rows = all.filter(row => isAsked(row.learner, asked))
  const parts = site.news ? PARTS : QUIET
  usePageParts('activity', rows.length ? parts : NO_PARTS)
  if (!module)
    return (
      <main className="wrap" id="page">
        <NoLearners icon="pulse" />
      </main>
    )
  const set = (changes: Record<string, string | null>) => {
    go(withQuery('/activity', queryNow(), changes), { replace: true, keepScroll: true })
  }
  const repos = rows.map(row => row.repo)
  const isFirst = activity !== null && !all.length && module.learners.some(learner => isWaiting(activity.learners[learner.id]))
  return (
    <main className="wrap activity" id="page">
      <Joined>
        <ModulePick modules={modules} value={module.key} onPick={onModule} testid="activity-module" />
      </Joined>
      <FilterBar
        from="activity"
        narrowed={rows.length < all.length}
        count={translate('repos.of', { a: rows.length, b: all.length })}
        onClear={() => {
          set(ANY_WORK)
        }}
      >
        <WorkFilters
          modules={[module]}
          learners={all.map(row => row.learner)}
          tools={tech?.tools ?? []}
          asked={asked}
          kinds={KINDS}
          from="activity"
          onSet={set}
        />
      </FilterBar>
      {!activity && (
        <>
          <PageHead icon="pulse" title={translate('nav.pulse')} lede={translate('seek.page.pulse')} />
          <div className="act-grid">
            <Safe id="when" icon="commit" title={translate('tab.activity')} wide>
              <With answer="activity">{null}</With>
            </Safe>
            {site.news && <HostNews learners={module.learners} />}
          </div>
        </>
      )}
      <Quiet id="reading">{activity && <Waiting activity={activity} learners={module.learners} />}</Quiet>
      {activity && !module.learners.length && <NoLearners icon="pulse" />}
      {isFirst && <ActivityCards />}
      {all.length > 0 && !rows.length && <Empty icon="search" title={translate('empty.filter')} />}
      {activity && rows.length > 0 && (
        <>
          <Lead module={module} rows={rows} />
          <Settle className="act-grid">
            <PartName part="when" />
            <Timeline rows={rows} />
            <Growth repos={repos} />
            <Lines repos={repos} />
            <Hours repos={repos} />
            <Clock repos={repos} />
            <PartName part="work" />
            <Teams rows={rows} />
            <Comb rows={rows} />
            <DayKinds repos={repos} />
            <CommitKinds repos={repos} />
            <Moves repos={repos} />
            <Habits repos={repos} />
            <Sizes repos={repos} sizes={activity.sizes} />
            <PartName part="repos" />
            <Repos rows={rows} />
            <Languages repos={repos} />
            <PartName part="ai" />
            <SafeDials rows={rows} />
            <SafeWays activity={activity} rows={rows} />
            <SafeMatrix activity={activity} rows={rows} />
            <SafeRoads rows={rows} />
            <SafeTalk rows={rows} />
            <SafePapers rows={rows} />
            <SafeTable activity={activity} rows={rows} />
            {site.news && <PartName part="host" />}
            {site.news && <HostNews learners={module.learners} />}
          </Settle>
          <p className="note">{translate(activity.minutes ? 'act.source' : 'act.source.asked', { n: activity.minutes })}</p>
        </>
      )}
    </main>
  )
}

export default function Activity() {
  const { translate, site } = useWords()
  useTitle(`${translate('nav.pulse')} · ${translate('app')}`)
  if (site.activity) return <Counted />
  return (
    <main className="wrap" id="page">
      <Empty icon="pulse" title={translate('act.off')} />
    </main>
  )
}
