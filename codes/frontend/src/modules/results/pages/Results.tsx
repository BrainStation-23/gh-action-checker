import '@/styles/results.css'
import { use, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { useResultFile } from '@/lib/documents'
import { ask, useMaybe } from '@/lib/api'
import { meanOf, stopsOf } from '@/lib/results'
import type { Learner, Module, Waiting } from '@/lib/dto'
import { isJoined, joined, leftIn, personOf } from '@/lib/joined'
import { late } from '@/lib/late'
import { withBuilt } from '@/lib/tech'
import { useWords } from '@/lib/words'
import { warm } from '@/lib/warmth'
import { Joined } from '@/components/ui/joined'
import { Button } from '@/components/ui/button'
import { NoLearners } from '@/components/ui/no-learners'
import { Quiet, Safe } from '@/components/ui/safe'
import { NO_PARTS, useBeside, usePageParts, type PagePart } from '@/lib/dock'
import { scrollTo, useTitle } from '@/lib/dom'
import { ModulePick } from '@/components/ui/module-pick'
import { ExportMenu } from '@/components/ui/export'
import { ModuleLock } from '@/components/ui/lock'
import { Averages } from '@/modules/results/components/Averages'
import { Board } from '@/modules/results/components/Board'
import { Charts } from '@/modules/results/components/Charts'
import { MarkFlow } from '@/modules/results/components/MarkFlow'
import { Next } from '@/modules/results/components/Next'
import { Report } from '@/modules/results/components/Report'
import { CLEAR, useView, visible, type View } from '@/modules/results/lib/state'
import { PageSign } from '@/components/ui/page-head'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { useModule } from '@/lib/module'
import { Link } from '@/lib/router'
import { digestLink } from '@/modules/reports/lib/digest'

const TICKS = 50
/* Stands for the module's title in the sentence, so the title can have its own colour in either word order. */
const MODULE = '\u0001'
/* A hyphen a line never ends on. */
const KEEP = '-\u2060'

const at100 = (percent: number) => Math.round((percent / 100) * TICKS)

interface SummaryProps {
  module: Module
  modules: readonly Module[]
  all: Module | undefined
  waiting: readonly Waiting[]
  view: View
  onModule: (key: string) => void
}
function Summary({ module, modules, all, waiting, view, onModule }: SummaryProps) {
  const { translate, num, lang } = useWords()
  const { learners } = module
  const passed = learners.filter(learner => learner.passed).length
  const mean = meanOf(learners)
  const isClear = !stopsOf(module).length
  const isAll = isJoined(module)
  const lead = translate(isAll ? `lead.${view.missing}` : 'lead', { a: passed, b: learners.length, module: MODULE })
  const [before = '', after = ''] = lead.replaceAll('-', KEEP).split(MODULE)
  const results = learners.reduce((sum, { marks }) => sum + marks.filter(mark => mark.marks).length, 0)
  return (
    <header className="summary">
      <div data-lock={module.lock && ''}>
        <PageSign icon="results" />
        <h1>
          <Rolling text={before} />
          {!isAll && <span className="soft">{module.title}</span>}
          <Rolling text={after} />
        </h1>
        {isClear && <p>{translate('lead.clear')}</p>}
        <ModuleLock module={module} />
        {!isAll && (
          <Link className="btn plain" href={digestLink('group', module.key)} data-testid="results-digest">
            <Icon name="report" />
            <span>{translate('dig.group')}</span>
          </Link>
        )}
      </div>
      <figure aria-label={translate('average.n', { n: mean })}>
        <figcaption>
          <b>
            <Rolling text={num(mean)} counts />
            <small>%</small>
          </b>
          <Rolling
            text={isAll ? translate('average.all', { a: results, b: learners.length }) : translate('average.of', { n: learners.length })}
          />
        </figcaption>
        <div className="ruler" lang={lang} aria-hidden="true">
          {Array.from({ length: TICKS }, (_, index) => (
            <i key={index} className={index < at100(mean) ? warm(index / TICKS) : index === at100(mean) ? 'now' : undefined} />
          ))}
        </div>
        <Averages
          module={module}
          modules={modules}
          all={all}
          waiting={waiting}
          missing={view.missing}
          onMissing={missing => {
            view.set({ missing: missing === 'out' ? null : missing })
          }}
          onPick={onModule}
        />
      </figure>
    </header>
  )
}

const PARTS: readonly PagePart[] = [
  ['overview', 'route'],
  ['learners', 'people'],
  ['standing', 'trend'],
  ['scored', 'list'],
  ['spread', 'results'],
  ['stacks', 'it-test'],
  ['built', 'cube'],
]
const WITH_WHY: readonly PagePart[] = [...PARTS, ['why', 'swap']]
const Checks = late(() => import('@/modules/past/components/Checks'))
/* the filters and the open report belong to one module */
const OF_MODULE = { ...CLEAR, open: null }

function PickBar({
  module,
  picks,
  onAll,
  onClear,
  onCompare,
}: {
  module: Module
  picks: Learner[]
  onAll: () => void
  onClear: () => void
  onCompare: () => void
}) {
  const words = useWords()
  const { translate } = words
  const file = useResultFile(module, picks)
  useBeside('picks', picks.length > 0)
  if (!picks.length) return null
  return (
    <div className="pickbar glass" role="region" aria-label={translate('picked')}>
      <i className="rim" aria-hidden="true" />
      <b>
        <Rolling text={translate('picked.n', { n: picks.length })} />
      </b>
      <Button look="quiet" icon="all" data-testid="results-pick-shown" onClick={onAll}>
        {translate('pick.shown')}
      </Button>
      <Button icon="results" disabled={picks.length < 2} data-testid="results-compare" onClick={onCompare}>
        {translate('compare')}
      </Button>
      <ExportMenu label={translate('export.picked')} testid="results-export-picked" file={file} />
      <Button look="quiet" icon="close" aria-label={translate('clear')} data-testid="results-pick-clear" onClick={onClear} />
    </div>
  )
}

export default function Results() {
  const words = useWords()
  const { translate, lang, site } = words
  const [results, tech] = [use(ask('results', lang)), useMaybe('tech', lang)]
  const modules = useMemo(() => withBuilt(results, tech), [results, tech])
  const view = useView()
  const all = useMemo(() => joined(modules, view.missing, words), [modules, view.missing, words])
  const choices = all ? [...modules, all] : modules
  const [module, choose] = useModule(choices, { without: OF_MODULE, glide: true })
  const [picks, setPicks] = useState<ReadonlySet<string>>(new Set())
  const [comparing, setComparing] = useState(false)
  const isTold = site.past && !!module && !isJoined(module)
  usePageParts('results', module?.learners.length ? (isTold ? WITH_WHY : PARTS) : NO_PARTS)
  const list = useMemo(() => (module ? visible(module, view, words) : []), [module, view, words])
  const { set } = view
  const later = useDeferredValue(view.open)
  useTitle(`${translate('nav.results')} · ${translate('app')}`)

  const open = useCallback(
    (id: string) => {
      setComparing(false)
      set({ open: id }, true)
    },
    [set],
  )
  const filter = useCallback(
    (changes: Record<string, string | null>) => {
      set({ ...CLEAR, ...changes }, true)
      scrollTo('learners')
    },
    [set],
  )
  const pick = (ids: string[], on: boolean) => {
    setPicks(now => {
      const next = new Set(now)
      for (const id of ids)
        if (on) next.add(id)
        else next.delete(id)
      return next
    })
  }
  if (!module?.learners.length)
    return (
      <main className="wrap results" id="page">
        {module && (
          <Joined>
            <ModulePick modules={choices} value={module.key} onPick={choose} testid="results-module" />
          </Joined>
        )}
        <NoLearners icon="results" />
      </main>
    )

  const picked = module.learners.filter(learner => picks.has(learner.id))
  /* over once one of the last two is let go: it would open again by itself with the next one picked */
  if (comparing && picked.length < 2) setComparing(false)
  const change = (key: string) => {
    setPicks(new Set())
    setComparing(false)
    choose(key)
  }
  return (
    <main className="wrap results" id="page">
      <Joined>
        <ModulePick modules={choices} value={module.key} onPick={change} testid="results-module" />
      </Joined>
      <section className="stage" id="overview">
        <Safe id="summary" icon="results" title={module.title} look="line">
          <Summary module={module} modules={modules} all={all} waiting={results.waiting} view={view} onModule={change} />
        </Safe>
        <Safe id="next" icon="flag" title={translate('next.stops')} look="line">
          <Next module={module} leftOf={learner => leftIn(module, modules, learner, view.missing)} onOpen={open} onFilter={filter} />
        </Safe>
        <Safe id="flow" icon="route" title={translate('flow.title')} look="part">
          <MarkFlow module={module} open={later} onOpen={open} />
        </Safe>
      </section>
      <Safe id="learners" icon="people" title={translate('learners')}>
        <Board module={module} view={view} list={list} picks={picks} onOpen={open} onPick={pick} />
      </Safe>
      <Charts module={module} open={later} onOpen={open} onFilter={filter} />
      {isTold && (
        <Safe key={module.key} id="why" icon="swap" title={translate('why.group')} wide>
          <Checks.Part module={module} />
        </Safe>
      )}
      <Quiet id="picks">
        <PickBar
          module={module}
          picks={picked}
          onAll={() => {
            pick(
              list.map(learner => learner.id),
              true,
            )
          }}
          onClear={() => {
            setPicks(new Set())
            setComparing(false)
          }}
          onCompare={() => {
            setComparing(true)
          }}
        />
      </Quiet>
      <Report
        module={module}
        list={list}
        learner={module.learners.find(
          learner => learner.id === view.open || (isJoined(module) && personOf(learner) === personOf({ id: view.open })),
        )}
        compare={comparing ? picked : null}
        onOpen={open}
        onClose={() => {
          if (comparing) setComparing(false)
          else set({ open: null })
        }}
      />
    </main>
  )
}
