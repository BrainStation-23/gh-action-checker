// A module's checks as columns, those who rose over the line and those who fell under it, and the picked one name by name.
import '@/styles/why.css'
import { use, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { ask } from '@/lib/api'
import { callout } from '@/lib/callout'
import type { Learner, Module, PastCheck, PastRow } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { itemIcon, nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Cause, Causes, Move, NoHistory, Step } from '@/modules/past/components/Move'
import { knownOf, stepOf, wayOf, type Known, type Way } from '@/modules/past/lib/causes'

const WAYS: readonly (readonly [way: Way, word: string])[] = [
  ['up', 'rose'],
  ['down', 'fell'],
  ['same', 'same'],
  ['new', 'new'],
]
/** What stands over the line, and what hangs under it. */
const HALVES: readonly (readonly Way[])[] = [['same', 'new', 'up'], ['down']]
/** The items that moved the most have their sign in the row; all of them are on the learner's page. */
const FEW = 3

const countOf = (check: PastCheck, way: Way) => check.learners.filter(row => wayOf(row) === way).length

function Columns({ checks, open, onOpen }: { checks: readonly PastCheck[]; open: string; onOpen: (id: string) => void }) {
  const { translate, when, digits } = useWords()
  const most = Math.max(1, ...checks.flatMap(check => [check.learners.length - countOf(check, 'down'), countOf(check, 'down')]))
  return (
    <div className="why-columns" role="group" aria-label={translate('why.pick')}>
      {[...checks].reverse().map(check => {
        const rows = WAYS.map(([way, word]) => ({ way, word, count: countOf(check, way) })).filter(({ count }) => count)
        const title = when(check.at)
        const said = rows.map(({ word, count }) => translate(`why.${word}`, { n: count })).join(' · ')
        return (
          <button
            key={check.id}
            type="button"
            aria-pressed={check.id === open}
            aria-label={`${title}: ${said}`}
            data-testid="why-column"
            {...callout({ title, note: said, icon: 'swap' })}
            onClick={() => {
              onOpen(check.id)
            }}
          >
            {HALVES.map(half => (
              <span key={half[0]}>
                {rows
                  .filter(({ way }) => half.includes(way))
                  .map(({ way, count }) => (
                    <i key={way} data-way={way} {...measured({ v: count / most })}>
                      {digits(count)}
                    </i>
                  ))}
              </span>
            ))}
            <small aria-hidden="true">{title}</small>
          </button>
        )
      })}
    </div>
  )
}

function Row({ row, learner, module }: { row: PastRow; learner: Learner | undefined; module: Module }) {
  const { site } = useWords()
  const name = learner?.name ?? row.learner
  const titles = new Map(module.scoring.items.map(item => [item.key, item.title]))
  return (
    <li>
      <Link href={`/learner/${row.learner}`} data-testid={`why-row-${row.learner}`}>
        <Avatar name={name} repo={learner?.repo ?? ''} size="sm" />
        <b className="why-who" data-tells="person">
          {nameParts(name).name}
        </b>
        <Move before={row.before} after={row.after} />
        <span className="why-tops">
          {row.items.slice(0, FEW).map(({ key, points }) => (
            <span key={key} {...callout({ title: titles.get(key) ?? key, icon: itemIcon(site, key) })}>
              <Icon name={itemIcon(site, key)} />
              <span className="sr">{titles.get(key) ?? key}</span>
              <Step step={points} />
            </span>
          ))}
        </span>
        <Causes causes={row.causes} bare />
      </Link>
    </li>
  )
}

function Check({ check, module }: { check: PastCheck; module: Module }) {
  const { translate, when } = useWords()
  const people = new Map(module.learners.map(one => [one.id, one]))
  const counted = new Map<Known, number>()
  for (const cause of check.learners.flatMap(row => knownOf(row.causes))) counted.set(cause, (counted.get(cause) ?? 0) + 1)
  const rows = [...check.learners].sort((one, two) => Math.abs(stepOf(two)) - Math.abs(stepOf(one)))
  return (
    <>
      <div className="why-check">
        <h3>{when(check.at)}</h3>
        <p>
          {WAYS.map(([way, word]) => [way, word, countOf(check, way)] as const)
            .filter(([, , count]) => count)
            .map(([way, word, count]) => (
              <span key={way} data-way={way}>
                {translate(`why.${word}`, { n: count })}
              </span>
            ))}
        </p>
        <span className="why-causes">
          {[...counted].map(([cause, count]) => (
            <Cause key={cause} cause={cause} count={count} />
          ))}
        </span>
        {check.run && (
          <a className="btn plain" href={check.run} target="_blank" rel="noreferrer" data-testid="why-run">
            <Icon name="play" />
            <span>{translate('why.run')}</span>
          </a>
        )}
      </div>
      <ul className="why-rows">
        {rows.map(row => (
          <Row key={row.learner} row={row} learner={people.get(row.learner)} module={module} />
        ))}
      </ul>
    </>
  )
}

export default function Checks({ module }: { module: Module }) {
  const { translate, lang } = useWords()
  const { state, modules } = use(ask('past', lang))
  const checks = modules[module.key] ?? []
  const [picked, setPicked] = useState('')
  const open = checks.find(check => check.id === picked) ?? checks[0]
  return (
    <Panel id="why" icon="swap" title={translate('why.group')} note={translate('why.group.text')} wide>
      {open ? (
        <>
          <Columns checks={checks} open={open.id} onOpen={setPicked} />
          <Check check={open} module={module} />
        </>
      ) : (
        <NoHistory failed={state === 'failed'} />
      )}
    </Panel>
  )
}
