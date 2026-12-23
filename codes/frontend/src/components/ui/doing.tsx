// What a button and a bar show while something is being done. After beUI's copy, download and refresh buttons and
// BoardUI's progress bar, both MIT, in this app's own CSS (styles/doing.css).
import { useEffect, useRef } from 'react'
import { Icon } from '@/components/ui/icon'
import { calm } from '@/lib/dom'

const WIND = { by: -40, ms: 180 }
const TURN_MS = 600
const SPIN_UP_MS = 500
const COAST_MS = 650
const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

const angleOf = (node: Element) => parseFloat(getComputedStyle(node).rotate) || 0

async function spin(node: Element, isBusy: () => boolean) {
  const turnTo = (from: number, to: number, timing: KeyframeAnimationOptions) =>
    node.animate({ rotate: [`${from}deg`, `${to}deg`] }, { fill: 'forwards', ...timing })
  await turnTo(0, WIND.by, { duration: WIND.ms, easing: OUT }).finished
  await turnTo(WIND.by, 360, { duration: SPIN_UP_MS, easing: 'ease-in' }).finished
  if (isBusy()) turnTo(0, 360, { duration: TURN_MS, iterations: Infinity })
}

/** Winds back, spins while it works, then coasts to a stop and stands upright. */
export function Turning({ busy, icon = 'sync' }: { busy: boolean; icon?: string }) {
  const sign = useRef<HTMLElement>(null)
  useEffect(() => {
    const node = sign.current
    if (!node || !busy || calm()) return
    let isBusy = true
    spin(node, () => isBusy).catch(() => undefined)
    return () => {
      isBusy = false
      const angle = angleOf(node)
      node.getAnimations().forEach(one => {
        one.cancel()
      })
      const upright = Math.ceil((angle + 180) / 360) * 360
      node.animate({ rotate: [`${angle}deg`, `${upright}deg`] }, { duration: COAST_MS, easing: OUT })
    }
  }, [busy])
  return (
    <i ref={sign} className="turning" aria-hidden="true">
      <Icon name={busy ? 'sync' : icon} />
    </i>
  )
}

/** A band of light that runs along a rail while nobody can say how far it is. */
export const Sweep = ({ className = '' }: { className?: string }) => (
  <span className={`sweep ${className}`} aria-hidden="true">
    <i>
      <b />
      <b />
      <b />
    </i>
  </span>
)
