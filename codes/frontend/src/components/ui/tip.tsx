// One tip for the whole page: anything with data-tip says a line, a glossary term (data-term) shows its card.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useWords } from '@/lib/words'
import type { Term } from '@/lib/dto'

interface Spot {
  x: number
  y: number
  below: boolean
  text: string
  term: string
}
const ROOM_ABOVE = 150

const entriesOf = (terms: Term[]) =>
  new Map(terms.flatMap(entry => [entry.term, ...(entry.aliases ?? [])].map(name => [name, entry] as const)))

export function Tip() {
  const { site } = useWords()
  const entries = useMemo(() => entriesOf(site.terms), [site])
  const [spot, setSpot] = useState<Spot | null>(null)
  useEffect(() => {
    const show = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip], [data-term]') : null
      if (!target) {
        setSpot(null)
        return
      }
      const box = target.getBoundingClientRect()
      const below = box.top < ROOM_ABOVE
      setSpot({
        x: Math.min(innerWidth - 160, Math.max(160, box.left + box.width / 2)),
        y: below ? box.bottom : box.top,
        below,
        text: target.dataset.tip ?? '',
        term: target.dataset.term ?? '',
      })
    }
    const hide = () => {
      setSpot(null)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    document.addEventListener('pointerover', show)
    document.addEventListener('focusin', show)
    document.addEventListener('focusout', hide)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', hide, { passive: true })
    return () => {
      document.removeEventListener('pointerover', show)
      document.removeEventListener('focusin', show)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', hide)
    }
  }, [])
  if (!spot) return null
  const entry = entries.get(spot.term)
  return (
    <div
      id="tip"
      role="tooltip"
      className={`tip ${spot.below ? 'below' : ''} ${entry ? 'card' : ''}`}
      style={{ left: spot.x, top: spot.y }}
    >
      {entry ? (
        <>
          <b>{entry.term}</b>
          <small>{entry.kind}</small>
          <p>{entry.what}</p>
        </>
      ) : (
        spot.text
      )}
    </div>
  )
}

let known: { terms: Term[]; pattern: RegExp | null; entries: Map<string, Term> } = { terms: [], pattern: null, entries: new Map() }
function patternOf(terms: Term[]) {
  if (known.terms === terms) return known
  const entries = entriesOf(terms)
  const names = [...entries.keys()].sort((one, two) => two.length - one.length).map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  known = { terms, entries, pattern: names.length ? new RegExp(`(?<![\\w-])(${names.join('|')})(?![\\w-])`, 'g') : null }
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
    const name = match[0]
    const term = entries.get(name)?.term ?? name
    if (seen.has(term)) continue
    seen.add(term)
    out.push(
      text.slice(last, match.index),
      <span key={match.index} className="term" tabIndex={0} data-term={name}>
        {name}
      </span>,
    )
    last = match.index + name.length
  }
  return (
    <>
      {out}
      {text.slice(last)}
    </>
  )
}
