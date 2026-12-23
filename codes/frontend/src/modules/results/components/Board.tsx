// The table of learners.
import { Fragment, ViewTransition, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { isJoined } from '@/lib/joined'
import { meanOf, bandTone, categoryOf, itemIcon, markOf, nameParts, projectShort, toneOf, toneOfBand, levelsOf } from '@/lib/results'
import { callout } from '@/lib/callout'
import { PAGE_ICON } from '@/lib/enums'
import { homeOf } from '@/lib/host'
import { go, Link } from '@/lib/router'
import type { Item, Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Band } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { Empty, Meter } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Logos } from '@/components/ui/logos'
import { Rolling } from '@/components/ui/rolling'
import { Segments } from '@/components/ui/segments'
import { cardOf } from '@/modules/results/lib/card'
import { type View } from '@/modules/results/lib/state'
import { pageOf, Tools } from '@/modules/results/components/BoardTools'

const PAGES = ['10', '25', '50', 'all'] as const
const LOGOS = 8
/** So few columns of marks share the room they have. */
const FEW = 4

function Tile({ module, learner, item }: { module: Module; learner: Learner; item: Item }) {
  const words = useWords()
  const mark = markOf(module, learner, item.key)
  const card = cardOf(module, item, mark, words)
  const says = [`${card.title}: ${card.note}`, card.value].filter(Boolean).join(', ')
  return (
    <span className={`tile ${mark.status}`} {...callout(card)}>
      <Icon name={`s-${mark.status}`} />
      {mark.earned > 0 && mark.earned < mark.marks && <b aria-hidden="true">{words.num(mark.earned)}</b>}
      <small aria-hidden="true">{item.title.replace(/([a-z])(?=[A-Z])/g, '$1\u200b')}</small>
      <span className="sr">{says}</span>
    </span>
  )
}

interface RowProps {
  module: Module
  learner: Learner
  open: boolean
  picked: boolean
  onOpen: (id: string) => void
  onPick: (ids: string[], on: boolean) => void
}

function Row({ module, learner, open, picked, onOpen, onPick }: RowProps) {
  const { t, num, site } = useWords()
  const { name, code } = nameParts(learner.name)
  const visit = (event: MouseEvent) => {
    if ((event.target instanceof Element && event.target.closest('a, button, label, input')) || String(getSelection())) return
    if (event.metaKey || event.ctrlKey) window.open(pageOf(learner), '_blank', 'noopener')
    else go(pageOf(learner))
  }
  return (
    <tr aria-current={open || undefined} className={picked ? 'picked' : ''} onClick={visit} data-testid={`results-row-${learner.id}`}>
      <td className="tick">
        <label>
          <input
            type="checkbox"
            checked={picked}
            aria-label={t('pick.one', { name })}
            data-testid={`results-pick-${learner.id}`}
            onChange={event => {
              onPick([learner.id], event.target.checked)
            }}
          />
        </label>
      </td>
      <td>
        <div className="who">
          <ViewTransition name={`face-${learner.id}`} share="face" default="none">
            <Avatar name={learner.name} repo={learner.repo} />
          </ViewTransition>
          <div>
            <Link href={pageOf(learner)} data-row-link data-testid={`results-open-${learner.id}`}>
              {name}
            </Link>
            <small>{[code, learner.level, projectShort(module, learner.project)].filter(Boolean).join(' · ')}</small>
            <Logos learner={learner} most={LOGOS} />
          </div>
        </div>
      </td>
      <td className="res">
        <span className={`chip ${learner.passed ? 'pass' : 'fail'}`}>
          <Icon name={learner.passed ? 's-pass' : 's-fail'} />
          {t(learner.passed ? 'passed' : 'notyet')}
        </span>
        {learner.band && <Band tone={toneOfBand(module, learner.band)}>{learner.band}</Band>}
        {!learner.passed && (
          <small data-tip={t('needs', { list: learner.needs.join(', ') })}>
            {t(isJoined(module) ? 'needs.modules' : 'needs.n', { n: learner.needs.length })}
            <span className="sr">{learner.needs.join(', ')}</span>
          </small>
        )}
      </td>
      {module.scoring.items.map(item => (
        <td key={item.key} className="chk">
          <Tile module={module} learner={learner} item={item} />
        </td>
      ))}
      <td className={`score ${bandTone(module, learner.band)}`}>
        <b>
          <Rolling text={num(learner.percent)} />
          <small>%</small>
        </b>
        <Meter share={learner.percent / 100} />
      </td>
      <td className="acts">
        <Button
          look="quiet"
          icon="results"
          aria-label={t('report.of', { name })}
          data-tip={t('report')}
          data-testid={`results-report-${learner.id}`}
          onClick={() => {
            onOpen(learner.id)
          }}
        />
        <Link
          className="btn quiet square"
          href={homeOf(site.host, learner)}
          aria-label={t('repo.of', { name })}
          data-tip={learner.repo}
          data-testid={`results-repo-${learner.id}`}
        >
          <Icon name="fork" />
        </Link>
      </td>
    </tr>
  )
}

function GroupRow({ level, list, span }: { level: string; list: Learner[]; span: number }) {
  const { t } = useWords()
  return (
    <tr className="group">
      <th scope="rowgroup" colSpan={span}>
        <Icon name="layers" />
        <b>{level || t('level.none')}</b>
        <Rolling text={t('group.line', { n: list.length, passed: list.filter(learner => learner.passed).length, mean: meanOf(list) })} />
      </th>
    </tr>
  )
}

interface BoardProps {
  module: Module
  view: View
  list: Learner[]
  picks: ReadonlySet<string>
  onOpen: (id: string) => void
  onPick: (ids: string[], on: boolean) => void
}

export function Board({ module, view, list, picks, onOpen, onPick }: BoardProps) {
  const { t, num, digits, site } = useWords()
  const [size, setSize] = useState('25')
  const [page, setPage] = useState(0)
  const body = useRef<HTMLTableSectionElement>(null)
  const each = size === 'all' ? Math.max(1, list.length) : Number(size)
  const pages = Math.ceil(list.length / each)
  const at = Math.min(page, Math.max(0, pages - 1))
  const rows = list.slice(at * each, (at + 1) * each)
  const all = list.length > 0 && list.every(learner => picks.has(learner.id))
  const { items } = module.scoring
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const links = [...(body.current?.querySelectorAll<HTMLElement>('[data-row-link]') ?? [])]
    const next = step && links[links.indexOf(document.activeElement as HTMLElement) + step]
    if (!next || !document.activeElement?.matches('[data-row-link]')) return
    event.preventDefault()
    next.focus()
  }
  return (
    <section className="board" id="learners" aria-label={t('learners')}>
      <Tools module={module} view={view} list={list} onOpen={onOpen} />
      {list.length === 0 ? (
        <Empty icon="search" title={t(module.learners.length ? 'empty.filter' : 'empty.module')} />
      ) : (
        <div className="board-scroll">
          <table data-few={items.length <= FEW || undefined}>
            <thead>
              <tr>
                <th className="tick">
                  <label>
                    <input
                      type="checkbox"
                      checked={all}
                      ref={box => {
                        if (box) box.indeterminate = !all && list.some(learner => picks.has(learner.id))
                      }}
                      aria-label={t('pick.all')}
                      data-testid="results-pick-all"
                      onChange={event => {
                        onPick(
                          list.map(learner => learner.id),
                          event.target.checked,
                        )
                      }}
                    />
                  </label>
                </th>
                <th scope="col">
                  <Icon name="people" />
                  {t('learner')}
                </th>
                <th scope="col">
                  <Icon name="passed" />
                  {t('result')}
                </th>
                {items.map(item => {
                  const kind = categoryOf(module, item.category)
                  return (
                    <th key={item.key} scope="col" className="chk" aria-sort={view.sort === item.key ? 'descending' : undefined}>
                      <button
                        type="button"
                        className={toneOf(kind.tone)}
                        data-tip={`${item.title}: ${kind.title}, ${t('marks.n', { n: item.marks })}`}
                        data-testid={`results-sort-${item.key}`}
                        onClick={() => {
                          view.set({ sort: view.sort === item.key ? null : item.key })
                        }}
                      >
                        <Icon name={itemIcon(site, item.key)} />
                        <span>{item.title}</span>
                        <small>{num(item.marks)}</small>
                      </button>
                    </th>
                  )
                })}
                <th scope="col" className="score">
                  <Icon name="star" />
                  {t('marks')}
                </th>
                <th className="acts">
                  <span className="sr">{t('report')}</span>
                </th>
              </tr>
            </thead>
            <tbody ref={body} onKeyDown={keys}>
              {rows.map((learner, index) => (
                <Fragment key={learner.id}>
                  {view.group && levelsOf(module).length > 0 && learner.level !== rows[index - 1]?.level && (
                    <GroupRow level={learner.level} list={list.filter(one => one.level === learner.level)} span={items.length + 5} />
                  )}
                  <ViewTransition update="row" default="none">
                    <Row
                      module={module}
                      learner={learner}
                      open={view.open === learner.id}
                      picked={picks.has(learner.id)}
                      onOpen={onOpen}
                      onPick={onPick}
                    />
                  </ViewTransition>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > Number(PAGES[0]) && (
        <footer className="pager">
          <Segments
            label={t('page.size')}
            testid="results-size"
            value={size}
            onPick={next => {
              setSize(next)
              setPage(0)
            }}
            options={PAGES.map(value => ({
              value,
              label: value === 'all' ? t('show.all') : digits(value),
              icon: value === 'all' ? 'all' : PAGE_ICON[value],
            }))}
          />
          {pages > 1 && (
            <>
              <Button
                icon="prev"
                aria-label={t('previous')}
                disabled={at === 0}
                data-testid="results-page-previous"
                onClick={() => {
                  setPage(at - 1)
                }}
              />
              <span>
                <Rolling text={t('page.of', { page: at + 1, of: pages })} />
              </span>
              <Button
                icon="next"
                aria-label={t('next')}
                disabled={at === pages - 1}
                data-testid="results-page-next"
                onClick={() => {
                  setPage(at + 1)
                }}
              />
            </>
          )}
        </footer>
      )}
    </section>
  )
}
