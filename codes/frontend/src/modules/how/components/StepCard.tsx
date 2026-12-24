// What happens at the open stop: what comes in, who works on it, what goes out, and every part of the work in its order.
import { useEffect, useRef } from 'react'
import { Icon } from '@/components/ui/icon'
import { Gloss } from '@/components/ui/tip'
import { RuleLines } from '@/modules/how/components/RuleLines'
import { isSharedIn, marksIn, valuesOf } from '@/modules/how/parts'
import type { Tour } from '@/modules/how/tour'
import { calm } from '@/lib/dom'
import type { How, Rules, StopPart } from '@/lib/dto'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

/** So few parts all say what they do; only the open one adds its rules and tools. */
const FEW = 2

function Handover({ stop, marks }: { stop: How['stops'][string]; marks: number }) {
  const { translate } = useWords()
  const [icon, who] = stop.who
  return (
    <dl className="handover">
      <div>
        <dt>{translate('how.gets')}</dt>
        <dd>{stop.gets}</dd>
      </div>
      <Icon name="next" />
      <div className="who">
        <dt>{translate('how.who')}</dt>
        <dd>
          <Icon name={icon} />
          {who}
        </dd>
      </div>
      <Icon name="next" />
      <div>
        <dt>{translate('how.gives')}</dt>
        <dd>{marks ? translate('marks.n', { n: marks }) : stop.gives}</dd>
      </div>
    </dl>
  )
}

interface PartProps {
  part: StopPart
  statuses: Rules['statuses']
  index: number
  open: boolean
  done: boolean
  /** other parts have a share in the same marks */
  shared: boolean
  onOpen: () => void
}
function Part({ part, statuses, open, done, shared, index, onOpen }: PartProps) {
  const words = useWords()
  const { translate, say, num } = words
  const marks = marksIn(part)
  return (
    <li className={open ? 'tell open' : done ? 'tell done' : 'tell'}>
      <button type="button" aria-expanded={open} onClick={onOpen} data-testid={`how-part-${index + 1}`}>
        <span className="well">
          <Icon name={part.icon} />
        </span>
        <span className="name">{part.name}</span>
        {marks > 0 && (
          <b className="gives" data-tip={shared ? translate('how.shared') : undefined}>
            {shared && <i>≤</i>}
            {num(marks)}
          </b>
        )}
      </button>
      <div className="fold">
        <div>
          <p>
            <Gloss>{say(part.text, valuesOf(part, words))}</Gloss>
          </p>
          <RuleLines part={part} statuses={statuses} />
          <p className="with">
            {part.logos ? part.logos.map(logo => <Icon key={logo} name={logo} />) : null}
            <span>{part.by}</span>
            {part.run && <code>{part.run}</code>}
          </p>
          {part.reads && (
            <p className="reads">
              <Icon name="eye" />
              {part.reads.map(one => (
                <code key={one}>{one}</code>
              ))}
            </p>
          )}
          {part.href && (
            <Link className="see" href={part.href}>
              {translate('how.see')}
              <Icon name="next" />
            </Link>
          )}
        </div>
      </div>
    </li>
  )
}

export function StepCard({ how, tour, marks }: { how: How; tour: Tour; marks: number }) {
  const { translate, num, site } = useWords()
  const list = useRef<HTMLOListElement>(null)
  const { open, part, index, order } = tour
  const stop = how.stops[open]
  useEffect(() => {
    const [box, row] = [list.current, list.current?.children[part] as HTMLElement | undefined]
    if (box && row && box.scrollHeight > box.clientHeight)
      box.scrollTo({ top: row.offsetTop - box.clientHeight / 3, behavior: calm() ? 'auto' : 'smooth' })
  }, [open, part])
  if (!stop) return null
  const isShared = isSharedIn(how)
  return (
    <section className="step-card" aria-labelledby="step-title" aria-live={tour.playing ? 'off' : 'polite'}>
      <header>
        <span className="hue">
          <Icon name={site.flow.icons[open] ?? 'route'} />
        </span>
        <h2 id="step-title">{stop.title}</h2>
        <small>
          {translate('how.step', { at: num(index + 1), all: num(order.length) })}
          {stop.minutes && (
            <span>
              <Icon name="timer" />
              {translate('how.minutes', { n: stop.minutes })}
            </span>
          )}
        </small>
      </header>
      <Handover stop={stop} marks={marks} />
      <ol key={open} ref={list} className={stop.parts.length > FEW ? 'tells' : 'tells few'}>
        {stop.parts.map((one, place) => (
          <Part
            key={one.name}
            part={one}
            statuses={how.scoring.statuses}
            index={place}
            open={place === part}
            done={place < part}
            shared={isShared(one)}
            onOpen={() => {
              tour.tell(place)
            }}
          />
        ))}
      </ol>
    </section>
  )
}
