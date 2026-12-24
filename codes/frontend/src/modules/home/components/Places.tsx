// Where everything is: a card for each part of the site, each with its own live figure.
import { sumOf } from '@/lib/numbers'
import { Suspense, use, type ReactNode } from 'react'
import { TileShape } from '@/components/shapes/home'
import { Icon } from '@/components/ui/icon'
import { Quiet, Safe } from '@/components/ui/safe'
import { ask } from '@/lib/api'
import type { Item, Learner, Module, Run } from '@/lib/dto'
import { RUN_HUE, RUN_ICON } from '@/lib/enums'
import { EXPORT_FORMAT, REPORT_NAME } from '@/lib/enums.generated'
import { useLength } from '@/lib/length'
import { itemIcon, meanOf } from '@/lib/results'
import { questionsOf } from '@/lib/questions'
import { Link } from '@/lib/router'
import { CHECKER } from '@/lib/runs'
import { useWords } from '@/lib/words'
import { Waiting } from '@/modules/activity/components/Waiting'
import { bucketsOf, amountIn, isRead, isUsed, isWaiting, toolsSeen } from '@/modules/activity/lib/activity'
import { FORMAT_ICON } from '@/lib/documents'
import { MiniBars, MiniLine, Tile } from '@/modules/home/components/Tile'
import { groupOf, LEAST_GROUP, runsOf, worthOf, type Share } from '@/modules/home/lib/tiles'

/** as many bars as the card has room for; its figure counts every run */
const BARS = 28

/** The group's average, never one person's mark: a group too small to hide anyone shows what is checked instead. */
function ResultsTile({ module }: { module: Module }) {
  const { translate, num, full, site } = useWords()
  const { items } = module.scoring
  const named = (shares: readonly Share[], textOf: (share: Share, item: Item) => readonly [short: string, long: string]) =>
    shares.flatMap(one => {
      const item = items.find(({ key }) => key === one.key)
      if (!item) return []
      const [icon, [text, value]] = [itemIcon(site, item.key), textOf(one, item)]
      return [{ ...one, icon, text, card: { title: item.title, value, icon } }]
    })
  const href = `/results?module=${module.key}`
  if (module.learners.length < LEAST_GROUP)
    return (
      <Tile href={href} icon="results" size="w5" figure={full(items.length)} unit={translate('home.checks', { n: items.length })}>
        <MiniBars bars={named(worthOf(module), (_, { marks }) => [num(marks), translate('marks.n', { n: marks })])} />
      </Tile>
    )
  return (
    <Tile href={href} icon="results" size="w5" figure={`${num(meanOf(module.learners))}%`} unit={translate('home.mean')}>
      <MiniBars bars={named(groupOf(module), ({ share }) => [`${full(Math.round(share * 100))}%`, `${num(share * 100)}%`])} />
    </Tile>
  )
}

function useRepos({ learners }: Module) {
  const { lang } = useWords()
  const activity = use(ask('activity', lang))
  const entries = learners.map(one => activity.learners[one.id])
  return { activity, repos: entries.filter(isRead), isWhole: !entries.some(isWaiting) }
}

function GitTile({ module }: { module: Module }) {
  const { translate, full, date } = useWords()
  const { repos, isWhole } = useRepos(module)
  const days = repos.flatMap(repo => repo.days)
  const buckets = bucketsOf(repos)
  const [first, last] = [buckets[0]?.from ?? '', buckets.at(-1)?.to ?? '']
  return (
    <Tile
      href={`/activity?module=${module.key}`}
      icon="pulse"
      size="w4"
      figure={full(sumOf(repos, repo => repo.commits))}
      unit={translate(isWhole ? 'home.commits' : 'home.commits.sofar')}
      counts="commit"
    >
      <MiniLine values={buckets.map(bucket => amountIn(days, bucket, 'commits'))} ends={[date(first, 'short'), date(last, 'short')]} />
    </Tile>
  )
}

function AiTile({ module }: { module: Module }) {
  const { translate, num } = useWords()
  const { activity, repos, isWhole } = useRepos(module)
  const [signed, commits] = [sumOf(repos, repo => repo.signed), sumOf(repos, repo => repo.commits)]
  const seen = toolsSeen(activity, repos).seen.filter(tool => isUsed(repos, tool.key))
  return (
    <Tile
      href={`/activity?module=${module.key}#ai`}
      icon="spark"
      size="w4"
      figure={`${num(commits ? (signed / commits) * 100 : 0)}%`}
      unit={translate(isWhole ? 'home.signed' : 'home.signed.sofar')}
    >
      <span className="icon-row small">
        {seen.map(tool => (
          <span key={tool.key}>
            <Icon name={tool.icon} className="tool" />
            {tool.name}
          </span>
        ))}
      </span>
    </Tile>
  )
}

function RunsTile({ module }: { module: Module }) {
  const { translate, lang, num, when, date } = useWords()
  const length = useLength()
  const every = runsOf(use(ask('host', lang)), module.learners)
  const runs = every.slice(-BARS)
  const ended = every.filter(run => run.result === 'passed' || run.result === 'failed')
  const passed = ended.filter(run => run.result === 'passed').length
  const most = Math.max(1, ...runs.map(run => run.seconds ?? 0))
  const dayOf = (run?: Run) => (run ? date(run.at.slice(0, 10), 'short') : '')
  return (
    <Tile
      href={`/runs?module=${module.key},${CHECKER}`}
      icon="play"
      size="w3"
      figure={ended.length ? `${num((passed / ended.length) * 100)}%` : '–'}
      unit={translate('home.runs')}
    >
      <MiniBars
        ends={[dayOf(runs[0]), dayOf(runs.at(-1))]}
        bars={runs.map((run, index) => ({
          key: index,
          share: Math.sqrt((run.seconds ?? 0) / most),
          hue: RUN_HUE[run.result],
          card: {
            title: run.name,
            value: length(run.seconds),
            note: `${translate(`gh.result.${run.result}`)}, ${when(run.at)}`,
            icon: RUN_ICON[run.result],
          },
        }))}
      />
    </Tile>
  )
}

/** The pages with no figure of their own fill their row, however many are on. */
const LOW_SIZE: Readonly<Record<number, string>> = { 2: 'w6', 4: 'w3' }

const STOPS = ['commit', 'play', 'passed', 'medal'] as const

function Reading({ learners }: { learners: readonly Learner[] }) {
  const { lang } = useWords()
  return <Waiting activity={use(ask('activity', lang))} learners={learners} />
}

/** A card that reads an answer of its own, and keeps to itself what goes wrong with it. */
function SafeTile({ id, icon, title, size, children }: { id: string; icon: string; title: string; size: string; children: ReactNode }) {
  return (
    <Safe look="tile" id={id} icon={icon} title={title} className={size} shape={<TileShape width={size} alone />}>
      {children}
    </Safe>
  )
}

export function Places({ module }: { module: Module }) {
  const { translate, site, full } = useWords()
  const lows = [
    ...(site.activity ? [{ icon: 'trend', href: `/growth?module=${module.key}` }] : []),
    { icon: 'sign', href: `/guide?module=${module.key}` },
    { icon: 'paper', href: `/paper?module=${module.key}` },
    ...(site.api ? [{ icon: 'api', href: '/endpoints' }] : []),
  ]
  return (
    <section className="places" aria-labelledby="places-title">
      <h2 id="places-title" className="titled">
        <span className="well">
          <Icon name="map" />
        </span>
        {translate('home.where')}
      </h2>
      <nav className="questions" aria-labelledby="places-title">
        {questionsOf(site, module.key).map(({ key, icon, href }) => (
          <Link key={key} href={href} data-testid={`home-question-${key}`}>
            <Icon name={icon} />
            <span>{translate(`question.${key}`)}</span>
            <Icon name="next" className="goes-to" />
          </Link>
        ))}
      </nav>
      {site.activity && (
        <Suspense fallback={null}>
          <Quiet id="reading">
            <Reading learners={module.learners} />
          </Quiet>
        </Suspense>
      )}
      <ul>
        <SafeTile id="tile-results" icon="results" title={translate('nav.results')} size="w5">
          <ResultsTile module={module} />
        </SafeTile>
        {site.activity && (
          <SafeTile id="tile-git" icon="pulse" title={translate('nav.pulse')} size="w4">
            <GitTile module={module} />
          </SafeTile>
        )}
        {site.news && (
          <SafeTile id="tile-runs" icon="play" title={translate('nav.play')} size="w3">
            <RunsTile module={module} />
          </SafeTile>
        )}
        {site.activity && (
          <SafeTile id="tile-ai" icon="spark" title={translate('nav.spark')} size="w4">
            <AiTile module={module} />
          </SafeTile>
        )}
        <Tile href="/reports" icon="report" size="w4" figure={full(REPORT_NAME.length)} unit={translate('home.tables')}>
          <span className="icon-row small">
            {EXPORT_FORMAT.map(form => (
              <span key={form}>
                <Icon name={FORMAT_ICON[form]} />
                {form}
              </span>
            ))}
          </span>
        </Tile>
        <Tile href="/how" icon="route" size="w4">
          <span className="stops">
            {STOPS.map(icon => (
              <span key={icon}>
                <i>
                  <Icon name={icon} />
                </i>
                {translate(`home.stop.${icon}`)}
              </span>
            ))}
          </span>
        </Tile>
        {lows.map(({ icon, href }) => (
          <Tile key={icon} href={href} icon={icon} size={`${LOW_SIZE[lows.length] ?? 'w4'} low`} />
        ))}
      </ul>
    </section>
  )
}
