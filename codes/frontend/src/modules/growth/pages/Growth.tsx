// How every repo grew, commit by commit: one of them large, what can be measured about it, and all of them in small.
import '@/styles/growth.css'
import { use, useCallback, useDeferredValue, useMemo } from 'react'
import { GrowthStage } from '@/components/shapes/growth'
import { Joined } from '@/components/ui/joined'
import { Ink } from '@/components/ui/bones'
import { Empty } from '@/components/ui/feedback'
import { Safe } from '@/components/ui/safe'
import { ModulePick } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { PageHead } from '@/components/ui/page-head'
import { WorkFilters } from '@/components/ui/work-filters'
import { ask, askGrown } from '@/lib/api'
import type { Learner, Module } from '@/lib/dto'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
import { useTitle } from '@/lib/dom'
import { useModule } from '@/lib/module'
import { go, useRoute, withQuery } from '@/lib/router'
import { nameParts } from '@/lib/results'
import { ANY_WORK, askedOf, isAsked, type WorkKind } from '@/lib/uses'
import { useWords } from '@/lib/words'
import { Bar } from '@/modules/growth/components/Bar'
import { Checks } from '@/modules/growth/components/Checks'
import { Everyone } from '@/modules/growth/components/Everyone'
import { Stage, StageHead } from '@/modules/growth/components/Stage'
import { isGrown, learnerOf } from '@/modules/growth/lib/place'

const PARTS: readonly PagePart[] = [
  ['growth', 'trend'],
  ['checks', 'passed'],
  ['everyone', 'people'],
]
/* the branch in the address is the one the picture shows, so it narrows nothing here */
const NARROWS = ['project', 'stack', 'uses'] as const satisfies readonly WorkKind[]
/* the person, the branch and the commit belong to one module, and so does what its people are narrowed by */
const OF_MODULE = { ...ANY_WORK, learner: null, branch: null, at: null }
const NOTHING = Promise.resolve(null)

/** A repo without a picture, and why. */
function Without({ learner, state }: { learner: Learner; state: 'waiting' | 'failed' | 'empty' }) {
  const { translate } = useWords()
  return (
    <section className="stage grow-stage" id="growth">
      <StageHead learner={learner} />
      <Empty icon={{ waiting: 'sync', failed: 's-missing', empty: 'box' }[state]} title={translate(`grow.${state}`)}>
        <p>{translate(`grow.${state}.text`)}</p>
      </Empty>
    </section>
  )
}

interface RepoProps {
  module: Module
  learner: Learner
  /** the repo whose picture is on screen: the last one, until the next is here */
  held: { learner: Learner; branch: string; has: boolean }
  why: 'waiting' | 'failed' | 'empty'
  linkTo: (id: string) => string
  onBranch: (name: string | null) => void
}
/** One repo: its picture, and what can be measured about it. */
function Repo({ module, learner, held, why, linkTo, onBranch }: RepoProps) {
  const { translate } = useWords()
  const { query } = useRoute()
  const grown = use(held.has ? askGrown(held.learner.id, held.branch) : NOTHING)
  return (
    <>
      <Bar module={module} learner={learner} grown={grown} linkTo={linkTo} onBranch={onBranch} />
      {grown ? (
        <>
          <Stage
            key={`${held.learner.id}/${grown.branch}/${grown.steps.length}`}
            learner={held.learner}
            grown={grown}
            sha={query.get('at')}
            onBranch={onBranch}
          />
          <Safe id="checks" icon="passed" title={translate('grow.checks')} wide>
            <Checks grown={grown} />
          </Safe>
        </>
      ) : (
        <Without learner={held.learner} state={why} />
      )}
    </>
  )
}

const COMING = (
  <div className="bones" inert>
    <GrowthStage />
    <Ink />
  </div>
)

function Shown() {
  const { translate, lang } = useWords()
  const { query } = useRoute()
  const [{ modules }, growth, { tools }] = [use(ask('results', lang)), use(ask('growth', lang)), use(ask('activity', lang))]
  const [module, onModule] = useModule(modules, { without: OF_MODULE, glide: true })
  const learner = module && learnerOf(module, query, growth)
  usePageParts('growth', learner ? PARTS : NO_PARTS)
  const row = learner ? growth.learners[learner.id] : undefined
  const branch = query.get('branch') ?? ''
  /* the repo on screen stays until the next one is here */
  const wanted = useMemo(() => ({ learner, branch, has: isGrown(row) }), [learner, branch, row])
  const held = useDeferredValue(wanted)
  const set = useCallback((changes: Record<string, string | null>) => {
    go(withQuery('/growth', new URLSearchParams(location.search), changes), { replace: true, keepScroll: true, glide: true })
  }, [])
  const sort = query.get('sort')
  const key = module?.key ?? ''
  const linkTo = useCallback(
    (id: string) => {
      const kept = Object.fromEntries(NARROWS.map(name => [name, query.get(name)]))
      return withQuery('/growth', new URLSearchParams(), { module: key, learner: id, sort, ...kept })
    },
    [key, sort, query],
  )
  if (!module || !learner || !held.learner)
    return (
      <main className="wrap growth" id="page">
        <PageHead icon="trend" title={translate('nav.trend')} lede={translate('grow.lede')} />
        {module && (
          <Joined>
            <ModulePick modules={modules} value={module.key} onPick={onModule} testid="grow-module" />
          </Joined>
        )}
        <NoLearners icon="trend" />
      </main>
    )
  const toBranch = (next: string | null) => {
    set({ branch: next, at: null })
  }
  const asked = { ...askedOf(query), branch: [] }
  const why = row?.state === 'waiting' || row?.state === 'failed' ? row.state : 'empty'
  return (
    <main className="wrap growth" id="page" aria-busy={held !== wanted || undefined}>
      <PageHead icon="trend" title={translate('nav.trend')} lede={translate('grow.lede')} />
      <Joined>
        <ModulePick modules={modules} value={module.key} onPick={onModule} testid="grow-module" />
      </Joined>
      <i className="grow-top" aria-hidden="true" />
      <Safe id="growth" icon="trend" title={nameParts(learner.name).name} wide shape={COMING}>
        <Repo module={module} learner={learner} held={{ ...held, learner: held.learner }} why={why} linkTo={linkTo} onBranch={toBranch} />
      </Safe>
      <Safe id="everyone" icon="people" title={translate('grow.everyone')} wide>
        <Everyone
          learners={module.learners.filter(one => isAsked(one, asked))}
          filters={
            <WorkFilters
              modules={[module]}
              learners={module.learners}
              tools={tools}
              asked={asked}
              kinds={NARROWS}
              from="grow"
              onSet={set}
            />
          }
          growth={growth}
          here={learner.id}
          sort={sort}
          linkTo={linkTo}
          onSort={next => {
            set({ sort: next })
          }}
        />
      </Safe>
    </main>
  )
}

export default function Growth() {
  const { translate, site } = useWords()
  useTitle(`${translate('nav.trend')} · ${translate('app')}`)
  if (site.activity) return <Shown />
  return (
    <main className="wrap" id="page">
      <Empty icon="trend" title={translate('act.off')} />
    </main>
  )
}
