// One learner: every mark part by part, and the repo itself read live from the code host. The address says what is open.
import { flipped } from '@/lib/numbers'
import '@/styles/learner.css'
import '@/styles/read.css'
import { use, useMemo, useState } from 'react'
import { TabShape } from '@/components/shapes/tabs'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Quiet, Safe } from '@/components/ui/safe'
import { ask, useMaybe } from '@/lib/api'
import { isCommit } from '@/lib/branch'
import { scrollTo, useTitle } from '@/lib/dom'
import type { Learner as One, Module } from '@/lib/dto'
import { hostOf, ownCopy } from '@/lib/host'
import { firstItem, nameParts, pathIn } from '@/lib/results'
import { go, Link, useRoute, withQuery } from '@/lib/router'
import { late } from '@/lib/late'
import { withBuilt } from '@/lib/tech'
import { useHidden } from '@/lib/veil'
import { useWords } from '@/lib/words'
import { Built } from '@/modules/learner/components/Built'
import { Head } from '@/modules/learner/components/Head'
import { Marks } from '@/modules/learner/components/Marks'
import { OtherBranch, Scope } from '@/modules/learner/components/Scope'
import { TabBar } from '@/modules/learner/components/TabBar'
import { useChoices, Wait, type TabProps } from '@/modules/learner/components/kit'
import { Code, History, iconOfTab, LearnerActivity, LearnerAi, LOADS, Runs, tabsOf, type Tab } from '@/modules/learner/lib/tabs'
import { PageHead } from '@/components/ui/page-head'

const Origins = late(() => import('@/modules/learner/components/Origins'))
const Shifts = late(() => import('@/modules/past/components/Shifts'))

function Nobody({ modules }: { modules: Module[] }) {
  const { translate } = useWords()
  return (
    <main className="wrap" id="page">
      <PageHead icon="user" title={translate('nobody')} lede={translate('nobody.text')} />
      <ul className="people">
        {modules.flatMap(module =>
          module.learners.map(one => (
            <li key={one.id}>
              <Link href={`/learner/${one.id}`}>
                <Avatar name={one.name} repo={one.repo} />
                <span>
                  {one.name}
                  {modules.length > 1 && <small>{module.title}</small>}
                </span>
              </Link>
            </li>
          )),
        )}
      </ul>
    </main>
  )
}

/** The items a visitor marks as fixed, to see what the total would be. */
function useTried() {
  const [fixed, setFixed] = useState<ReadonlySet<string>>(new Set())
  const flip = (id: string) => {
    setFixed(now => flipped(now, id))
  }
  const clear = () => {
    setFixed(new Set())
  }
  return { fixed, flip, clear }
}

/** The side a tab comes from: where it lies in the row, seen from the one that was open. */
function useSide(place: number): 'before' | 'after' {
  const [seen, setSeen] = useState<{ place: number; side: 'before' | 'after' }>({ place, side: 'after' })
  if (seen.place === place) return seen.side
  const side = place < seen.place ? 'before' : 'after'
  setSeen({ place, side })
  return side
}

function Page({ module, learner }: { module: Module; learner: One }) {
  const { translate, site } = useWords()
  const { query } = useRoute()
  const { all } = useChoices()
  const { fixed, flip, clear } = useTried()
  const hidden = useHidden()
  useTitle(`${hidden ? translate('learner') : nameParts(learner.name).name} · ${translate('app')}`)
  const host = useMemo(() => {
    const outer = hostOf(site.host, learner.repo, site.learner)
    return site.activity ? ownCopy(learner.id, outer, site.learner) : outer
  }, [site.host, site.activity, site.learner, learner.id, learner.repo])
  const param = (name: string) => query.get(name) ?? ''
  /* one version of the files is no branch, so only the code shows it */
  const branch = isCommit(param('ref')) ? '' : param('ref')
  const href = (changes: Record<string, string>) => withQuery(`/learner/${learner.id}`, new URLSearchParams(), { ref: branch, ...changes })
  const within = (changes: Record<string, string>) =>
    href(changes.path === undefined ? changes : { ...changes, path: pathIn(learner, changes.path) })
  const move = (changes: Record<string, string>, replace = false) => {
    go(href(changes), { replace })
  }
  const wanted = param('tab') || (param('item') ? 'marks' : all.tab)
  const tabs = tabsOf(site)
  const tab = tabs.find(([key]) => key === wanted)?.[0] ?? 'marks'
  const side = useSide(tabs.findIndex(([key]) => key === tab))
  const item = module.scoring.items.some(one => one.key === param('item')) ? param('item') : firstItem(module, learner)
  const tools: TabProps = { learner, host, param, href, go: move }
  const warm = (key: Tab) => {
    LOADS[key]()
    if (key === 'code') host.branches().catch(() => undefined)
  }
  return (
    <main
      className="wrap learner"
      id="page"
      data-own=""
      data-size={all.size}
      data-wrap={all.wrap}
      data-numbers={all.numbers}
      data-files={all.side}
      data-motion={all.motion}
    >
      <Safe id="head" icon="user" title={nameParts(learner.name).name} look="line">
        <Head
          module={module}
          learner={learner}
          fixed={fixed}
          item={tab === 'marks' && all.marks === 'one' ? item : ''}
          branch={branch}
          href={within}
          onClear={clear}
        />
      </Safe>
      <Built learner={learner} />
      <TabBar module={module} learner={learner} tab={tab} href={href} onNear={warm} />
      <Quiet id="scope">
        <Scope
          learner={learner}
          host={host}
          tab={tab}
          branch={branch}
          onBranch={ref => {
            go(withQuery(`/learner/${learner.id}`, query, { ref, path: null, line: null, commit: null, run: null, job: null }), {
              replace: true,
              keepScroll: true,
              glide: true,
            })
          }}
        />
        {tab === 'marks' && <OtherBranch learner={learner} branch={branch} back={href({ tab: 'marks', item, ref: '' })} />}
      </Quiet>
      <div className="tab-body" data-from={side} key={tab}>
        <Safe
          id={`tab-${tab}`}
          icon={iconOfTab(tab)}
          title={translate(`tab.${tab}`)}
          shape={
            <Wait>
              <TabShape tab={tab} />
            </Wait>
          }
        >
          {tab === 'marks' && (
            <Marks
              module={module}
              learner={learner}
              item={item}
              all={all.marks === 'all'}
              fixed={fixed}
              onTry={flip}
              itemLink={key => href({ tab: 'marks', item: key })}
              personLink={id => withQuery(`/learner/${id}`, new URLSearchParams(), { tab: 'marks', item })}
              codeLink={(path, line = '') => within({ tab: 'code', path, line, ref: '' })}
            />
          )}
          {tab === 'marks' && host.deep && (
            <Quiet id="origins">
              <Origins.Part key={learner.id} learner={learner} deep={host.deep} href={href} />
            </Quiet>
          )}
          {tab === 'marks' && site.past && (
            <Safe id="why" icon="swap" title={translate('why.title')} wide>
              <Shifts.Part learner={learner.id} />
            </Safe>
          )}
          {tab === 'activity' && <LearnerActivity.Part learner={learner} branch={branch} href={within} />}
          {tab === 'ai' && <LearnerAi.Part learner={learner} branch={branch} href={within} />}
          {tab === 'code' && <Code.Part {...tools} />}
          {tab === 'runs' && <Runs.Part {...tools} />}
          {(tab === 'commits' || tab === 'branches' || tab === 'pulls') && <History.Part key={tab} kind={tab} {...tools} />}
        </Safe>
      </div>
      <Button
        look="quiet"
        icon="prev"
        className="to-top"
        data-testid="learner-top"
        onClick={() => {
          scrollTo('root')
        }}
      >
        {translate('top')}
      </Button>
    </main>
  )
}

export default function Learner({ id }: { id?: string }) {
  const { lang } = useWords()
  const [results, tech] = [use(ask('results', lang)), useMaybe('tech', lang)]
  const modules = useMemo(() => withBuilt(results, tech), [results, tech])
  for (const module of modules) {
    const learner = module.learners.find(one => one.id === id)
    if (learner) return <Page module={module} learner={learner} />
  }
  return <Nobody modules={modules} />
}
