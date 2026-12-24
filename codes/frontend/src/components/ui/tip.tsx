// One callout for the whole page: a mark with data-card or data-tip says what it is, a glossary term its meaning.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Bubble, CalloutBody, type Placer } from '@/components/ui/callout'
import type { Edges } from '@/lib/bubble'
import { calloutOf, cutText, hueOf, withWhole, type Callout } from '@/lib/callout'
import type { Term } from '@/lib/dto'
import { isScrolling } from '@/lib/scrolled'
import { useWords } from '@/lib/words'

interface Spot {
  mark: Edges
  card: Callout | null
  term: string
  hue: string
  open: boolean
  follows: boolean
  own: boolean
  counts: string | undefined
}
const MARKS = '[data-card], [data-tip], [data-term]'
/* The pointer crosses gaps between marks: the callout waits this long before it goes. */
const GRACE_MS = 90

const namesOf = (entry: Term) => [entry.term, ...(entry.aliases ?? [])]
const entriesOf = (terms: Term[]) =>
  new Map(terms.flatMap(entry => [...namesOf(entry), ...(entry.key ? [entry.key] : [])].map(name => [name, entry] as const)))
/** A mark's own card with the meaning of its term in it: what the thing is first, then where it shows. */
function explained(card: Callout | null, entry: Term | undefined): Callout | null {
  if (!entry) return card
  if (!card?.icon) return { title: entry.term, value: entry.kind, note: entry.what, icon: entry.icon ?? 'book' }
  return { ...card, about: entry.what }
}

const pointOf = (event: PointerEvent): Edges => ({
  left: event.clientX,
  right: event.clientX,
  top: event.clientY - 6,
  bottom: event.clientY + 14,
})
/** Where the tail goes: the part of a mark that is its value, or the pointer on a mark too large or bent to have one. */
function edgesOf(mark: HTMLElement, event: Event): Edges {
  if ('follow' in mark.dataset && event instanceof PointerEvent) return pointOf(event)
  const { left, right, top, bottom } = (mark.querySelector('[data-point]') ?? mark).getBoundingClientRect()
  return { left, right, top, bottom }
}
function markOf(event: Event): HTMLElement | null {
  if (!(event.target instanceof Element)) return null
  return event.target.closest<HTMLElement>(MARKS) ?? cutText(event.target)
}

function useSpot() {
  const [spot, setSpot] = useState<Spot | null>(null)
  const placer = useRef<Placer>(null)
  useEffect(() => {
    let [timer, frame] = [0, 0]
    let current: HTMLElement | null = null
    let isPassedBy = false
    const hide = () => {
      window.clearTimeout(timer)
      timer = 0
      current = null
      setSpot(one => (one?.open ? { ...one, open: false } : one))
    }
    const show = (event: Event) => {
      const mark = markOf(event)
      if (!mark) {
        if (current && !timer) timer = window.setTimeout(hide, GRACE_MS)
        return
      }
      window.clearTimeout(timer)
      timer = 0
      if (mark === current) {
        /* a second tap on the same mark closes it */
        if (event instanceof PointerEvent && event.pointerType === 'touch') hide()
        return
      }
      current = mark
      const cut = event.target instanceof Element && mark.contains(event.target) ? cutText(event.target) : mark
      const card = withWhole(calloutOf(mark), cut) ?? { title: mark.textContent.trim() }
      const hue = card.hue ?? (card.tone ? '' : hueOf(mark))
      /* drawn within the event itself: it is there with the next frame, whatever else the page is doing */
      flushSync(() => {
        setSpot(last => ({
          mark: edgesOf(mark, event),
          card,
          term: mark.dataset.term ?? '',
          hue,
          own: mark.closest('[data-own]') !== null,
          counts: mark.closest<HTMLElement>('[data-counts]')?.dataset.counts,
          open: true,
          follows: Boolean(last?.open),
        }))
      })
    }
    /* What slides past under a pointer that rests is not asked about. The first move after the scroll asks, also about the
       mark the pointer never left. */
    const over = (event: PointerEvent) => {
      isPassedBy = event.pointerType !== 'touch' && isScrolling(performance.now())
      if (!isPassedBy) show(event)
    }
    const scroll = () => {
      isPassedBy = true
      hide()
    }
    const move = (event: PointerEvent) => {
      if (isPassedBy && event.pointerType !== 'touch') over(event)
      if (!current || !('follow' in current.dataset) || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (current) placer.current?.(pointOf(event))
      })
    }
    const press = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>('a, button') : null
      if (!button) return
      if (!('stays' in button.dataset)) hide()
      /* a click of the keyboard, which has no count, closes an explanation and opens it again */
      else if (!event.detail && current) hide()
      else if (!event.detail) show(event)
    }
    /* a finger that lifts has not gone elsewhere: the callout stays until the next tap or a scroll */
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') hide()
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    const stop = new AbortController()
    const options = { passive: true, signal: stop.signal }
    document.addEventListener('pointerover', over, options)
    document.addEventListener('pointermove', move, options)
    document.addEventListener('focusin', show, options)
    document.addEventListener('focusout', hide, options)
    document.addEventListener('click', press, options)
    document.addEventListener('keydown', key, options)
    document.documentElement.addEventListener('pointerleave', leave, options)
    window.addEventListener('scroll', scroll, { ...options, capture: true })
    return () => {
      stop.abort()
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [])
  return { spot, placer }
}

export function Tip() {
  const { site } = useWords()
  const entries = useMemo(() => entriesOf(site.terms), [site])
  const { spot, placer } = useSpot()
  if (!spot) return null
  const card = explained(spot.card, entries.get(spot.term))
  if (!card) return null
  return (
    <Bubble mark={spot.mark} open={spot.open} follows={spot.follows} own={spot.own} counts={spot.counts} placer={placer}>
      <CalloutBody card={card} hue={spot.hue} />
    </Bubble>
  )
}

/** What can stand beside a letter. A name inside a longer word is not that name. */
const LETTER = '[\\p{L}\\p{M}\\p{N}_-]'
/** A Bangla ending joins its word, so it goes into the mark with it: a cut there would break the letters. */
const ENDING = '(?:(?:য়|য়)?ের|তে|কে|র|ে)?'
let known: { terms: Term[]; pattern: RegExp | null; entries: Map<string, Term> } = { terms: [], pattern: null, entries: new Map() }
function patternOf(terms: Term[]) {
  if (known.terms === terms) return known
  const entries = entriesOf(terms)
  const names = terms
    .filter(entry => !entry.quiet)
    .flatMap(namesOf)
    .sort((one, two) => two.length - one.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = names.length ? new RegExp(`(?<!${LETTER})(${names.join('|')})${ENDING}(?!${LETTER})`, 'gu') : null
  known = { terms, entries, pattern }
  return known
}
/** Text whose first mention of each known tool or idea can be asked about. */
export function Gloss({ children: text }: { children: string }) {
  const { site } = useWords()
  const { pattern, entries } = patternOf(site.terms)
  if (!pattern) return text
  const out: ReactNode[] = []
  const seen = new Set<string>()
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const [shown, name = shown] = match
    const term = entries.get(name)?.term ?? name
    if (seen.has(term)) continue
    seen.add(term)
    out.push(
      text.slice(last, match.index),
      <span key={match.index} className="term" tabIndex={0} data-term={name} aria-describedby="tip">
        {shown}
      </span>,
    )
    last = match.index + shown.length
  }
  return (
    <>
      {out}
      {text.slice(last)}
    </>
  )
}
