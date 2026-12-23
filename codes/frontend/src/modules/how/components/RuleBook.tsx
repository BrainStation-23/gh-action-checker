// Every stop of a run with every check it makes: what has to be true, what each result follows from, and its marks.
import { useMemo, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Icon, StatusIcon } from '@/components/ui/icon'
import { Gloss } from '@/components/ui/tip'
import type { How, Rules, Status, StopPart } from '@/lib/dto'
import { warm } from '@/lib/warmth'
import { useWords } from '@/lib/words'
import { RuleLines } from '@/modules/how/components/RuleLines'
import { isSharedIn, marksAt, marksIn, valuesOf } from '@/modules/how/parts'

const RESULTS: readonly Status[] = ['pass', 'partial', 'fail', 'missing', 'na']
const WIDE = '(min-width: 861px)'

/** What each result is worth. */
function Worth({ rules }: { rules: Rules }) {
  const { t } = useWords()
  return (
    <ul className="worth">
      {RESULTS.map(status => (
        <li key={status}>
          <StatusIcon status={status} />
          <b>{rules.statuses[status].title}</b>
          {t(`how.worth.${status === 'partial' ? rules.partial : status}`)}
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
  const { t, say, num } = useWords()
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
        <b className="worth-of" style={{ '--b': warm(marks / most) }} data-tip={shared ? t('how.shared') : t('marks.n', { n: marks })}>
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

export function RuleBook({ how }: { how: How }) {
  const { t, site } = useWords()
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
  return (
    <Panel id="rules" icon="rule" title={t('how.rules')} note={t('how.rules.text')} wide>
      <Worth rules={how.scoring} />
      <ol className="book">
        {order.map((key, at) => {
          const stop = how.stops[key]
          if (!stop) return null
          return (
            <li key={key} className={open.has(key) ? 'open' : undefined} style={{ '--b': warm(at / Math.max(1, order.length - 1)) }}>
              <h3>
                <button
                  type="button"
                  aria-expanded={open.has(key)}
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
                      <span>{marks[key] ? t('marks.n', { n: marks[key] }) : t('how.steps', { n: stop.parts.length })}</span>
                      {stop.minutes !== null && <span>{t('how.minutes', { n: stop.minutes })}</span>}
                    </small>
                  </span>
                  <Icon name="chevron" />
                </button>
              </h3>
              <div className="fold" id={`book-${key}`}>
                <ul>
                  {stop.parts.map(part => (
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
