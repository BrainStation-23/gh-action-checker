// The pages by the first part of the address. A new page is one entry here and one in MAIN or HELP when the menu has it.
import { ViewTransition, type ComponentType } from 'react'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import type { Place } from '@/lib/pages'
import { ask, askApi, askDigest, askDoc, askGrown, askRows } from '@/lib/api'
import { uncover } from '@/lib/cover'
import type { Site } from '@/lib/dto'
import { closed } from '@/lib/enums'
import { REPORT_NAME, type Lang, type PageName } from '@/lib/enums.generated'
import { late } from '@/lib/late'
import { moduleOf } from '@/lib/module'
import { Link, useRoute } from '@/lib/router'
import { useWayTo } from '@/lib/scope'
import { useWords } from '@/lib/words'
import { isGrown, learnerOf } from '@/modules/growth/lib/place'
import { DIGESTS, digestOf } from '@/modules/reports/lib/digest'
import { hiddenKinds } from '@/lib/veil'
import { forServer } from '@/modules/reports/lib/query'

/** A page gets what follows its name in the address: a learner's id, a document's key. */
export interface PageProps {
  id: string
}
type Load = () => Promise<{ default: ComponentType<PageProps> }>
/** `css` names the files of src/styles that may style the page: build/page-css.ts keeps each to its own pages. */
function page(get: Load, css: string, ...reads: PageName[]) {
  const { Part, load } = late(get)
  return { Page: Part, load, css, reads }
}

const PAGES: Readonly<Record<string, ReturnType<typeof page>>> = {
  '': page(() => import('@/modules/home/pages/Home'), 'home solids', 'results', 'activity', 'host'),
  results: page(() => import('@/modules/results/pages/Results'), 'results range why', 'results', 'tech'),
  learner: page(() => import('@/modules/learner/pages/Learner'), 'learner desk read activity graphs ai runs calendar notes origins why', 'results', 'tech'),
  activity: page(() => import('@/modules/activity/pages/Activity'), 'activity graphs ai', 'results', 'activity', 'host', 'tech'),
  runs: page(() => import('@/modules/runs/pages/Runs'), 'runs graphs calendar', 'results', 'host', 'tech'),
  growth: page(() => import('@/modules/growth/pages/Growth'), 'growth', 'results', 'growth', 'tech'),
  reports: page(() => import('@/modules/reports/pages/Reports'), 'activity reports calendar graphs digests range', 'results'),
  how: page(() => import('@/modules/how/pages/How'), 'how how-rules rule-book solids graphs', 'how'),
  guide: page(() => import('@/modules/guide/pages/Guide'), 'guide', 'guide'),
  paper: page(() => import('@/modules/paper/pages/Paper'), 'paper calendar', 'guide'),
  endpoints: page(() => import('@/modules/api/pages/Api'), 'api'),
  docs: page(() => import('@/modules/docs/pages/Read'), 'read'),
  me: page(() => import('@/modules/me/pages/Me'), 'activity asks calendar graphs digests me why', 'results'),
  trainer: page(() => import('@/modules/trainer/pages/Trainer'), 'asks notes trainer', 'results'),
}

const pageOf = (path: string) => PAGES[path.split('/')[1] ?? '']
/** The files of src/styles that may style the page at an address. */
export const cssOf = (path: string): string | undefined => pageOf(path)?.css

/** The repo the page of growth opens with. */
async function warmGrowth(lang: Lang, query: URLSearchParams): Promise<unknown> {
  const [{ modules }, growth] = await Promise.all([ask('results', lang), ask('growth', lang)])
  const module = moduleOf(modules, query)
  const learner = module && learnerOf(module, query, growth)
  return learner && isGrown(growth.learners[learner.id]) ? askGrown(learner.id, query.get('branch') ?? '') : null
}

/** The drawn reports are a page each; every other name under /reports is a table. */
function askReport(name: string, lang: Lang, query: URLSearchParams): Promise<unknown> {
  if (DIGESTS.isValue(name)) return askDigest(name, digestOf(name, query), lang)
  return askRows(closed(REPORT_NAME).or(name, 'learners'), lang, forServer(query, hiddenKinds()))
}
/** What a page reads that hangs on its address, not only on its name. */
const OWN_READS: Readonly<Record<string, (rest: string, lang: Lang, search: string) => Promise<unknown>>> = {
  reports: (name, lang, search) => askReport(name, lang, new URLSearchParams(search)),
  docs: (key, lang) => askDoc(key, lang),
  endpoints: (_, lang) => askApi(lang),
  growth: (_, lang, search) => warmGrowth(lang, new URLSearchParams(search)),
}

export const codeOf = async (path: string): Promise<unknown> => pageOf(path)?.load()

type Address = Pick<Location, 'pathname' | 'search'>
/** Fetches a page's code and data before it is asked for. */
export function warm(address: Address, lang: Lang): void {
  void ready(address, lang)
}
/** Settles once a page can be shown in a language without a wait, or never will be. */
export async function ready(address: Address, lang: Lang): Promise<void> {
  const [pathname, search] = [uncover(address.pathname), uncover(address.search)]
  const [, name = '', rest = ''] = pathname.split('/')
  const found = pageOf(pathname)
  await Promise.allSettled([
    ask('site', lang),
    ask('lang', lang),
    found?.load(),
    ...(found?.reads ?? []).map(read => ask(read, lang)),
    OWN_READS[name]?.(rest, lang, search),
  ])
}

/** The pages with a tab of their own, then the ones that explain the site. */
const MAIN: readonly Place[] = [
  { href: '/', icon: 'home' },
  { href: '/results', icon: 'results' },
  { href: '/activity', icon: 'pulse' },
  { href: '/runs', icon: 'play' },
  { href: '/growth', icon: 'trend' },
  { href: '/reports', icon: 'report' },
]
const HELP: readonly Place[] = [
  { href: '/me', icon: 'user' },
  { href: '/how', icon: 'route' },
  { href: '/guide', icon: 'sign' },
  { href: '/paper', icon: 'paper' },
  { href: '/endpoints', icon: 'api' },
  { href: '/trainer', icon: 'key' },
]
/** The tabs a phone has room for beside its menu. */
export const PHONE_TABS = 4
const isOn = (site: Site, { href }: Place): boolean => {
  if (href === '/activity' || href === '/growth') return site.activity
  if (href === '/runs') return site.news
  if (href === '/trainer') return site.trainer !== 'off'
  return href !== '/endpoints' || site.api
}
export const tabsOf = (site: Site): Place[] => MAIN.filter(place => isOn(site, place))
export const helpOf = (site: Site): Place[] => HELP.filter(place => isOn(site, place))

const isUnder = (path: string, href: string) => path === href || path.startsWith(`${href}/`)
/** A learner's page belongs to the results. */
export const isHere = (href: string, path: string): boolean =>
  href === '/' ? path === '/' : isUnder(path, href) || (href === '/results' && isUnder(path, '/learner'))

export function Missing() {
  const { translate, site } = useWords()
  const wayTo = useWayTo()
  return (
    <main className="wrap" id="page">
      <Empty icon="map" title={translate('missing.title')}>
        <p>{translate('missing.text')}</p>
        <nav className="places" aria-label={translate('missing.text')}>
          {tabsOf(site).map(({ href, icon }) => (
            <Link key={href} className="btn plain" href={wayTo(href)} data-testid={`missing-${icon}`}>
              <Icon name={icon} />
              <span>{translate(`nav.${icon}`)}</span>
            </Link>
          ))}
        </nav>
      </Empty>
    </main>
  )
}

const TRAVEL = { page: 'page', default: 'none' }
export function Routed() {
  const { path } = useRoute()
  const [, name = '', ...rest] = path.split('/')
  const id = rest.join('/')
  const found = PAGES[name]
  const Page = found?.Page ?? Missing
  return (
    <div className="page-css" data-css={found?.css}>
      <ViewTransition key={name === 'reports' && !DIGESTS.isValue(id) ? name : `${name}/${id}`} enter={TRAVEL} exit={TRAVEL} default="none">
        <Page id={id} />
      </ViewTransition>
    </div>
  )
}
