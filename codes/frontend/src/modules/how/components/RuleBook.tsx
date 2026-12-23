// Every stop of a run with every check it makes: what has to be true, what each result follows from, and its marks.
import { useDeferredValue, useMemo, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Empty } from '@/components/ui/feedback'
import { Icon, StatusIcon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { Gloss } from '@/components/ui/tip'
import type { How, Rules, Status, StopPart } from '@/lib/dto'
import { hasAll } from '@/lib/has-all'
import { warm } from '@/lib/warmth'
import { useWords, type Words } from '@/lib/words'
import { RuleLines } from '@/modules/how/components/RuleLines'
import { isSharedIn, marksAt, marksIn, valuesOf } from '@/modules/how/parts'

const RESULTS: readonly Status[] = ['pass', 'partial', 'fail', 'missing', 'na']
const WIDE = '(min-width: 861px)'

/** What each result is worth. */
function Worth({ rules }: { rules: Rules }) {
  const { translate } = useWords()
  return (
    <ul className="worth">
      {RESULTS.map(status => (
        <li key={status}>
          <StatusIcon status={status} />
          <b>{rules.statuses[status].title}</b>
          {translate(`how.worth.${status === 'partial' ? rules.partial : status}`)}
        </li>
      ))}
    </ul>
  )
}

interface CheckProps {
  part: StopPart
  statuses: Rules['statuses']
  shared: boolean
  /** the most marks one item has */
  most: number
}
function Check({ part, statuses, shared, most }: CheckProps) {
  const { translate, say, num } = useWords()
  const marks = marksIn(part)
  return (
    <li className="check">
      <span className="well">
        <Icon name={part.icon} />
      </span>
      <p className="called">
        <b>{part.name}</b>
        <small>{part.by}</small>
      </p>
      <p className="asks">
        <Gloss>{say(part.text, valuesOf(part))}</Gloss>
      </p>
      <RuleLines part={part} statuses={statuses} />
      {marks > 0 && (
        <b
          className={`worth-of ${warm(marks / most)}`}

          data-tip={shared ? translate('how.shared') : translate('marks.n', { n: marks })}
        >
          {shared && <i>≤</i>}
          {num(marks)}
        </b>
      )}
      {part.points.length > 0 && (
        <ul className="points">
          {part.points.map(point => (
            <li key={point.name}>
              <b>{point.name}</b>
              {say(point.text, valuesOf(part))}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** All that is written about a check. */
const textsOf = (part: StopPart, say: Words['say']) => {
  const values = valuesOf(part)
  return [part.name, part.by, say(part.text, values), ...part.points.flatMap(point => [point.name, say(point.text, values)])]
}

export function RuleBook({ how }: { how: How }) {
  const { translate, say, site } = useWords()
  const [find, setFind] = useState('')
  const wanted = useDeferredValue(find.trim())
  const { stages, icons } = site.flow
  const order = useMemo(() => stages.flat().filter(key => how.stops[key]?.parts.length), [stages, how])
  const marks = useMemo(() => marksAt(how, order), [how, order])
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(matchMedia(WIDE).matches ? order : order.filter(key => marks[key]).slice(0, 1)),
  )
  const isShared = isSharedIn(how)
  const most = Math.max(1, ...how.scoring.items.map(item => item.marks))
  const turn = (key: string) => {
    setOpen(all => (all.has(key) ? new Set([...all].filter(one => one !== key)) : new Set([...all, key])))
  }
  /* a stop that is found by its own name keeps all its checks */
  const book = order.flatMap((key, index) => {
    const stop = how.stops[key]
    if (!stop) return []
    const parts = hasAll(wanted, stop.title) ? stop.parts : stop.parts.filter(part => hasAll(wanted, ...textsOf(part, say)))
    return parts.length ? [{ key, index, stop, parts }] : []
  })
  const sizeOf = (list: readonly { parts: readonly StopPart[] }[]) => list.reduce((sum, { parts }) => sum + parts.length, 0)
  const all = sizeOf(order.flatMap(key => how.stops[key] ?? []))
  return (
    <Panel id="rules" icon="rule" title={translate('how.rules')} note={translate('how.rules.text')} wide>
      <div className="book-tools">
        <label className="field">
          <Icon name="search" />
          <input
            type="search"
            data-testid="how-rules-find"
            aria-label={translate('how.find')}
            placeholder={translate('how.find')}
            value={find}
            onChange={event => {
              setFind(event.target.value)
            }}
          />
        </label>
        <span className="count" role="status">
          <Rolling text={translate('how.found', { a: sizeOf(book), b: all })} />
        </span>
      </div>
      <Worth rules={how.scoring} />
      {!book.length && <Empty icon="search" title={translate('select.none')} />}
      <ol className="book">
        {book.map(({ key, index, stop, parts }) => {
          const isOpen = wanted !== '' || open.has(key)
          return (
            <li key={key} className={`${isOpen ? 'open' : ''} ${warm(index / Math.max(1, order.length - 1))}`}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`book-${key}`}
                  onClick={() => {
                    turn(key)
                  }}
                  data-testid={`how-rules-${key}`}
                >
                  <span className="hue">
                    <Icon name={icons[key] ?? 'route'} />
                  </span>
                  <span className="called">
                    {stop.title}
                    <small>
                      <span>{marks[key] ? translate('marks.n', { n: marks[key] }) : translate('how.steps', { n: stop.parts.length })}</span>
                      {stop.minutes !== null && <span>{translate('how.minutes', { n: stop.minutes })}</span>}
                    </small>
                  </span>
                  <Icon name="chevron" />
                </button>
              </h3>
              <div className="fold" id={`book-${key}`}>
                <ul>
                  {parts.map(part => (
                    <Check key={part.name} part={part} statuses={how.scoring.statuses} shared={isShared(part)} most={most} />
                  ))}
                </ul>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
