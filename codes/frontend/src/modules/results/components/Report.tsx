// One learner's report beside the table.
import { useEffect, useRef, type ReactNode } from 'react'
import { reportPaper } from '@/lib/files/report'
import { homeOf, linkTo } from '@/lib/host'
import { isJoined } from '@/lib/joined'
import {
  bandTone,
  categoryOf,
  isWeighed,
  itemIcon,
  lostOf,
  markOf,
  moduleKeyOf,
  nameParts,
  qualityOf,
  reasonsOf,
  statusOf,
  statusWord,
  toFix,
  toneOf,
  toneOfBand,
} from '@/lib/results'
import { Link } from '@/lib/router'
import type { Learner, Module, Part } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Band } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { useBeside } from '@/lib/dock'
import { calm } from '@/lib/dom'
import { Icon, PartIcon, StatusIcon } from '@/components/ui/icon'
import { Meter } from '@/components/ui/feedback'
import { Reasons } from '@/components/ui/reasons'
import { ExportMenu } from '@/components/ui/export'
import { Safe } from '@/components/ui/safe'
import { Gloss } from '@/components/ui/tip'
import { WorkTags } from '@/components/ui/work-tags'
import { Compare } from '@/modules/results/components/Compare'

const TOOLS = ['lint', 'security', 'aidlc', 'architecture'] as const

const OTHERS = ['docker', 'sonar'] as const

const gloss = (text: string): ReactNode => <Gloss>{text}</Gloss>

function Fold({ title, note, icon, children }: { title: string; note?: string; icon: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary>
        <Icon name={icon} />
        <b>{title}</b>
        {note && <small>{note}</small>}
        <Icon name="chevron" className="caret" />
      </summary>
      <div>{children}</div>
    </details>
  )
}

function Parts({ list }: { list: Part[] }) {
  const { t } = useWords()
  return (
    <ul className="parts">
      {list.map((part, at) => (
        <li key={at}>
          <StatusIcon status={part.status} />
          <div>
            <b>
              <PartIcon part={part} />
              {part.name}
            </b>
            <Reasons detail={part.detail} draw={gloss} />
          </div>
          {part.errors ? <em>{t('errors', { n: part.errors })}</em> : null}
        </li>
      ))}
    </ul>
  )
}

function FixFirst({ module, learner }: { module: Module; learner: Learner }) {
  const { t, num, site } = useWords()
  const list = toFix(module, learner)
  const lead = list[0]
  if (!lead) return null
  const lost = list.reduce((sum, { mark }) => sum + lostOf(mark), 0)
  const jump = (key: string) => {
    const row = document.getElementById(`mark-${key}`)
    row?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' })
    row?.animate([{ background: 'var(--accent-soft)' }, { background: 'transparent' }], { duration: 1200 })
  }
  return (
    <section>
      <h3>
        <span className="with-icon">
          <Icon name="target" />
          {t('report.fix')}
        </span>
        <small>{t('winback', { n: lost })}</small>
      </h3>
      <ol className="fixes">
        {list.map(({ item, mark }) => (
          <li key={item.key}>
            <button
              type="button"
              className={mark.status}
              data-testid={`report-fix-${item.key}`}
              onClick={() => {
                jump(item.key)
              }}
            >
              <span>
                <b>
                  <Icon name={itemIcon(site, item.key)} />
                  {item.title}
                </b>
                <small>{reasonsOf(mark.detail)[0]}</small>
              </span>
              <Meter share={lostOf(mark) / lostOf(lead.mark)} tone={mark.status} />
              <em>−{num(lostOf(mark))}</em>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Marks({ module, learner }: { module: Module; learner: Learner }) {
  const { t, num, site } = useWords()
  return Object.keys(module.scoring.categories).map(key => {
    const kind = categoryOf(module, key)
    const mine = module.scoring.items.filter(item => item.category === key).map(item => ({ item, mark: markOf(module, learner, item.key) }))
    if (!mine.length) return null
    return (
      <section key={key} className={`kind ${toneOf(kind.tone)}`}>
        <h3>
          <span className="with-icon">
            <Icon name={site.icons.categories[key] ?? 'layers'} />
            {kind.title}
          </span>
          <small>
            {t('of', { a: mine.reduce((sum, { mark }) => sum + mark.earned, 0), b: mine.reduce((sum, { mark }) => sum + mark.marks, 0) })}
          </small>
        </h3>
        <ul className="parts">
          {mine.map(({ item, mark }) => (
            <li key={item.key} id={`mark-${item.key}`}>
              <StatusIcon status={mark.status} />
              <div>
                <b>
                  <Icon name={itemIcon(site, item.key)} />
                  {item.title}
                </b>
                <Reasons detail={mark.detail} draw={gloss} />
              </div>
              {isWeighed(mark) ? (
                <em>
                  {num(mark.earned)}/{num(mark.marks)}
                </em>
              ) : (
                <small>{statusWord(module, mark.status)}</small>
              )}
            </li>
          ))}
        </ul>
      </section>
    )
  })
}

function Tests({ module, learner }: { module: Module; learner: Learner }) {
  const { t, num, digits } = useWords()
  const check = learner.checks.test
  if (!check || check.status === 'na') return null
  const count = (value: number | null | undefined) => (value === null || value === undefined ? '-' : digits(value))
  return (
    <Fold icon="it-test" title={t('report.tests')} note={reasonsOf(check.detail)[0] ?? ''}>
      {check.items.length === 0 ? (
        <Parts list={[{ name: statusWord(module, check.status), status: check.status, detail: check.detail }]} />
      ) : (
        check.items.map((part, at) => (
          <div key={at} className="test">
            <p>
              <StatusIcon status={part.status} />
              <b>
                <PartIcon part={part} />
                {part.name}
              </b>
              {part.seconds ? <small>{t('seconds', { n: part.seconds })}</small> : null}
            </p>
            <p className="nums">
              <span>
                <b>{count(part.passed)}</b> {t('test.passed')}
              </span>
              <span>
                <b>{count(part.failed)}</b> {t('test.failed')}
              </span>
              <span>
                <b>{count(part.skipped)}</b> {t('test.skipped')}
              </span>
            </p>
            {typeof part.coverage === 'number' && (
              <p className="cov">
                <span>{t('coverage')}</span>
                <Meter share={part.coverage / 100} tone={part.status} />
                <b>{num(part.coverage)}%</b>
              </p>
            )}
            {part.command && <code>{part.command}</code>}
          </div>
        ))
      )}
    </Fold>
  )
}

function Checks({ module, learner }: { module: Module; learner: Learner }) {
  const { t, site } = useWords()
  const quality = qualityOf(learner)
  const others = OTHERS.filter(key => statusOf(learner, key) !== 'na')
  return (
    <div className="folds">
      <Tests module={module} learner={learner} />
      {TOOLS.map(key => {
        const check = learner.checks[key]
        if (!check || check.status === 'na') return null
        return (
          <Fold key={key} icon={itemIcon(site, key)} title={t(`report.${key}`)} note={reasonsOf(check.detail)[0] ?? ''}>
            <Parts
              list={
                check.items.length ? check.items : [{ name: statusWord(module, check.status), status: check.status, detail: check.detail }]
              }
            />
          </Fold>
        )
      })}
      {quality.length > 0 && (
        <Fold icon="it-quality" title={t('report.quality')} note={statusWord(module, statusOf(learner, 'quality'))}>
          <Parts list={quality} />
        </Fold>
      )}
      {others.length > 0 && (
        <Fold icon="it-docker" title={t('report.others')}>
          <Parts
            list={others.map(key => ({
              name: t(`report.${key}`),
              status: statusOf(learner, key),
              detail: learner.checks[key]?.detail ?? '',
            }))}
          />
        </Fold>
      )}
    </div>
  )
}

function One({ module, learner }: { module: Module; learner: Learner }) {
  const { t, num, site } = useWords()
  const { name, code } = nameParts(learner.name)
  return (
    <div key={learner.id} className="report-in">
      <header>
        <Avatar name={learner.name} repo={learner.repo} size="lg" />
        <div>
          <h2>{name}</h2>
          <p>{[code, learner.level, isJoined(module) && learner.project, learner.track].filter(Boolean).join(' · ')}</p>
          {!isJoined(module) && <WorkTags learner={learner} from="report" repo />}
        </div>
      </header>
      <div className={`verdict ${bandTone(module, learner.band)}`}>
        <p>
          <b>
            {num(learner.percent)}
            <small>%</small>
          </b>
          <span>{t('marks.of', { a: learner.earned, b: learner.total })}</span>
        </p>
        <Meter share={learner.percent / 100} />
        <p>
          <span className={`chip ${learner.passed ? 'pass' : 'fail'}`}>
            <Icon name={learner.passed ? 's-pass' : 's-fail'} />
            {t(learner.passed ? 'passed' : 'notyet')}
          </span>
          {learner.band && <Band tone={toneOfBand(module, learner.band)}>{learner.band}</Band>}
        </p>
        <p className="line">{learner.passed ? t('report.full') : t('needs', { list: learner.needs.join(', ') })}</p>
      </div>
      <Link className="btn plain wide" href={`/learner/${learner.id}`} data-testid="report-full-page">
        <Icon name="rows" />
        <span>{t('report.page')}</span>
        <Icon name="next" />
      </Link>
      <FixFirst module={module} learner={learner} />
      <Marks module={module} learner={learner} />
      <Checks module={module} learner={learner} />
      <nav className="report-links">
        <Link href={homeOf(site.host, learner)}>
          {learner.repo}
          <Icon name="out" />
        </Link>
        {learner.commit && (
          <Link href={linkTo(site.host, 'commit', learner.repo, learner.commit)}>
            {t('commit')} <code>{learner.commit.slice(0, 7)}</code>
            <Icon name="out" />
          </Link>
        )}
        <Link href={`/docs/report/${moduleKeyOf(learner.id)}/${learner.id}`}>
          {t('report.file')}
          <Icon name="file" />
        </Link>
      </nav>
    </div>
  )
}

interface ReportProps {
  module: Module
  list: Learner[]
  learner: Learner | undefined
  compare: Learner[] | null
  onOpen: (id: string) => void
  onClose: () => void
}

export function Report({ module, list, learner, compare, onOpen, onClose }: ReportProps) {
  const words = useWords()
  const { t } = words
  const box = useRef<HTMLElement>(null)
  const at = learner ? list.findIndex(one => one.id === learner.id) : -1
  const [before, after] = [compare ? undefined : list[at - 1], compare || at < 0 ? undefined : list[at + 1]]
  const shown = compare ? 'compare' : learner?.id
  useEffect(() => {
    box.current?.focus({ preventScroll: true })
    box.current?.querySelector('.report-body')?.scrollTo(0, 0)
  }, [shown])
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest('input, select, textarea, [role=listbox]')))
        return
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && before) onOpen(before.id)
      if (event.key === 'ArrowRight' && after) onOpen(after.id)
    }
    document.addEventListener('keydown', keys)
    return () => {
      document.removeEventListener('keydown', keys)
    }
  }, [before, after, onOpen, onClose])
  useBeside('report', !!learner || !!compare)
  if (!learner && !compare) return null
  return (
    <aside className="report" ref={box} tabIndex={-1} aria-label={t('report')}>
      <div className="report-bar">
        {!compare && (
          <>
            <Button
              look="quiet"
              icon="prev"
              aria-label={t('previous')}
              disabled={!before}
              data-testid="report-prev"
              onClick={() => {
                if (before) onOpen(before.id)
              }}
            />
            <span>{at >= 0 && t('place', { a: at + 1, b: list.length })}</span>
            <Button
              look="quiet"
              icon="next"
              aria-label={t('next')}
              disabled={!after}
              data-testid="report-next"
              onClick={() => {
                if (after) onOpen(after.id)
              }}
            />
          </>
        )}
        <div className="right">
          <ExportMenu
            label={t('export.this')}
            testid="report-export"
            paper={() => reportPaper(module, compare ?? (learner ? [learner] : []), words)}
          />
          <Button look="quiet" icon="close" aria-label={t('close')} data-testid="report-close" onClick={onClose} />
        </div>
      </div>
      <div className="report-body">
        <Safe key={shown} id="report" icon="file" title={learner?.name ?? t('compare')} look="part">
          {compare ? <Compare module={module} learners={compare} onOpen={onOpen} /> : learner && <One module={module} learner={learner} />}
        </Safe>
      </div>
    </aside>
  )
}
