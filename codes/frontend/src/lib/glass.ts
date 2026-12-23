// The liquid glass of a tab control (vendor/liquid-glass). It is big, so it comes once a pointer is near one, and what
// is here before that is the plain thumb of styles/base.css.
import { useEffect, useState, type ComponentType, type RefObject } from 'react'
import spriteUrl from '@/sprite.svg?url'
import { calm } from '@/lib/dom'

export interface Glass {
  Lens: ComponentType<{ value: string; orientation: 'horizontal' }>
  /** The lines of an icon by name: the lens takes a picture of the tabs, and a picture cannot follow a link to them. */
  lines: (name: string) => Element | null
}

async function load(): Promise<Glass | null> {
  const [{ GlassLens }, { getGlassEngine, SPRINGS, LIGHT, GLOW_BRIEF }, sprite] = await Promise.all([
    import('@/vendor/liquid-glass/glass-lens'),
    import('@/vendor/liquid-glass/engine'),
    fetch(spriteUrl).then(answer => answer.text()),
  ])
  /* a browser without WebGL 2 keeps the plain thumb */
  if (!getGlassEngine()) return null
  /* The kit's own times are for a showpiece: a lens took over a second to come to rest. A tab is pressed all day. */
  Object.assign(SPRINGS.slide, { omega: 34, zeta: 0.88 })
  Object.assign(SPRINGS.press, { omega: 38, zeta: 0.85 })
  Object.assign(LIGHT, { rise: 0.08, fade: 0.1 })
  Object.assign(GLOW_BRIEF, { hold: 0.01, fadeSpeed: 42, spreadSpeed: 34 })
  const drawn = new DOMParser().parseFromString(sprite, 'image/svg+xml')
  return { Lens: GlassLens, lines: name => drawn.getElementById(name) }
}
let coming: Promise<Glass | null> | undefined
const bring = () => (coming ??= load().catch(() => null))
/* The first move of a mouse anywhere brings it, so the first tab that is pressed has it too. */
window.addEventListener(
  'pointermove',
  ({ pointerType }) => {
    if (pointerType === 'mouse' && !calm()) void bring()
  },
  { once: true, passive: true },
)

/** The glass for this track, once it is there. A track that scrolls has none: it would be cut off at the edges. */
export function useGlass(track: RefObject<HTMLElement | null>, wanted: boolean): Glass | null {
  const [glass, setGlass] = useState<Glass | null>(null)
  const [fits, setFits] = useState(true)
  useEffect(() => {
    const node = track.current
    if (!node || !wanted) return
    let isHere = true
    const near = () => {
      if (calm()) return
      void bring().then(one => {
        if (isHere) setGlass(one)
      })
    }
    const size = new ResizeObserver(() => {
      setFits(node.scrollWidth <= node.clientWidth)
    })
    size.observe(node)
    node.addEventListener('pointerenter', near, { once: true })
    return () => {
      isHere = false
      size.disconnect()
      node.removeEventListener('pointerenter', near)
    }
  }, [track, wanted])
  return wanted && fits ? glass : null
}
