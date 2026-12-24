// A liquid-glass bubble whose tail touches what it names.
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Icon } from '@/components/ui/icon'
import { bubblePath, standOf, tailPath, type Edges } from '@/lib/bubble'
import type { Callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
import { raise } from '@/lib/over'

/* Glass and shadow are the box's own; only the thin tail is drawn. Nothing is a picture that has to load first. */
function draw(bubble: HTMLElement, mark: Edges): void {
  const box = { width: bubble.offsetWidth, height: bubble.offsetHeight }
  const stand = standOf(box, mark, { width: document.documentElement.clientWidth, height: innerHeight })
  const outline = bubblePath(box, stand)
  bubble.style.translate = `${stand.left}px ${stand.top}px`
  bubble.style.setProperty('--from', `${stand.tail}px ${stand.below ? '-10px' : 'calc(100% + 10px)'}`)
  if (bubble.dataset.outline === outline) return
  bubble.dataset.outline = outline
  for (const path of bubble.querySelectorAll('.callout-rim path')) path.setAttribute('d', outline)
  bubble.querySelector('.callout-rim .tail')?.setAttribute('d', tailPath(box, stand))
}

export type Placer = (mark: Edges) => void
interface BubbleProps {
  mark: Edges
  open: boolean
  /** another one was open: this one is there at once, without its entrance */
  follows: boolean
  /** it speaks of one person (lib/veil.ts) */
  own: boolean
  /** what the numbers of its mark count, when that can be hidden */
  counts: string | undefined
  placer: RefObject<Placer | null>
  children: ReactNode
}
export function Bubble({ mark, open, follows, own, counts, placer, children }: BubbleProps) {
  const bubble = useRef<HTMLDivElement>(null)
  /* shown last, it stands highest in the top layer: over a list that is open too */
  useLayoutEffect(() => {
    if (open && bubble.current) raise(bubble.current)
  }, [open])
  useLayoutEffect(() => {
    const node = bubble.current
    if (!node) return
    draw(node, mark)
    placer.current = next => {
      draw(node, next)
    }
  })
  return (
    <div
      ref={bubble}
      id="tip"
      role="tooltip"
      className="callout"
      data-open={open}
      data-follows={follows}
      data-own={own ? '' : undefined}
      data-counts={counts}
    >
      <div className="callout-pop">
        <span className="callout-frost" aria-hidden="true" />
        <svg className="callout-rim" aria-hidden="true">
          <linearGradient id="callout-light" x1="0" y1="0" x2="0.55" y2="1">
            <stop offset="0" className="hi" />
            <stop offset="0.35" className="mid" />
            <stop offset="0.65" className="low" />
            <stop offset="1" className="mid" />
          </linearGradient>
          <path className="tail" />
          <path className="edge" />
          <path stroke="url(#callout-light)" />
        </svg>
        <div className="callout-body">{children}</div>
      </div>
    </div>
  )
}

export function CalloutBody({ card, hue }: { card: Callout; hue: string }) {
  const { title, value, about, note, icon, tone = '', share, rows = [], lines = [], marks = [], titleTells, noteTells } = card
  return (
    <div className={`${tone} ${hue}`}>
      <p className="callout-head">
        {icon ? <Icon name={icon} className={tone ? 'st' : ''} now /> : hue && <i />}
        <b data-tells={titleTells}>{title}</b>
        {value && <span className="figure">{value}</span>}
      </p>
      {about && <p className="callout-note">{about}</p>}
      {note && (
        <p className="callout-note" data-tells={noteTells}>
          {note}
        </p>
      )}
      {marks.length > 0 && (
        <ul className="callout-marks">
          {marks.map(mark => (
            <li key={mark.name}>
              <Icon name={mark.icon} now />
              {mark.name}
            </li>
          ))}
        </ul>
      )}
      {lines.map(line => (
        <p key={line.label} className="callout-note callout-line">
          <b>{line.label}</b> {line.text}
        </p>
      ))}
      {share !== undefined && (
        <span className="meter" aria-hidden="true">
          <i {...measured({ v: Math.min(1, share) })} />
        </span>
      )}
      {rows.length > 0 && (
        <ul>
          {rows.map(row => (
            <li key={row.label}>
              {row.hue && <i className={row.hue} />}
              <span>{row.label}</span>
              <b data-tells={row.tells}>{row.value}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
