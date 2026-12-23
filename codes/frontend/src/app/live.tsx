// The mark in the header that tells whether the page syncs by itself: a ring that runs down to the next look, or off.
import { useCallback, useState } from 'react'
import { LiveMenu, useLeft } from '@/app/live-menu'
import { useSync } from '@/app/sync'
import { Icon } from '@/components/ui/icon'
import { useDismiss } from '@/lib/dom'
import { useTurn, type Turn } from '@/lib/pace'
import { useWords } from '@/lib/words'

function Ring({ turn }: { turn: Turn }) {
  const left = useLeft(turn)
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8" pathLength="1" />
      <circle cx="10" cy="10" r="8" pathLength="1" className="left" strokeDashoffset={1 - Math.min(1, left / turn.pace)} />
    </svg>
  )
}

function Sign({ turn, busy }: { turn: Turn; busy: boolean }) {
  if (busy) return <Icon name="sync" className="turns" />
  return turn.on ? <Ring turn={turn} /> : <Icon name="sync" />
}

export function Live() {
  const { t } = useWords()
  const turn = useTurn()
  const sync = useSync()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const state = t(turn.on ? 'sync.on' : 'sync.off')
  return (
    <div className="live-box" ref={box}>
      <button
        type="button"
        className="live-mark"
        data-moving={turn.on || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t('look.what')}: ${state}`}
        data-testid="nav-live"
        onClick={() => {
          setOpen(!open)
        }}
      >
        <Sign turn={turn} busy={turn.reading || sync.state === 'busy'} />
        <span>{state}</span>
      </button>
      {sync.state === 'busy' && <div className="sync-line" aria-hidden="true" />}
      {open && <LiveMenu turn={turn} sync={sync} />}
    </div>
  )
}
