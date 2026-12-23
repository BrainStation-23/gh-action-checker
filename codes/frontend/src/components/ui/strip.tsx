// What a track of choices needs under the liquid glass (lib/glass.ts), and a strip of links that wears it.
import { startTransition, useOptimistic, useState, type MouseEvent, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { useMiddle } from '@/lib/dom'
import { useGlass, type Glass } from '@/lib/glass'
import { go, isPlain, Link, pick } from '@/lib/router'

/** An icon with its lines in it once the glass is there: the glass draws no line that is only linked to. */
export function GlassIcon({ name, glass }: { name: string; glass: Glass | null }) {
  const drawn = glass?.lines(name)
  if (!drawn) return <Icon name={name} />
  return (
    <svg
      key={name}
      className="i"
      viewBox={drawn.getAttribute('viewBox') ?? '0 0 24 24'}
      aria-hidden="true"
      ref={svg => {
        svg?.replaceChildren(...Array.from(drawn.childNodes, node => document.importNode(node, true)))
      }}
    />
  )
}

/** What lies under the choice that is on, and becomes the lens when another one is picked. */
export const Drop = ({ glass, isOn }: { glass: Glass | null; isOn: boolean }) =>
  glass && isOn ? <i data-glass-highlight="" aria-hidden="true" /> : null

export interface Stop {
  key: string
  href: string
  icon: string
  text: ReactNode
  testid: string
  /** its name where a narrow window has room for the icon alone */
  name?: string
  onNear?: () => void
  /** its page opens as far down as this one is */
  keepScroll?: boolean
}

interface StripProps {
  label: string
  stops: readonly Stop[]
  here: string
  className?: string
  /** the drop goes to the link the pointer is on: for links that lead away, none of which stays open */
  follows?: boolean
}
/** Links side by side, one of which is open. */
export function Strip({ label, stops, here: kept, className = '', follows = false }: StripProps) {
  const [pointed, setPointed] = useState<string | null>(null)
  /* the strip answers the press at once; the page follows when it is ready */
  const [here, setHere] = useOptimistic(kept)
  const lit = pointed ?? here
  const open = (event: MouseEvent, { key, href, keepScroll }: Stop) => {
    if (!isPlain(event) || !href.startsWith('/')) return
    event.preventDefault()
    startTransition(() => {
      setHere(key)
      pick(() => {
        go(href, { keepScroll })
      })
    })
  }
  const track = useMiddle<HTMLElement>(here)
  const glass = useGlass(track, stops.length > 1)
  return (
    <nav
      className={`seg ${className}`}
      aria-label={label}
      ref={track}
      data-glass-host={glass ? '' : undefined}
      onPointerLeave={() => {
        setPointed(null)
      }}
    >
      {glass && <glass.Lens value={lit} orientation="horizontal" />}
      {stops.map(stop => {
        const { key, href, icon, text, testid, name, onNear } = stop
        return (
          <Link
            key={key}
            href={href}
            aria-current={key === here ? 'page' : undefined}
            aria-label={name}
            data-glass-option=""
            data-testid={testid}
            onPointerEnter={() => {
              onNear?.()
              if (follows) setPointed(key)
            }}
            onClick={event => {
              open(event, stop)
            }}
          >
            <Drop glass={glass} isOn={key === lit} />
            <GlassIcon name={icon} glass={glass} />
            {text}
          </Link>
        )
      })}
    </nav>
  )
}
