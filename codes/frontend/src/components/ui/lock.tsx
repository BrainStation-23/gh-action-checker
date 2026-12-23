// When the work locks and how long is left; afterwards since when, and what came too late. Nothing without a lock date.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import { useNow } from '@/lib/clock'
import type { Lock } from '@/lib/dto'
import { useWords } from '@/lib/words'

const MINUTE = 60_000
const DAY = 1440
const UNITS = [
  ['day', DAY],
  ['hour', 60],
  ['minute', 1],
] as const

interface ChipProps {
  lock: Lock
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
    </span>
  )
}

function Shut({ lock }: { lock: Lock }) {
  const { translate } = useWords()
  return <Chip lock={lock} state="shut" note={lock.later ? translate('lock.later', { n: lock.later }) : ''} />
}

function Open({ lock }: { lock: Lock }) {
  const { translate } = useWords()
  const minutes = Math.ceil((Date.parse(lock.at) - useNow()) / MINUTE)
  if (minutes <= 0) return <Shut lock={lock} />
  const [unit, size] = UNITS.find(([, length]) => minutes >= length) ?? UNITS[2]
  return <Chip lock={lock} state={minutes < DAY ? 'soon' : 'open'} note={translate(`lock.${unit}`, { n: Math.floor(minutes / size) })} />
}

export function LockChip({ lock }: { lock: Lock | undefined }) {
  if (!lock) return null
  return lock.passed ? <Shut lock={lock} /> : <Open lock={lock} />
}
