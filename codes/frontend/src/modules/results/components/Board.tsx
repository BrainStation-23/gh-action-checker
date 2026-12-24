// The table of learners.
import { Fragment, ViewTransition, use, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { ask } from '@/lib/api'
import { elsewhere, isJoined } from '@/lib/joined'
import { measured } from '@/lib/measured'
import {
  meanOf,
  bandTone,
  categoryOf,
  itemIcon,
  markOf,
  nameParts,
  projectName,
  shortOf,
  toneOf,
  toneOfBand,
  levelsOf,
} from '@/lib/results'
import { callout } from '@/lib/callout'
import { PAGE_ICON } from '@/lib/enums'
import { dressed, go, Link, queryNow, withQuery } from '@/lib/router'
import type { Item, Learner, Module } from '@/lib/dto'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { AiMarks } from '@/components/ui/ai-marks'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Band } from '@/components/ui/band'
import { WorkTags } from '@/components/ui/work-tags'
import { Button } from '@/components/ui/button'
import { Empty, Meter } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Logos } from '@/components/ui/logos'
import { RepoLink } from '@/components/ui/repo-link'
import { Rolling } from '@/components/ui/rolling'
import { Segments } from '@/components/ui/segments'
import { LastCheck } from '@/modules/results/components/LastCheck'
import { cardOf } from '@/modules/results/lib/card'
import { type View } from '@/modules/results/lib/state'
import { pageOf, Tools } from '@/modules/results/components/BoardTools'

const PAGES = ['10', '25', '50', 'all'] as const
/** one line of them */
const LOGOS = 4
/** So few columns of marks share the room they have. */
const FEW = 4

/** Where all modules are one, a tile is a whole result: the project and the branch it is for. */
function useWork(module: Module, learner: Learner, key: string) {
  const words = useWords()
  const { translate, lang } = words
  const { modules } = use(ask('results', lang))
  const turn = isJoined(module) ? elsewhere(modules, learner).find(one => one.module.key === key) : undefined
  if (!turn) return []
  return [
    { label: translate('place.project'), value: projectName(words, turn.module, turn.learner.project) },
    { label: translate('place.branch'), value: turn.learner.branch },
  ].filter(row => row.value)
}

function Tile({ module, learner, item }: { module: Module; learner: Learner; item: Item }) {
  const words = useWords()
  const mark = markOf(module, learner, item.key)
  const card = { ...cardOf(module, item, mark, words), rows: useWork(module, learner, item.key) }
  const part = mark.earned > 0 && mark.earned < mark.marks
  const says = [`${card.title}: ${card.note}`, card.value].filter(Boolean).join(', ')
  return (
    <span className={`tile ${mark.status}`} {...callout(card)}>
      <Icon name={`s-${mark.status}`} />
      {part && <b aria-hidden="true">{words.num(mark.earned)}</b>}
      {part && <i className="level" {...measured({ v: mark.earned / mark.marks })} />}
      <small aria-hidden="true">{shortOf(words, item)}</small>
      <span className="sr">{says}</span>
    </span>
  )
}

/** The answer first: how much, whether it is enough, and what is left to do. */
function Standing({ module, learner }: { module: Module; learner: Learner }) {
  const { translate, num } = useWords()
  return (
    <td className={`score ${bandTone(module, learner.band)}`}>
      <div className="score-line">
        <b>
          <Rolling text={num(learner.percent)} />
          <small>%</small>
        </b>
        <span className={`chip ${learner.passed ? 'pass' : 'fail'}`}>
          <Icon name={learner.passed ? 's-pass' : 's-fail'} />
          {translate(learner.passed ? 'passed' : 'notyet')}
        </span>
      </div>
      <Meter share={learner.percent / 100} />
      <div className="score-line under">
        {learner.band && <Band tone={toneOfBand(module, learner.band)}>{learner.band}</Band>}
        {!learner.passed && (
          <small data-tip={translate('needs', { list: learner.needs.join(', ') })}>
            {translate(isJoined(module) ? 'needs.modules' : 'needs.n', { n: learner.needs.length })}
            <span className="sr">{learner.needs.join(', ')}</span>
          </small>
        )}
      </div>
    </td>
  )
}

interface RowProps {
  module: Module
  learner: Learner
  open: boolean
  picked: boolean
  /** the same list with only this project or branch in it */
  onlyWith: (filter: Record<string, string>) => string
  onOpen: (id: string) => void
  onPick: (ids: string[], on: boolean) => void
}

function Row({ module, learner, open, picked, onlyWith, onOpen, onPick }: RowProps) {
  const { translate } = useWords()
  const { name, code } = nameParts(learner.name)
  const visit = (event: MouseEvent) => {
    if ((event.target instanceof Element && event.target.closest('a, button, label, input')) || String(getSelection())) return
    if (event.metaKey || event.ctrlKey) window.open(dressed(pageOf(learner)), '_blank', 'noopener')
    else go(pageOf(learner))
  }
  return (
    <tr
      data-row={learner.id}
      aria-current={open || undefined}
      className={picked ? 'picked' : ''}
      onClick={visit}
      data-testid={`results-row-${learner.id}`}
    >
      <td className="tick">
        <label>
          <input
            type="checkbox"
            checked={picked}
            aria-label={translate('pick.one', { name })}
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
            {code && <small>{code}</small>}
            {isJoined(module) ? (
              <span className="work-tags">
                <small>{learner.project}</small>
                <RepoLink learner={learner} from="results" bare />
              </span>
            ) : (
              <WorkTags learner={learner} from="results" linkTo={onlyWith} repo>
                {learner.level && <small>{learner.level}</small>}
              </WorkTags>
            )}
          </div>
        </div>
      </td>
      <Standing module={module} learner={learner} />
      <td className="checked">
        <LastCheck learner={learner} href={`${pageOf(learner)}?tab=commits&commit=${learner.commit}`} />
      </td>
      <td className="tech">
        <Logos learner={learner} most={LOGOS} />
        <AiMarks module={module} learner={learner} />
      </td>
      {module.scoring.items.map(item => (
        <td key={item.key} className="chk">
          <Tile module={module} learner={learner} item={item} />
        </td>
      ))}
      <td className="acts">
        <Button
          look="quiet"
          icon="results"
          aria-label={translate('report.of', { name })}
          data-tip={translate('report')}
          data-testid={`results-report-${learner.id}`}
          onClick={() => {
            onOpen(learner.id)
          }}
        />
      </td>
    </tr>
  )
}

function GroupRow({ level, list, span }: { level: string; list: Learner[]; span: number }) {
  const { translate } = useWords()
  return (
    <tr className="group">
      <th scope="rowgroup" colSpan={span}>
        <Icon name="layers" />
        <b>{level || translate('level.none')}</b>
        <AvatarStack people={list} title={level || translate('level.none')} />
        <Rolling
          text={translate('group.line', { n: list.length, passed: list.filter(learner => learner.passed).length, mean: meanOf(list) })}
        />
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
  const words = useWords()
  const { translate, num, digits, site } = words
  const [size, setSize] = useState('25')
  const [page, setPage] = useState(0)
  const each = size === 'all' ? Math.max(1, list.length) : Number(size)
  const pages = Math.ceil(list.length / each)
  const index = Math.min(page, Math.max(0, pages - 1))
  const rows = list.slice(index * each, (index + 1) * each)
  const all = list.length > 0 && list.every(learner => picks.has(learner.id))
  const { items } = module.scoring
  const body = useShuffle<HTMLTableSectionElement>(rows.map(learner => learner.id).join())
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const links = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-row-link]')]
    const next = step && links[links.indexOf(document.activeElement as HTMLElement) + step]
    if (!next || !document.activeElement?.matches('[data-row-link]')) return
    event.preventDefault()
    next.focus()
  }
  return (
    <section className="board" id="learners" aria-label={translate('learners')}>
      <Tools module={module} view={view} list={list} onOpen={onOpen} />
      {list.length === 0 ? (
        <Empty icon="search" title={translate(module.learners.length ? 'empty.filter' : 'empty.module')} />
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
                      aria-label={translate('pick.all')}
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
                  {translate('learner')}
                </th>
                <th scope="col" className="score">
                  <Icon name="passed" />
                  {translate('result')}
                </th>
                <th scope="col" className="checked">
                  <Icon name="commit" />
                  {translate('check.last')}
                </th>
                <th scope="col" className="tech">
                  <Icon name="cube" />
                  {translate('tech.title')}
                </th>
                {items.map(item => {
                  const kind = categoryOf(module, item.category)
                  return (
                    <th key={item.key} scope="col" className="chk" aria-sort={view.sort === item.key ? 'descending' : undefined}>
                      <button
                        type="button"
                        className={toneOf(kind.tone)}
                        data-tip={`${item.title}: ${kind.title}, ${translate('marks.n', { n: item.marks })}`}
                        data-testid={`results-sort-${item.key}`}
                        onClick={() => {
                          view.set({ sort: queryNow().get('sort') === item.key ? null : item.key })
                        }}
                      >
                        <Icon name={itemIcon(site, item.key)} />
                        <span>{shortOf(words, item)}</span>
                        <small>{num(item.marks)}</small>
                      </button>
                    </th>
                  )
                })}
                <th className="acts">
                  <span className="sr">{translate('report')}</span>
                </th>
              </tr>
            </thead>
            <tbody ref={body} onKeyDown={keys}>
              {rows.map((learner, index) => (
                <Fragment key={learner.id}>
                  {view.group && levelsOf(module).length > 0 && learner.level !== rows[index - 1]?.level && (
                    <GroupRow level={learner.level} list={list.filter(one => one.level === learner.level)} span={items.length + 6} />
                  )}
                  <Row
                    module={module}
                    learner={learner}
                    open={view.open === learner.id}
                    picked={picks.has(learner.id)}
                    onlyWith={filter => withQuery('/results', view.query, filter)}
                    onOpen={onOpen}
                    onPick={onPick}
                  />
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > Number(PAGES[0]) && (
        <footer className="pager">
          <Segments
            label={translate('page.size')}
            testid="results-size"
            value={size}
            onPick={next => {
              setSize(next)
              setPage(0)
            }}
            options={PAGES.map(value => ({
              value,
              label: value === 'all' ? translate('show.all') : digits(value),
              icon: value === 'all' ? 'all' : PAGE_ICON[value],
            }))}
          />
          {pages > 1 && (
            <>
              <Button
                icon="prev"
                aria-label={translate('previous')}
                disabled={index === 0}
                data-testid="results-page-previous"
                onClick={() => {
                  setPage(index - 1)
                }}
              />
              <span>
                <Rolling text={translate('page.of', { page: index + 1, of: pages })} />
              </span>
              <Button
                icon="next"
                aria-label={translate('next')}
                disabled={index === pages - 1}
                data-testid="results-page-next"
                onClick={() => {
                  setPage(index + 1)
                }}
              />
            </>
          )}
        </footer>
      )}
    </section>
  )
}
