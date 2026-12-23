// A number picked by two knobs on a line. The wave over it shows where the rows stand, in colour between the knobs. The
// hand moves the knobs by itself; the two inputs are there for the keyboard and for who listens to the page.
import '@/styles/range.css'
import { Fragment, useId, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { Icon } from '@/components/ui/icon'
import {
  boundsOf,
  ENDS,
  isOpen,
  moved,
  OPEN,
  placesOf,
  typedOver,
  valuesOf,
  waveOf,
  type Bounds,
  type End,
  type Places,
  type Step,
} from '@/lib/range'
import { measured } from '@/lib/measured'
import { warm, warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

interface RangeProps {
  label: string
  icon: string
  steps: readonly Step[]
  /** in how many parts a step can be split */
  parts?: number
  /** what stands behind the figures */
  unit?: string
  value: Bounds
  onPick: (value: Bounds) => void
  testid: string
}

/** The page is told once the hand rests this long, and at once when it lets go. */
const WAIT_MS = 110
/** a press this near to a knob takes it where it is, in px */
const GRIP = 16
const [SIZE, HEIGHT] = [10, 40]
const COLOURS = [0, 0.35, 0.65, 1]
/** what is asked for, on these steps: the same numbers have another place on new ones */
const keyOf = (steps: readonly Step[], { low, high }: Bounds) => [low, high, ...steps.map(([from, to]) => `${from}-${to}`)].join(':')

/** Where the knobs stand. They follow the hand at once, and the address when something else changes it. */
function usePlaces(steps: readonly Step[], value: Bounds, onPick: (value: Bounds) => void) {
  const asked = keyOf(steps, value)
  const [places, setPlaces] = useState(() => placesOf(steps, value))
  const [known, setKnown] = useState({ asked, sent: asked })
  const timer = useRef(0)
  if (asked !== known.asked) {
    setKnown({ asked, sent: asked })
    if (asked !== known.sent) setPlaces(placesOf(steps, value))
  }
  /* ahead of the page: a figure that is left by a press on the line has moved a knob before the page is drawn again */
  const newest = useRef(places)
  useLayoutEffect(() => {
    newest.current = places
  }, [places])
  const put = (next: Places, isDone: boolean) => {
    const tell = () => {
      const bounds = boundsOf(steps, next)
      setKnown(now => ({ ...now, sent: keyOf(steps, bounds) }))
      onPick(bounds)
    }
    newest.current = next
    setPlaces(next)
    window.clearTimeout(timer.current)
    if (isDone) tell()
    else timer.current = window.setTimeout(tell, WAIT_MS)
  }
  return [places, put, newest] as const
}

/** The hand on the line: it takes the nearer knob, by the point where it holds it. */
function useHand(newest: RefObject<Places>, last: number, notch: number, put: (places: Places, isDone: boolean) => void) {
  const [held, setHeld] = useState<End | null>(null)
  /* a knob that is pulled needs no ring around it; one that is moved by keys does */
  const [isByHand, setByHand] = useState(false)
  const grip = useRef(0)
  const start = useRef<Places>([0, last])
  /* a second finger does not take part in the pull of the first */
  const finger = useRef(0)
  const holds = ({ pointerId }: PointerEvent<HTMLElement>) => (pointerId === finger.current ? held : null)
  const placeAt = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
    const { left, width } = currentTarget.getBoundingClientRect()
    return { place: ((clientX - left) / width) * last, reach: (GRIP / width) * last }
  }
  const follow = (event: PointerEvent<HTMLElement>, end: End, isDone: boolean) => {
    const place = placeAt(event).place - grip.current
    put(moved(newest.current, end, Math.round(place / notch) * notch, last, notch), isDone)
  }
  return {
    held,
    isByHand,
    hand: {
      onKeyDown: () => {
        setByHand(false)
      },
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.button || held) return
        if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
        const { place, reach } = placeAt(event)
        const [low, high] = newest.current
        const end = Math.abs(place - low) < Math.abs(place - high) || place < low ? 'low' : 'high'
        const from = place - (end === 'low' ? low : high)
        grip.current = Math.abs(from) < reach ? from : 0
        start.current = newest.current
        finger.current = event.pointerId
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.querySelector<HTMLElement>(`input[data-end="${end}"]`)?.focus({ preventScroll: true })
        setHeld(end)
        setByHand(true)
        follow(event, end, false)
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const end = holds(event)
        if (end) follow(event, end, false)
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const end = holds(event)
        if (!end) return
        follow(event, end, true)
        setHeld(null)
      },
      /* the page took the hand over to scroll: nothing was picked */
      onPointerCancel: (event: PointerEvent<HTMLElement>) => {
        if (!holds(event)) return
        put(start.current, true)
        setHeld(null)
      },
      onLostPointerCapture: (event: PointerEvent<HTMLElement>) => {
        if (holds(event)) setHeld(null)
      },
    },
  }
}

function Wave({ steps, id }: { steps: readonly Step[]; id: string }) {
  const [crest, under] = waveOf(steps, SIZE, HEIGHT)
  return (
    <svg viewBox={`0 0 ${steps.length * SIZE} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      <linearGradient id={id} x1="0" x2={steps.length * SIZE} y1="0" y2="0" gradientUnits="userSpaceOnUse">
        {COLOURS.map(share => (
          <stop key={share} offset={share} className={warm(share)} />
        ))}
      </linearGradient>
      <path className="under" d={under} />
      <path className="crest" d={crest} />
    </svg>
  )
}

/** A figure that can be typed over. It counts once it is whole: with Enter, or when the hand leaves it. */
function Figure({
  label,
  text,
  isSet,
  onType,
  testid,
}: {
  label: string
  text: string
  isSet: boolean
  onType: (value: number) => void
  testid: string
}) {
  const { digits } = useWords()
  const [draft, setDraft] = useState<string | null>(null)
  const figures = digits('0123456789')
  const give = () => {
    const value = Number([...(draft ?? '').replaceAll(',', '')].map(one => (figures.includes(one) ? figures.indexOf(one) : one)).join(''))
    if (draft?.trim() && Number.isFinite(value)) onType(value)
    setDraft(null)
  }
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      maxLength={9}
      aria-label={label}
      data-set={isSet || undefined}
      data-testid={testid}
      {...measured({ long: (draft ?? text).length })}
      value={draft ?? text}
      onFocus={event => {
        event.target.select()
      }}
      onChange={event => {
        setDraft(event.target.value)
      }}
      onKeyDown={event => {
        if (event.key === 'Enter') give()
      }}
      onBlur={give}
    />
  )
}

export function Range({ label, icon, steps, parts = 1, unit = '', value, onPick, testid }: RangeProps) {
  const { translate, digits } = useWords()
  const id = useId()
  const notch = 1 / parts
  const last = steps.length
  const [places, put, newest] = usePlaces(steps, value, onPick)
  const { held, isByHand, hand } = useHand(newest, last, notch, put)
  const values = valuesOf(steps, places)
  const names = { low: translate('rep.min'), high: translate('rep.max') }
  const say = (index: number) => digits((values[index] ?? 0).toLocaleString('en'))
  const [from, until] = [places[0] / last, places[1] / last]
  const line = measured({ a: from, b: until, low: warmHue(from), high: warmHue(until) })
  return (
    <div className="range" data-held={held ?? undefined} data-testid={testid} {...line}>
      <div className="range-head">
        <span className="with-icon">
          <Icon name={icon} />
          {label}
        </span>
        <button
          type="button"
          className="range-open"
          aria-label={`${label}: ${translate('select.clear')}`}
          disabled={isOpen(value)}
          data-testid={`${testid}-clear`}
          onClick={() => {
            put(placesOf(steps, OPEN), true)
          }}
        >
          <Icon name="undo" />
        </button>
        {ENDS.map((end, index) => (
          <Fragment key={end}>
            {index > 0 && <span aria-hidden="true">–</span>}
            <Figure
              label={`${label}: ${names[end]}`}
              text={say(index)}
              isSet={value[end] !== null}
              testid={`${testid}-${end}`}
              onType={typed => {
                put(typedOver(steps, newest.current, end, typed), true)
              }}
            />
          </Fragment>
        ))}
        {unit && <span>{unit}</span>}
      </div>
      <div className="range-line" data-by-hand={isByHand || undefined} {...hand}>
        <div className="range-wave">
          <Wave steps={steps} id={`${id}-rest`} />
          <i />
        </div>
        <div className="range-wave lit" {...measured({ ramp: `url(#${id}-lit)` })}>
          <Wave steps={steps} id={`${id}-lit`} />
          <i />
        </div>
        {ENDS.map((end, index) => (
          <input
            key={end}
            type="range"
            data-end={end}
            min={0}
            max={last}
            step={notch}
            value={places[index]}
            aria-label={`${label}: ${names[end]}`}
            aria-valuetext={`${say(index)}${unit}`}
            onChange={event => {
              put(moved(places, end, Number(event.target.value), last, notch), false)
            }}
          />
        ))}
        {ENDS.map(end => (
          <i key={end} className="knob" data-end={end} />
        ))}
      </div>
    </div>
  )
}
