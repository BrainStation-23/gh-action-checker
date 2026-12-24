// Where the page sits: a step for every level above it. The arrow before a step opens the places beside it, and pages
// that follow one another have the one before and the one after at the end of the row.
import { learnerChoices } from '@/lib/results'
import { Suspense, use } from 'react'
import { Hiding } from '@/app/hiding'
import { helpOf, isHere, tabsOf } from '@/app/routes'
import type { Place } from '@/lib/pages'
import { pageOf, StepsShape } from '@/components/shapes/bar'
import { JoinHere } from '@/components/ui/joined'
import type { Face } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Catch } from '@/components/ui/safe'
import type { Option } from '@/components/ui/option'
import { Select } from '@/components/ui/select'
import { Turn, turnTo } from '@/components/ui/turn'
import { ask, askDoc, useRound } from '@/lib/api'
import type { Doc, Growth, Module } from '@/lib/dto'
import { REPORT_ICON, RUN_ICON } from '@/lib/enums'
import { DIGEST_NAME } from '@/lib/enums.generated'
import { reportsOf } from '@/lib/reports'
import { moduleOf } from '@/lib/module'
import { nameParts } from '@/lib/results'
import { Link, useRoute, withQuery, type Route } from '@/lib/router'
import { useWayTo } from '@/lib/scope'
import { documentIcon, moduleIcon } from '@/lib/signs'
import { titleOf } from '@/lib/title'
import { CHECKER, newestRuns } from '@/lib/runs'
import { useWords, type Words } from '@/lib/words'
import { learnerOf } from '@/modules/growth/lib/place'
import { DIGEST_ICON, digestLink } from '@/modules/reports/lib/digest'
import { other } from '@/modules/reports/lib/query'
import { itemsOf, type RunItem } from '@/modules/runs/lib/list'

interface Step {
  key: string
  label: string
  icon: string
  /** none: a group with no page of its own */
  href?: string
  face?: Face
  /** the places beside it, itself among them */
  beside?: readonly Option[]
  /** its neighbours follow one another */
  turns?: boolean
}

/** So many runs a step names beside its own. */
const MOST_RUNS = 60

type WayTo = (href: string) => string
const placeOption =
  ({ translate }: Words, wayTo: WayTo) =>
  ({ href, icon }: Place): Option => ({ value: wayTo(href), label: translate(`nav.${icon}`), icon })

/** The step of a page that has a tab of its own, with the other tabs beside it. */
function tabStep(words: Words, path: string, wayTo: WayTo): Step[] {
  const places = tabsOf(words.site).filter(place => place.href !== '/')
  const beside = places.map(placeOption(words, wayTo))
  const index = places.findIndex(place => isHere(place.href, path))
  const [place, here] = [places[index], beside[index]]
  return place && here ? [{ key: place.href, label: here.label, icon: place.icon, href: here.value, beside }] : []
}

function learnerSteps({ path, query }: Route, modules: readonly Module[]): Step[] {
  const id = path.split('/')[2]
  const module = modules.find(one => one.learners.some(learner => learner.id === id))
  const learner = module?.learners.find(one => one.id === id)
  if (!module || !learner) return []
  const linkTo = (to: string) => withQuery(`/learner/${to}`, new URLSearchParams(), { tab: query.get('tab') })
  const moduleLink = (key: string) => `/results?module=${key}`
  const { name } = nameParts(learner.name)
  return [
    {
      key: module.key,
      label: module.title,
      icon: moduleIcon(module.key),
      href: moduleLink(module.key),
      beside: modules.map(one => ({
        value: moduleLink(one.key),
        label: one.title,
        icon: moduleIcon(one.key),
        count: one.learners.length,
      })),
    },
    {
      key: 'learner',
      label: name,
      icon: 'user',
      href: linkTo(learner.id),
      turns: true,
      beside: learnerChoices(module, linkTo),
    },
  ]
}

/** The module and the learner whose repo is on screen. */
function growthSteps({ query }: Route, modules: readonly Module[], growth: Growth): Step[] {
  const module = moduleOf(modules, query)
  const learner = module && learnerOf(module, query, growth)
  if (!learner) return []
  const linkTo = (changes: Record<string, string>) => withQuery('/growth', new URLSearchParams(), { ...changes, sort: query.get('sort') })
  const people = module.learners.map(one => ({
    value: linkTo({ module: module.key, learner: one.id }),
    label: one.name,
    face: { name: one.name, repo: one.repo },
  }))
  /* the module is the choice that stands beside the way */
  return [
    {
      key: 'learner',
      label: nameParts(learner.name).name,
      icon: 'user',
      href: linkTo({ module: module.key, learner: learner.id }),
      turns: true,
      beside: people,
    },
  ]
}

function reportSteps({ translate, site }: Words, { path, query }: Route): Step[] {
  const drawn = DIGEST_NAME.map(name => ({
    value: digestLink(name),
    label: translate(`dig.${name}`),
    icon: DIGEST_ICON[name],
    group: translate('dig.drawn'),
    name,
  }))
  const tables = reportsOf(site).map(name => ({
    value: other(name, query),
    label: translate(`rep.${name}`),
    icon: REPORT_ICON[name],
    group: translate('dig.tables'),
    name,
  }))
  const beside = [...drawn, ...tables]
  const wanted = path.split('/')[2]
  const here = beside.find(one => one.name === wanted) ?? tables[0]
  return here ? [{ key: 'report', label: here.label, icon: here.icon, href: here.value, beside, turns: true }] : []
}

/** One run, with the newest others beside it under their days. */
function runSteps({ translate, digits, day }: Words, { path }: Route, items: readonly RunItem[]): Step[] {
  const beside = items.slice(0, MOST_RUNS).map(({ id, run }) => ({
    value: `/runs/${id}/${run.id}`,
    label: `${run.name} #${digits(run.number)}`,
    icon: RUN_ICON[run.result],
    group: day(run.at, 'medium'),
  }))
  const here = beside.find(one => one.value === path)
  if (!here) return [{ key: 'run', label: translate('run.this'), icon: 'play' }]
  return [{ key: 'run', label: here.label, icon: here.icon, href: here.value, beside, turns: true }]
}

/** A document of the menu goes by its name there, any other one by its own title. */
function docSteps({ translate, has, site }: Words, { query }: Route, key: string, doc: Doc | null): Step[] {
  const linkTo = (to: string) => withQuery(`/docs/${to}`, new URLSearchParams(), { from: query.get('from') })
  if (!doc) return []
  const beside = site.footer.map(one => ({ value: linkTo(one), label: translate(`doc.${one}`), icon: documentIcon(one) }))
  const label = has(`doc.${key}`) ? translate(`doc.${key}`) : titleOf(doc.text, key)
  return [{ key: 'doc', label, icon: documentIcon(key), href: linkTo(key), beside, turns: true }]
}

function helpSteps(words: Words, { path }: Route, wayTo: WayTo): Step[] {
  const help = { key: 'help', label: words.translate('nav.help'), icon: 'help' }
  const places = helpOf(words.site)
  const beside = places.map(placeOption(words, wayTo))
  const index = places.findIndex(place => isHere(place.href, path))
  const [place, here] = [places[index], beside[index]]
  return place && here ? [help, { key: 'page', label: here.label, icon: place.icon, href: here.value, beside }] : [help]
}

/** The steps to the page; none on the first page, nor where the address leads nowhere. */
function useSteps(words: Words, route: Route): Step[] {
  const wayTo = useWayTo()
  const [, name = '', id = ''] = route.path.split('/')
  const isRun = name === 'runs' && Boolean(id)
  const isGrowth = name === 'growth' && words.site.activity
  const modules = name === 'learner' || isRun || isGrowth ? use(ask('results', words.lang)).modules : []
  const growth = isGrowth ? use(ask('growth', words.lang)) : null
  const news = isRun ? use(ask('host', words.lang)) : null
  const doc = name === 'docs' ? use(askDoc(id, words.lang)) : null
  const home = { key: '/', label: words.translate('nav.home'), icon: 'home', href: '/' }
  if (!name) return []
  if (name === 'docs') return [home, ...helpSteps(words, route, wayTo), ...docSteps(words, route, id, doc)]
  const tab = tabStep(words, route.path, wayTo)
  if (!tab.length) return isHelp(words, route.path) ? [home, ...helpSteps(words, route, wayTo)] : []
  if (name === 'learner') return [home, ...tab, ...learnerSteps(route, modules)]
  if (growth) return [home, ...tab, ...growthSteps(route, modules, growth)]
  if (news)
    return [
      home,
      ...tab,
      ...runSteps(
        words,
        route,
        itemsOf(
          news,
          modules.flatMap(module => module.learners),
          words.site.repo,
          newestRuns(CHECKER),
        ),
      ),
    ]
  return name === 'reports' ? [home, ...tab, ...reportSteps(words, route)] : [home, ...tab]
}
const isHelp = ({ site }: Words, path: string) => helpOf(site).some(place => isHere(place.href, path))

function Here({ step }: { step: Step }) {
  const { translate } = useWords()
  if (!step.beside || step.beside.length < 2 || !step.href)
    return (
      <span className="trail-here" aria-current="page">
        <Icon name={step.icon} />
        <span>{step.label}</span>
      </span>
    )
  const { beside: places, href: here } = step
  return (
    <Select
      look="here"
      label={translate('trail.change', { name: step.label })}
      text={step.label}
      icon={step.icon}
      options={[...places]}
      value={[here]}
      testid="trail-here"
      onPick={([next]) => {
        turnTo(next, { places, here })
      }}
    />
  )
}

/** The arrow before a step above the page: a button when there are other places to go to. */
function Arrow({ step, last }: { step: Step; last: boolean }) {
  const { translate } = useWords()
  if (last || !step.beside || step.beside.length < 2) return <Icon name="next" className="trail-gap" />
  return (
    <Select
      look="arrow"
      label={translate('trail.beside', { name: step.label })}
      icon="next"
      options={[...step.beside]}
      value={[step.href ?? '']}
      testid={`trail-beside-${step.key.replaceAll('/', '')}`}
      onPick={([next]) => {
        turnTo(next, { places: step.beside ?? [], here: step.href ?? '' })
      }}
    />
  )
}

function Row({ steps }: { steps: readonly Step[] }) {
  const words = useWords()
  const last = steps.at(-1)
  if (!last) return null
  return (
    <div className="trail-row wrap">
      <div className="trail-bar">
        <nav className="trail" data-own="" aria-label={words.translate('trail')}>
          <ol>
            {steps.map((step, index) => (
              <li key={step.key}>
                {index > 0 && <Arrow step={step} last={step === last} />}
                {step === last && <Here step={step} />}
                {step !== last && step.href && (
                  <Link href={step.href} data-testid={`trail-${step.icon}`}>
                    <Icon name={step.icon} />
                    <span>{step.label}</span>
                  </Link>
                )}
                {step !== last && !step.href && (
                  <span className="trail-group">
                    <Icon name={step.icon} />
                    <span>{step.label}</span>
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <JoinHere />
      </div>
      <div className="trail-end">
        <Hiding />
        {last.turns && last.beside && <Turn places={last.beside} here={last.href ?? ''} testid="trail-turn" />}
      </div>
    </div>
  )
}

function Steps() {
  return <Row steps={useSteps(useWords(), useRoute())} />
}
/** The way to the page without what its data would add. */
function PlainSteps() {
  const words = useWords()
  const route = useRoute()
  const wayTo = useWayTo()
  const tab = tabStep(words, route.path, wayTo)
  const home = { key: '/', label: words.translate('nav.home'), icon: 'home', href: '/' }
  return <Row steps={[home, ...(tab.length ? tab : helpSteps(words, route, wayTo))]} />
}

export function Trail() {
  const round = useRound()
  const { path } = useRoute()
  return (
    <Suspense fallback={<StepsShape page={pageOf(location.pathname)} />}>
      <Catch name="trail" on={`${path} ${round}`} show={() => <PlainSteps />}>
        <Steps />
      </Catch>
    </Suspense>
  )
}
