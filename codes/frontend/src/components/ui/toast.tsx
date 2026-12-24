// One word from the page about what was just done, at the foot of the window. One that refuses says why, and has a way on.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { Icon } from '@/components/ui/icon'
import { move } from '@/lib/moves'
import { announcer } from '@/lib/store'

export interface Notice {
  text: string
  note?: string
  icon?: string
  act?: { label: string; icon: string; run: () => void }
}
const [SHORT_MS, LONG_MS] = [4500, 8000]
const SILENT: Notice = { text: '' }
/** What it said last stays on it while it goes. `count` tells one word from the next that says the same. */
let shown = { notice: SILENT, on: false, count: 0 }
let timer = 0
const changes = announcer()
const leave = () => {
  window.clearTimeout(timer)
  shown = { ...shown, on: false }
  changes.tell()
}
const stay = ({ act }: Notice) => {
  window.clearTimeout(timer)
  timer = window.setTimeout(leave, act ? LONG_MS : SHORT_MS)
}
export function say(next: string | Notice): void {
  const notice = typeof next === 'string' ? { text: next } : next
  shown = { notice, on: true, count: shown.count + 1 }
  changes.tell()
  stay(notice)
}

export function Toast() {
  const { notice, on, count } = useSyncExternalStore(changes.watch, () => shown)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (count && box.current) move(box.current, 'arrive')
  }, [count])
  const hold = useCallback(() => {
    window.clearTimeout(timer)
  }, [])
  const goOn = () => {
    if (on) stay(notice)
  }
  const { text, note, icon, act } = notice
  return (
    <div
      ref={box}
      className={`toast ${on ? 'on' : ''} ${note ? 'full' : ''}`}
      role="status"
      onPointerEnter={hold}
      onPointerLeave={goOn}
      onFocus={hold}
      onBlur={goOn}
    >
      {icon && (
        <span className="toast-sign">
          <Icon name={icon} />
        </span>
      )}
      <p>
        {note ? <b>{text}</b> : text}
        {note && <small>{note}</small>}
      </p>
      {act && (
        <button
          type="button"
          className="btn"
          data-testid="toast-act"
          onClick={() => {
            leave()
            act.run()
          }}
        >
          <Icon name={act.icon} />
          <span>{act.label}</span>
        </button>
      )}
    </div>
  )
}
