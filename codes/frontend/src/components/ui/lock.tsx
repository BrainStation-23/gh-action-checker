// When the work locks and how long is left; afterwards since when, and what came too late. Nothing without a lock date.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import { useNow } from '@/lib/clock'
import type { Lock, Module } from '@/lib/dto'
import { sumOf } from '@/lib/numbers'
import { useWords } from '@/lib/words'

const MINUTE = 60_000
const DAY = 1440
const UNITS = [
  ['day', DAY],
  ['hour', 60],
  ['minute', 1],
] as const

/** `apart`: how many of a module's learners have a date of their own */
type Shown = Lock & { apart?: number }
interface ChipProps {
  lock: Shown
  state: 'open' | 'soon' | 'shut'
  note: string
}
function Chip({ lock, state, note }: ChipProps) {
  const { translate, when, day } = useWords()
  const moment = when(lock.at)
  return (
    <span
      className={`lock glass ${state}`}
      tabIndex={0}
      aria-describedby="tip"
      {...callout({ title: day(lock.at, 'long'), note: translate('lock.text'), icon: 'f-lock' })}
    >
      <i className="rim" aria-hidden="true" />
      <Icon name="f-lock" />
      <b>{translate(state === 'shut' ? 'lock.since' : 'lock.at', { when: moment })}</b>
      {note && <small> {note}</small>}
      {!!lock.apart && <small> {translate('lock.apart', { n: lock.apart })}</small>}
    </span>
  )
}

function Shut({ lock }: { lock: Shown }) {
  const { translate } = useWords()
  return <Chip lock={lock} state="shut" note={lock.later ? translate('lock.later', { n: lock.later }) : ''} />
}

function Open({ lock }: { lock: Shown }) {
  const { translate } = useWords()
  const minutes = Math.ceil((Date.parse(lock.at) - useNow()) / MINUTE)
  if (minutes <= 0) return <Shut lock={lock} />
  const [unit, size] = UNITS.find(([, length]) => minutes >= length) ?? UNITS[2]
  return <Chip lock={lock} state={minutes < DAY ? 'soon' : 'open'} note={translate(`lock.${unit}`, { n: Math.floor(minutes / size) })} />
}

export function LockChip({ lock }: { lock: Shown | undefined }) {
  if (!lock) return null
  return lock.passed ? <Shut lock={lock} /> : <Open lock={lock} />
}

/** The lock of a module, with what came too late in all its repos and who has another date. */
export function ModuleLock({ module: { lock, learners } }: { module: Module }) {
  if (!lock) return null
  const later = sumOf(learners, learner => learner.lock?.later ?? 0)
  const apart = learners.filter(learner => learner.lock && learner.lock.at !== lock.at).length
  return <LockChip lock={{ ...lock, later, apart }} />
}
