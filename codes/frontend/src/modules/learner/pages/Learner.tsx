// One learner: every mark part by part, and the repo itself read live from GitHub. The address says what is open.
import '@/styles/learner.css'
import '@/styles/read.css'
import { lazy, Suspense, use, useCallback, useMemo, useState } from 'react'
import { ask } from '@/lib/api'
import { githubOf } from '@/lib/github'
import { bandTone, firstItem, isLost, itemIcon, nameParts, partId, partsOf, projected, projectTitle, stackName } from '@/lib/results'
import { go, Link, useRoute, withQuery } from '@/lib/router'
import type { Learner as One, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { scrollTo, useDismiss, useTitle } from '@/lib/dom'
import { Segments } from '@/components/ui/segments'
import { Mark, Select } from '@/components/ui/select'
import { choose, FIELDS, useChoices, Wait, type TabProps } from '@/modules/learner/components/kit'
import { Marks } from '@/modules/learner/components/Marks'

const loadCode = () => import('@/modules/learner/components/Code')
const loadHistory = () => import('@/modules/learner/components/History')
const loadActivity = () => import('@/modules/activity/components/LearnerActivity')
const Code = lazy(loadCode)
const History = lazy(loadHistory)
const LearnerActivity = lazy(loadActivity)
const TABS = [
  ['marks', 'medal'],
  ['activity', 'pulse'],
  ['code', 'code'],
  ['commits', 'commit'],
  ['branches', 'branch'],
  ['pulls', 'pull'],
] as const

function Options() {
  const { t } = useWords()
  const [open, setOpen] = useState(false)
  const box = useDismiss<HTMLDivElement>(
    open,
    useCallback(() => {
      setOpen(false)
    }, []),
  )
  const { all, own } = useChoices()
  return (
    <div className="select end" ref={box}>
      <Button
        icon="sliders"
        aria-expanded={open}
        data-testid="learner-options"
        onClick={() => {
          setOpen(!open)
        }}
      >
        {t('options')}
      </Button>
      {open && (
        <div className="menu-box options">
          {FIELDS.map(field => (
            <div key={field.key}>
              <span>{t(`option.${field.key}`)}</span>
              <Segments<string>
                label={t(`option.${field.key}`)}
                testid={`learner-option-${field.key}`}
                value={all[field.key]}
                onPick={value => {
                  choose({ ...own, [field.key]: value })
                }}
                options={field.values.map(value => ({
                  value,
                  label: field.key === 'tab' ? t(`tab.${value}`) : t(`option.${field.key}.${value}`),
                }))}
              />
            </div>
          ))}
          <Button
            look="quiet"
            icon="undo"
            disabled={!Object.keys(own).length}
            data-testid="learner-options-reset"
            onClick={() => {
              choose({})
            }}
          >
            {t('options.reset')}
          </Button>
        </div>
      )}
    </div>
  )
}

interface HeadProps {
  module: Module
  learner: One
  fixed: ReadonlySet<string>
  item: string
  href: TabProps['href']
  onClear: () => void
}
function Head({ module, learner, fixed, item, href, onClear }: HeadProps) {
  const { t, num, site } = useWords()
  const { name, code } = nameParts(learner.name)
  const next = projected(module, learner, fixed)
  return (
    <header className="learner-head">
      <Avatar name={learner.name} repo={learner.repo} size="xl" />
      <div className="says">
        <h1>{name}</h1>
        <p>{[code, projectTitle(module, learner.project)].filter(Boolean).join(' · ')}</p>
        <p className="seals">
          <span className={`chip ${learner.passed ? 'pass' : 'fail'}`}>
            <Icon name={learner.passed ? 's-pass' : 's-fail'} />
            {t(learner.passed ? 'passed' : 'notyet')}
          </span>
          {learner.band && <span className={`chip ${bandTone(module, learner.band)}`}>{learner.band}</span>}
          {learner.stacks.map(part => (
            <Link
              key={`${part.stack}/${part.path}`}
              href={href({ tab: 'code', path: part.path === '.' ? '' : part.path })}
              data-tip={part.path}
            >
              <Mark option={{ value: part.stack, label: part.stack, image: `/stacks/${part.stack}.svg` }} />
              {stackName(site, part.stack)}
            </Link>
          ))}
        </p>
      </div>
      <p className="total" aria-live="polite">
        <b>
          {num(next.percent)}
          <small>%</small>
        </b>
        <span>{t(fixed.size ? 'try.real' : 'marks.of', { a: learner.earned, b: learner.total })}</span>
      </p>
      <nav className="mark-strip" aria-label={t('items')}>
        {module.scoring.items.map(one => {
          const { mark, parts } = partsOf(module, learner, one)
          const cells = parts.filter(part => part.worth > 0).sort((first, second) => Number(isLost(first)) - Number(isLost(second)))
          return (
            <Link
              key={one.key}
              href={href({ tab: 'marks', item: one.key })}
              style={{ flexGrow: mark.marks }}
              aria-current={one.key === item ? 'true' : undefined}
              aria-label={`${one.title}: ${t('of', { a: mark.earned, b: mark.marks })}`}
              data-testid={`learner-strip-${one.key}`}
            >
              <span className="cells">
                {cells.map((part, at) => (
                  <i
                    key={at}
                    className={isLost(part) ? (fixed.has(partId(one, part)) ? 'tried' : 'lost') : 'won'}
                    data-tip={`${part.name}: ${isLost(part) ? '−' : '+'}${num(part.worth)}`}
                  />
                ))}
              </span>
              <span className="tag">
                <Icon name={itemIcon(site, one.key)} />
                <b>{one.short ?? one.title}</b>
                <small>
                  {num(mark.earned)}/{num(mark.marks)}
                </small>
              </span>
            </Link>
          )
        })}
      </nav>
      {fixed.size > 0 && (
        <p className="try-line">
          {t('try.line', { n: fixed.size, from: learner.percent, to: next.percent })} {t(next.passes ? 'try.passes' : 'try.open')}
          <Button look="quiet" icon="undo" data-testid="learner-try-clear" onClick={onClear}>
            {t('clear')}
          </Button>
        </p>
      )}
    </header>
  )
}

function Nobody({ modules }: { modules: Module[] }) {
  const { t } = useWords()
  return (
    <main className="wrap" id="page">
      <header className="page-head">
        <h1>{t('nobody')}</h1>
        <p>{t('nobody.text')}</p>
      </header>
      <ul className="people">
        {modules.flatMap(module =>
          module.learners.map(one => (
            <li key={one.id}>
              <Link href={`/learner/${one.id}`}>
                <Avatar name={one.name} repo={one.repo} />
                {one.name}
              </Link>
            </li>
          )),
        )}
      </ul>
    </main>
  )
}

function Page({ module, learner }: { module: Module; learner: One }) {
  const { t, site } = useWords()
  const { query } = useRoute()
  const { all } = useChoices()
  const [fixed, setFixed] = useState<ReadonlySet<string>>(new Set())
  const github = useMemo(() => githubOf(learner.repo, site.learner), [learner.repo, site.learner])
  const base = `/learner/${learner.id}`
  const at = (name: string) => query.get(name) ?? ''
  const href = (changes: Record<string, string>) => withQuery(base, new URLSearchParams(), changes)
  const move = (changes: Record<string, string>, replace = false) => {
    go(href(changes), { replace })
  }
  const tabs = TABS.filter(([key]) => site.activity || key !== 'activity')
  const wanted = at('tab') || (at('item') ? 'marks' : all.tab)
  const tab = tabs.find(([key]) => key === wanted)?.[0] ?? 'marks'
  const item = module.scoring.items.some(one => one.key === at('item')) ? at('item') : firstItem(module, learner)
  const order = module.learners
  const place = order.indexOf(learner)
  const [before, after] = [order[place - 1], order[place + 1]]
  const visit = (id: string) => {
    go(withQuery(`/learner/${id}`, new URLSearchParams(), { tab }))
  }
  useTitle(`${nameParts(learner.name).name} · ${t('app')}`)
  const tools: TabProps = { learner, github, at, href, go: move }
  const warm = (key: string) => {
    if (key === 'marks') return
    if (key === 'activity') return void loadActivity()
    if (key !== 'code') return void loadHistory()
    void loadCode()
    github.branches().catch(() => undefined)
  }
  const flip = (id: string) => {
    setFixed(now => {
      const next = new Set(now)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }
  return (
    <main className="wrap learner" id="page" data-size={all.size} data-wrap={all.wrap} data-numbers={all.numbers} data-motion={all.motion}>
      <div className="learner-bar">
        <Link href={`/?module=${module.key}`}>
          <Icon name="prev" />
          {module.title}
        </Link>
        <div className="right">
          <Button
            icon="prev"
            aria-label={t('previous')}
            disabled={!before}
            data-testid="learner-previous"
            onClick={() => {
              if (before) visit(before.id)
            }}
          />
          <Select
            label={t('learner')}
            icon="people"
            value={[learner.id]}
            testid="learner-switch"
            options={order.map(one => ({ value: one.id, label: one.name }))}
            onPick={([id]) => {
              if (id) visit(id)
            }}
          />
          <Button
            icon="next"
            aria-label={t('next')}
            disabled={!after}
            data-testid="learner-next"
            onClick={() => {
              if (after) visit(after.id)
            }}
          />
        </div>
      </div>
      <Head
        module={module}
        learner={learner}
        fixed={fixed}
        item={tab === 'marks' && all.marks === 'one' ? item : ''}
        href={href}
        onClear={() => {
          setFixed(new Set())
        }}
      />
      <div className="tab-row" id="tabs">
        <nav className="seg tabs" aria-label={t('tabs')}>
          {tabs.map(([key, icon]) => (
            <Link
              key={key}
              href={href({ tab: key })}
              aria-current={key === tab ? 'page' : undefined}
              data-testid={`learner-tab-${key}`}
              onPointerEnter={() => {
                warm(key)
              }}
            >
              <Icon name={icon} />
              <span>{t(`tab.${key}`)}</span>
            </Link>
          ))}
        </nav>
        <Options />
      </div>
      <div className="tab-body" key={tab}>
        <Suspense fallback={<Wait />}>
          {tab === 'marks' ? (
            <Marks
              module={module}
              learner={learner}
              item={item}
              all={all.marks === 'all'}
              fixed={fixed}
              onTry={flip}
              itemLink={key => href({ tab: 'marks', item: key })}
              codeLink={path => href({ tab: 'code', path })}
            />
          ) : tab === 'activity' ? (
            <LearnerActivity learner={learner} href={href} />
          ) : tab === 'code' ? (
            <Code {...tools} />
          ) : (
            <History key={tab} kind={tab} {...tools} />
          )}
        </Suspense>
      </div>
      <Button
        look="quiet"
        icon="undo"
        className="to-top"
        data-testid="learner-top"
        onClick={() => {
          scrollTo('root')
        }}
      >
        {t('top')}
      </Button>
    </main>
  )
}

export default function Learner({ id }: { id?: string }) {
  const { lang } = useWords()
  const { modules } = use(ask('results', lang))
  for (const module of modules) {
    const learner = module.learners.find(one => one.id === id)
    if (learner) return <Page module={module} learner={learner} />
  }
  return <Nobody modules={modules} />
}
