// The whole module's git history: when it was made, what it is made of, and which AI tools it shows.
import '@/styles/activity.css'
import '@/styles/graphs.css'
import '@/styles/ai.css'
import { use, useMemo } from 'react'
import { DayWave } from '@/components/charts/DayWave'
import { Fact } from '@/components/charts/Fact'
import { ActivityCards } from '@/components/shapes/work'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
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
import { go, useRoute, withQuery } from '@/lib/router'
import { withBuilt } from '@/lib/tech'
import { ANY_WORK, askedOf, isAsked, KINDS } from '@/lib/uses'
import { useWords } from '@/lib/words'
import { Papers, Talk } from '@/modules/activity/components/AiLog'
import { AiDials } from '@/modules/activity/components/AiDials'
import { AiMatrix } from '@/modules/activity/components/AiMatrix'
import { AiTable } from '@/modules/activity/components/AiTable'
import { HostNews } from '@/modules/activity/components/HostNews'
import { Clock, Comb, DayKinds, Growth, Habits, Moves, Sizes } from '@/modules/activity/components/Graphs'
import { CommitKinds, Hours, Languages, Lines, useBucketText } from '@/modules/activity/components/Panels'
import { Repos } from '@/modules/activity/components/Repos'
import { Roads } from '@/modules/activity/components/Roads'
import { Timeline } from '@/modules/activity/components/Timeline'
import { Waiting } from '@/modules/activity/components/Waiting'
import { AiWays } from '@/modules/activity/components/Ways'
import { activeDays, amountIn, bucketsOf, isWaiting, languagesOf, rowsOf, sumOf, type Row } from '@/modules/activity/lib/activity'
import { PageHead, PageSign } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'

function FactsCard({ rows }: { rows: readonly Row[] }) {
  const { t, full, short, site } = useWords()
  const repos = rows.map(row => row.repo)
  const total = (pick: (repo: Row['repo']) => number) => sumOf(repos, pick)
  const [commits, signed] = [total(repo => repo.commits), total(repo => repo.signed)]
  const people = total(repo => repo.peopleCount)
  const languages = languagesOf(site, repos)
  return (
    <ul className="facts">
      <Fact icon="commit" hue="var(--tile-sky)" label={t('act.commits')} value={full(commits)} note={t('act.people.n', { n: people })} />
      <Fact icon="calendar" hue="var(--tile-violet)" label={t('act.active')} value={full(activeDays(repos))} note={t('act.active.text')} />
      <Fact
        icon="plusminus"
        hue="var(--green)"
        label={t('act.added')}
        value={short(total(repo => repo.added))}
        note={t('act.removed.n', { count: short(total(repo => repo.removed)) })}
      />
      <Fact
        icon="file"
        hue="var(--tile-peach)"
        label={t('act.filecount')}
        value={full(total(repo => repo.files))}
        note={t('act.languages.n', { n: languages.length })}
      />
      <Fact
        icon="branch"
        hue="var(--tile-pink)"
        label={t('act.branches')}
        value={full(total(repo => repo.branches))}
        note={t('act.merges.n', { n: total(repo => repo.merges) })}
      />
      <Fact
        icon="spark"
        hue="var(--chart-1)"
        label={t('act.signed')}
        value={full(signed)}
        note={t('act.of.commits', { n: commits })}
        share={commits ? signed / commits : 0}
      />
    </ul>
  )
}

function WaveCard({ rows }: { rows: readonly Row[] }) {
  const { t, digits, date } = useWords()
  const text = useBucketText()
  const repos = rows.map(row => row.repo)
  const all = repos.flatMap(repo => repo.days)
  const days = bucketsOf(repos).map(bucket => {
    const commits = amountIn(all, bucket, 'commits')
    const card = { title: text(bucket), value: digits(commits), note: t('act.commits.n', { n: commits }) }
    return { key: bucket.key, label: date(bucket.from, 'short'), value: commits, text: digits(commits), card }
  })
  return days.length > 1 ? <DayWave days={days} label={t('act.wave')} /> : null
}

const Wave = guarded({ id: 'wave', icon: 'pulse', title: 'act.wave', look: 'line' }, WaveCard)
const Facts = guarded({ id: 'facts', icon: 'pulse', title: 'tab.activity', look: 'line' }, FactsCard)

function Lead({ module, rows }: { module: Module; rows: readonly Row[] }) {
  const { t, full } = useWords()
  const commits = sumOf(rows, row => row.repo.commits)
  const helped = rows.filter(row => row.repo.tools.length).length
  const later = sumOf(module.learners, learner => learner.lock?.later ?? 0)
  return (
    <section className="stage lead">
      <header data-lock={module.lock && ''}>
        <PageSign icon="pulse" />
        <h1>{t('nav.pulse')}</h1>
        <p>{t('act.lede')}</p>
        <p>
          <Rolling text={t('act.lead', { commits: full(commits), n: rows.length })} />{' '}
          <Rolling text={t('act.lead.ai', { n: helped, all: rows.length, module: module.title })} />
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
function PartName({ of }: { of: 'when' | 'work' | 'repos' | 'ai' | 'host' }) {
  const { t } = useWords()
  return <h2 className="group-name">{t(`act.part.${of}`)}</h2>
}

function Counted() {
  const { t, lang, site } = useWords()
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
    go(withQuery('/activity', query, changes), { replace: true, keepScroll: true })
  }
  const repos = rows.map(row => row.repo)
  const isFirst = activity !== null && !all.length && module.learners.some(learner => isWaiting(activity.learners[learner.id]))
  return (
    <main className="wrap activity" id="page">
      <FilterBar
        from="activity"
        narrowed={rows.length < all.length}
        count={t('repos.of', { a: rows.length, b: all.length })}
        onClear={() => {
          set(ANY_WORK)
        }}
      >
        <ModulePick modules={modules} value={module.key} onPick={onModule} testid="activity-module" />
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
          <PageHead icon="pulse" title={t('nav.pulse')} lede={t('seek.page.pulse')} />
          <div className="act-grid">
            <Safe id="when" icon="commit" title={t('tab.activity')} wide>
              <With answer="activity">{null}</With>
            </Safe>
            {site.news && <HostNews learners={module.learners} />}
          </div>
        </>
      )}
      <Quiet id="reading">{activity && <Waiting activity={activity} learners={module.learners} />}</Quiet>
      {activity && !module.learners.length && <NoLearners icon="pulse" />}
      {isFirst && <ActivityCards />}
      {all.length > 0 && !rows.length && <Empty icon="search" title={t('empty.filter')} />}
      {activity && rows.length > 0 && (
        <>
          <Lead module={module} rows={rows} />
          <Settle className="act-grid">
            <PartName of="when" />
            <Timeline rows={rows} />
            <Growth repos={repos} />
            <Lines repos={repos} />
            <Hours repos={repos} />
            <Clock repos={repos} />
            <PartName of="work" />
            <Comb rows={rows} />
            <DayKinds repos={repos} />
            <CommitKinds repos={repos} />
            <Moves repos={repos} />
            <Habits repos={repos} />
            <Sizes repos={repos} sizes={activity.sizes} />
            <PartName of="repos" />
            <Repos rows={rows} />
            <Languages repos={repos} />
            <PartName of="ai" />
            <SafeDials rows={rows} />
            <SafeWays activity={activity} rows={rows} />
            <SafeMatrix activity={activity} rows={rows} />
            <SafeRoads rows={rows} />
            <SafeTalk rows={rows} />
            <SafePapers rows={rows} />
            <SafeTable activity={activity} rows={rows} />
            {site.news && <PartName of="host" />}
            {site.news && <HostNews learners={module.learners} />}
          </Settle>
          <p className="note">{t(activity.minutes ? 'act.source' : 'act.source.asked', { n: activity.minutes })}</p>
        </>
      )}
    </main>
  )
}

export default function Activity() {
  const { t, site } = useWords()
  useTitle(`${t('nav.pulse')} · ${t('app')}`)
  if (site.activity) return <Counted />
  return (
    <main className="wrap" id="page">
      <Empty icon="pulse" title={t('act.off')} />
    </main>
  )
}
