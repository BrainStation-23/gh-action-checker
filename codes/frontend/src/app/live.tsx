// The mark in the header that tells whether the page syncs by itself: a ring that runs down to the next look, or off.
import { useCallback, useState } from 'react'
import { LiveMenu, useLeft } from '@/app/live-menu'
import { useSync } from '@/app/sync'
import { Sweep, Turning } from '@/components/ui/doing'
import { useDismiss } from '@/lib/dom'
import { useTurn, type Turn } from '@/lib/pace'
import { useWords } from '@/lib/words'

/** The sign never changes place: the ring round it runs down while the page syncs by itself, and is bare when it does not. */
function Sign({ turn, busy }: { turn: Turn; busy: boolean }) {
  const left = useLeft(turn)
  const share = turn.on && !busy ? Math.min(1, left / turn.pace) : 0
  return (
    <span className="live-sign" aria-hidden="true">
      <svg viewBox="0 0 28 28">
        <circle cx="14" cy="14" r="12.5" pathLength="1" />
        <circle
          cx="14"
          cy="14"
          r="12.5"
          pathLength="1"
          className="left"
          strokeDashoffset={1 - share}
          data-none={share === 0 || undefined}
        />
      </svg>
      <Turning busy={busy} />
    </span>
  )
}

export function Live() {
  const { translate } = useWords()
  const turn = useTurn()
  const sync = useSync()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const state = translate(turn.on ? 'sync.on' : 'sync.off')
  return (
    <div className="live-box" ref={box}>
      <button
        type="button"
        className="live-mark"
        data-moving={turn.on || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${translate('look.what')}: ${state}`}
        data-testid="nav-live"
        onClick={() => {
          setOpen(!open)
        }}
      >
        <Sign turn={turn} busy={turn.reading || sync.state === 'busy'} />
        <span className="live-word">
          <span data-shown={turn.on || undefined}>{translate('sync.on')}</span>
          <span data-shown={!turn.on || undefined}>{translate('sync.off')}</span>
        </span>
      </button>
      {sync.state === 'busy' && <Sweep className="sync-line" />}
      {open && <LiveMenu turn={turn} sync={sync} />}
    </div>
  )
}
