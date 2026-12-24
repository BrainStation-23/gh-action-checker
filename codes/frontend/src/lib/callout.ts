// What a callout says about a mark, carried on the mark itself, so one callout serves every chart on the page.
export interface CalloutRow {
  label: string
  value: string
  hue?: string
}
export interface CalloutLine {
  label: string
  text: string
}
export interface Callout {
  title: string
  value?: string
  note?: string
  /** a colour class of styles/hues.css; the mark's own when it wears one */
  hue?: string
  icon?: string
  /** the class of a status or a band, which colours the icon and the bar */
  tone?: string
  /** 0 to 1, drawn as a bar */
  share?: number
  rows?: readonly CalloutRow[]
  /** whole sentences, each under its own name */
  lines?: readonly CalloutLine[]
}

/** The colour class a mark wears. */
export const hueOf = (mark: Element): string => [...mark.classList].find(name => name.startsWith('hue-')) ?? ''

export const callout = (card: Callout) => ({ 'data-card': JSON.stringify(card) })

const SPLIT = ': '
/** A plain line, "Label: detail", as a card of two lines. */
export function plainCallout(text: string): Callout {
  const start = text.indexOf(SPLIT)
  return start < 0 ? { title: text } : { title: text.slice(0, start), note: text.slice(start + SPLIT.length) }
}

export function calloutOf(mark: HTMLElement): Callout | null {
  const { card, tip } = mark.dataset
  if (card) return JSON.parse(card) as Callout
  return tip ? plainCallout(tip) : null
}

const DEPTH = 3
const INSIDE = 12
const isCut = (node: HTMLElement) => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 4
function hidesEnd(node: Element): node is HTMLElement {
  if (!(node instanceof HTMLElement) || !node.textContent.trim() || !isCut(node)) return false
  const style = getComputedStyle(node)
  return style.overflow !== 'visible' && (style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none')
}
/** The text under the pointer, or in the control that has the focus, when its end is hidden. */
export function cutText(from: Element): HTMLElement | null {
  let node: Element | null = from
  for (let depth = 0; node && depth < DEPTH; depth++, node = node.parentElement) if (hidesEnd(node)) return node
  return from.matches('a, button') ? ([...from.querySelectorAll('*')].slice(0, INSIDE).find(hidesEnd) ?? null) : null
}

const plain = (text: string) => text.replace(/\s+/g, ' ').trim()
/** A mark's card, with the whole of a text whose end is hidden when the card does not say it yet. */
export function withWhole(card: Callout | null, cut: HTMLElement | null): Callout | null {
  if (!cut) return card
  const whole = plain(cut.textContent)
  if (!card) return { title: whole }
  if (plain(JSON.stringify(card)).includes(plain(JSON.stringify(whole).slice(1, -1)))) return card
  return { ...card, title: whole, note: [card.title, card.note].filter(Boolean).join('\n\n') }
}
