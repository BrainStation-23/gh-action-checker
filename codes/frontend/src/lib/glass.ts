// The liquid glass of a tab control (vendor/liquid-glass). It is big, so it comes once a pointer is near one, and what
// is here before that is the plain thumb of styles/base.css.
import { useEffect, useState, type ComponentType, type RefObject } from 'react'
import spriteUrl from '@/sprite.svg?url'
import { calm } from '@/lib/dom'

export interface Glass {
  Lens: ComponentType<{ value: string; orientation: 'horizontal' }>
}

async function load(): Promise<Glass | null> {
  const [{ GlassLens, LINES }, { getGlassEngine, SPRINGS, LIGHT, GLOW_BRIEF }, sprite] = await Promise.all([
    import('@/vendor/liquid-glass/glass-lens'),
    import('@/vendor/liquid-glass/engine'),
    fetch(spriteUrl).then(answer => answer.text()),
  ])
  /* a browser without WebGL 2 keeps the plain thumb */
  if (!getGlassEngine()) return null
  /* The kit's own times are for a showpiece, over a second to come to rest, and a tab is pressed all day. The front of the
     lens leads and its end follows, so it is never in one place on one frame and beside it on the next. */
  Object.assign(SPRINGS.slide, { omega: 46, zeta: 0.92 })
  Object.assign(SPRINGS.tail, { omega: 38, zeta: 1 })
  Object.assign(SPRINGS.land, { omega: 80, zeta: 1 })
  /* it is clear before it has gone far, so the words it passes are never seen twice */
  Object.assign(SPRINGS.press, { omega: 110, zeta: 1 })
  Object.assign(LIGHT, { rise: 0.08, fade: 0.1 })
  Object.assign(GLOW_BRIEF, { hold: 0.01, fadeSpeed: 42, spreadSpeed: 34 })
  const drawn = new DOMParser().parseFromString(sprite, 'image/svg+xml')
  LINES.of = icon => (icon.dataset.i ? drawn.getElementById(icon.dataset.i) : null)
  return { Lens: GlassLens }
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
