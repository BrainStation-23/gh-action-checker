// The frame every chart sits in: a title, a line of what it shows, the chart.
import { type ReactNode } from 'react'
import { Hint } from '@/components/charts/Hint'
import { Icon } from '@/components/ui/icon'
import type { Veil } from '@/lib/enums.generated'
import { whenQuiet } from '@/lib/quiet'

/* A chart draws itself when the reader gets to it. */
const seen = new IntersectionObserver(
  entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !(target instanceof HTMLElement)) continue
      target.dataset.seen = 'true'
      seen.unobserve(target)
    }
  },
  { rootMargin: '0px 0px -12% 0px' },
)

/* A card far down the page is not laid out until a reader comes near. While nothing else goes on each is laid out once,
   so the page has its real height: the scroll bar stands still and a jump to a card lands on it. */
const NEXT_MS = 80
const unmeasured = new Set<HTMLElement>()
let putOff = () => {}
function measureNext(): void {
  const [panel] = unmeasured
  if (!panel) return
  unmeasured.delete(panel)
  if (panel.isConnected && panel.dataset.seen === 'false') {
    panel.dataset.measured = 'now'
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        delete panel.dataset.measured
      })
    })
  }
  putOff = whenQuiet(measureNext, NEXT_MS)
}

const watch = (panel: HTMLElement | null) => {
  if (!panel) return undefined
  seen.observe(panel)
  unmeasured.add(panel)
  putOff()
  putOff = whenQuiet(measureNext)
  return () => {
    seen.unobserve(panel)
    unmeasured.delete(panel)
  }
}

export function Panel({
  id,
  icon,
  title,
  note,
  hint = id,
  wide = false,
  counts,
  children,
}: {
  id?: string
  icon: string
  title: string
  note: string
  /** the name of its explanation, its id when it has one */
  hint?: string | undefined
  wide?: boolean
  /** what all its bare numbers count, when that can be hidden */
  counts?: Veil
  children: ReactNode
}) {
  return (
    <section ref={watch} id={id} className={`panel ${wide ? 'wide' : ''}`} data-seen="false" data-counts={counts}>
      <header>
        <h2 className="titled">
          <span className="well">
            <Icon name={icon} />
          </span>
          {title}
          <Hint name={hint} title={title} />
        </h2>
        <p>{note}</p>
      </header>
      {children}
    </section>
  )
}
