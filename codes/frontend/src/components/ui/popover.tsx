// A button and the pane that opens from it.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { useDismiss } from '@/lib/dom'
import { standOver } from '@/lib/over'

interface Props {
  label: string
  icon: string
  testid: string
  /** the pane holds a choice that is in force */
  set: boolean
  /** what the choice is, in place of the label */
  text?: string
  /** its sign alone, where a bar has no room for a word: the label is a callout */
  bare?: boolean
  className?: string
  children: (close: () => void) => ReactNode
}

/** A finger's click comes this long after it is lifted, at most. */
const CLICK_MS = 300
const LIFTED = ['pointerup', 'pointercancel'] as const

/** From a press while the pane is open until its click is over. */
function usePressed(open: boolean): boolean {
  const [pressed, setPressed] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    if (!open) return
    const lift = () => {
      for (const name of LIFTED) window.removeEventListener(name, lift)
      timer.current = window.setTimeout(() => {
        setPressed(false)
      }, CLICK_MS)
    }
    const press = () => {
      window.clearTimeout(timer.current)
      setPressed(true)
      for (const name of LIFTED) window.addEventListener(name, lift)
    }
    /* before the press closes the pane and this listener with it */
    document.addEventListener('pointerdown', press, true)
    return () => {
      document.removeEventListener('pointerdown', press, true)
    }
  }, [open])
  return pressed
}

export function Popover({ label, icon, testid, set, text, bare = false, className = '', children }: Props) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const pressed = usePressed(open)
  const done = () => {
    close()
    box.current?.querySelector('button')?.focus({ preventScroll: true })
  }
  return (
    <div className="select" ref={box}>
      <button
        type="button"
        className={`btn plain ${set ? 'set' : ''} ${bare ? 'bare' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={text ? `${label}: ${text}` : label}
        data-tip={bare && !open ? [label, text].filter(Boolean).join(': ') : undefined}
        data-testid={testid}
        onClick={() => {
          setOpen(!open)
        }}
      >
        <Icon name={icon} />
        {/* the button grows only after the click: its neighbour would move from under the pointer */}
        {!bare && <span>{open || pressed ? label : (text ?? label)}</span>}
        {!bare && <Icon name="chevron" className="caret" />}
      </button>
      {open && (
        <div ref={standOver} className={`menu-box ${className}`} role="dialog" aria-label={label}>
          {children(done)}
        </div>
      )}
    </div>
  )
}
