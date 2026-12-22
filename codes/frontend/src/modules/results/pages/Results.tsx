import '@/styles/results.css'
import { use, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { reportPaper } from '@/lib/files/report'
import { ask } from '@/lib/api'
import { meanOf } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useReached } from '@/lib/width'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { scrollTo, useTitle } from '@/lib/dom'
import { Segments } from '@/components/ui/segments'
import { ExportMenu } from '@/components/ui/export'
import { Board } from '@/modules/results/components/Board'
import { Charts } from '@/modules/results/components/Charts'
import { MarkFlow } from '@/modules/results/components/MarkFlow'
import { Report } from '@/modules/results/components/Report'
import { CLEAR, useView, visible } from '@/modules/results/lib/state'

const TICKS = 50
/* Stands for the module's title in the sentence, so the title can have its own colour in either word order. */
const MODULE = '\u0001'
/* A hyphen a line never ends on. */
const KEEP = '-\u2060'

const at100 = (percent: number) => Math.round((percent / 100) * TICKS)

function Summary({ module }: { module: Module }) {
  const { t, num, lang } = useWords()
  const { learners } = module
  const passed = learners.filter(learner => learner.passed).length
  const mean = meanOf(learners)
  const blockers = Object.entries(
    Object.groupBy(
      learners.flatMap(learner => learner.needs),
      need => need,
    ),
  )
    .map(([need, list]) => ({ need, count: list?.length ?? 0 }))
    .sort((one, two) => two.count - one.count)
  const top = blockers[0]
  const [before = '', after = ''] = t('lead', { a: passed, b: learners.length, module: MODULE }).replaceAll('-', KEEP).split(MODULE)
  return (
    <header className="summary">
      <div>
        <h1>
          {before}
          <span className="soft">{module.title}</span>
          {after}
        </h1>
        <p>{top ? t('lead.blocker', { need: top.need, n: top.count }) : t('lead.clear')}</p>
      </div>
      <figure aria-label={t('average.n', { n: mean })}>
        <figcaption>
          <b>
            {num(mean)}
            <small>%</small>
          </b>
          {t('average.of', { n: learners.length })}
        </figcaption>
        <div className="ruler" lang={lang} aria-hidden="true">
          {Array.from({ length: TICKS }, (_, at) => (
            <i key={at} className={at < at100(mean) ? 'on' : at === at100(mean) ? 'now' : ''} />
          ))}
        </div>
      </figure>
    </header>
  )
}

const SECTIONS = [
  ['overview', 'route'],
  ['learners', 'people'],
  ['standing', 'trend'],
  ['scored', 'list'],
  ['spread', 'results'],
  ['stacks', 'it-test'],
] as const
const IDS = SECTIONS.map(([id]) => id)
function Jump() {
  const { t } = useWords()
  const here = useReached(IDS)
  return (
    <nav className="dock glass" aria-label={t('onpage')}>
      {SECTIONS.map(([id, icon]) => (
        <button
          key={id}
          type="button"
          aria-current={id === here ? 'true' : undefined}
          data-testid={`results-jump-${id}`}
          onClick={() => {
            scrollTo(id)
          }}
        >
          <Icon name={icon} />
          <span>{t(`jump.${id}`)}</span>
        </button>
      ))}
    </nav>
  )
}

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
  const { t } = words
  if (!picks.length) return null
  return (
    <div className="pickbar glass" role="region" aria-label={t('picked')}>
      <b>{t('picked.n', { n: picks.length })}</b>
      <Button look="quiet" icon="all" data-testid="results-pick-shown" onClick={onAll}>
        {t('pick.shown')}
      </Button>
      <Button icon="results" disabled={picks.length < 2} data-testid="results-compare" onClick={onCompare}>
        {t('compare')}
      </Button>
      <ExportMenu label={t('export.picked')} testid="results-export-picked" paper={() => reportPaper(module, picks, words)} />
      <Button look="quiet" icon="close" aria-label={t('clear')} data-testid="results-pick-clear" onClick={onClear} />
    </div>
  )
}

export default function Results() {
  const words = useWords()
  const { t, lang } = words
  const { modules } = use(ask('results', lang))
  const view = useView()
  const module = modules.find(one => one.key === view.query.get('module')) ?? modules.find(one => one.active) ?? modules[0]
  const [picks, setPicks] = useState<ReadonlySet<string>>(new Set())
  const [comparing, setComparing] = useState(false)
  const list = useMemo(() => (module ? visible(module, view, words) : []), [module, view, words])
  const { set } = view
  const later = useDeferredValue(view.open)
  useTitle(`${t('nav.results')} · ${t('app')}`)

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
  if (!module)
    return (
      <main className="wrap" id="page">
        <Empty icon="results" title={t('empty.module')} />
      </main>
    )

  const picked = module.learners.filter(learner => picks.has(learner.id))
  const change = (key: string) => {
    setPicks(new Set())
    setComparing(false)
    set({ ...CLEAR, module: key, open: null }, true)
  }
  return (
    <main className="wrap results" id="page">
      <Segments
        label={t('modules')}
        testid="results-module"
        value={module.key}
        onPick={change}
        options={modules.map(one => ({ value: one.key, label: one.title }))}
      />
      <section className="stage" id="overview">
        <Summary module={module} />
        <MarkFlow module={module} open={later} onOpen={open} />
      </section>
      <Jump />
      <Board module={module} view={view} list={list} picks={picks} onOpen={open} onPick={pick} />
      <Charts module={module} open={later} onOpen={open} onFilter={filter} />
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
      <Report
        module={module}
        list={list}
        learner={module.learners.find(learner => learner.id === view.open)}
        compare={comparing && picked.length > 1 ? picked : null}
        onOpen={open}
        onClose={() => {
          if (comparing) setComparing(false)
          else set({ open: null })
        }}
      />
    </main>
  )
}
