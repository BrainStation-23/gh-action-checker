// While people are hidden every text that tells who one is wears a mark with what it tells: a name, a branch, a commit
// or a date. styles/veil.css blurs the kinds the reader hides. A text is looked at when it is written, so a page has
// nothing to remember; what no text can say of itself, like a branch called `main`, is marked by hand with data-tells.
import { useLayoutEffect } from 'react'
import { isDated } from '@/lib/dated'
import { recall, remember } from '@/lib/dom'
import { closed } from '@/lib/enums'
import { VEIL, type Veil } from '@/lib/enums.generated'
import { pullFocus, type Point } from '@/lib/focus'
import { isSentence, learnCounted, learnSpoken, toldAlone, toldBy } from '@/lib/secrets'
import { storeOf } from '@/lib/store'

const KEY = 'gac-names'
const KINDS_KEY = 'gac-hidden'
const SHOWN = 'shown'
const MARK = 'data-veiled'
/** A text in pieces that is read as one. */
const WHOLE = '[data-whole]'
/** A part of a page that is about one person, where a date is a date of theirs. */
const OWN = '[data-own]'
/** The number of a question to this server: it looks like a commit, tells of nobody, and has to be read out. */
const OURS = '[data-ours]'
/** A figure or a chart that counts what can be hidden, by the kind it counts: its bare numbers tell it, no word does. */
const COUNTS = 'data-counts'
const NUMBER = /^[\p{Nd}\s,.]*\p{Nd}[\p{Nd}\s,.]*$/u
/** What a repo holds is no word of the page. */
const WORK = '.code, .md, .ln'
const isOwn = (box: Element) => box.closest(OWN) !== null && box.closest(WORK) === null

interface State {
  hidden: boolean
  /** what is hidden while anything is */
  kinds: readonly Veil[]
}
const kindsIn = (text: string | null | undefined): readonly Veil[] => {
  const kept = VEIL.filter(kind => (text ?? '').split(',').includes(kind))
  return kept.length ? kept : VEIL
}
/* hidden until the reader says otherwise: a name shown by mistake cannot be taken back */
const veil = storeOf<State>({ hidden: recall(KEY) !== SHOWN, kinds: kindsIn(recall(KINDS_KEY)) })
const NONE: readonly Veil[] = []
const hiddenIn = ({ hidden, kinds }: State) => (hidden ? kinds : NONE)

export const hiddenKinds = (): readonly Veil[] => hiddenIn(veil.read())
export const useHiddenKinds = (): readonly Veil[] => hiddenIn(veil.useValue())
export const isHidden = (): boolean => veil.read().hidden
export const useHidden = (): boolean => veil.useValue().hidden

/** The word for a reader who hides nothing, as the setting HIDDEN has it. */
const NOTHING = 'off'
/** The address with what is hidden: the server makes no file about people while anything is. */
export function saysHidden(url: string): string {
  const to = new URL(url, location.origin)
  to.searchParams.delete('unseen')
  const hidden = hiddenKinds()
  for (const kind of hidden.length ? hidden : [NOTHING]) to.searchParams.append('unseen', kind)
  return `${to.pathname}${to.search}`
}

/** A text as a search may know it. One that is blurred finds nothing: a match would tell what is under the blur.
    `tells` is what the text cannot say of itself. */
export function searchable(text: string, hidden: readonly Veil[] = hiddenKinds(), tells?: Veil): string {
  if (!hidden.length) return text
  const told = tells ? [tells, ...toldBy(text)] : toldBy(text)
  return told.some(kind => hidden.includes(kind)) ? '' : text
}

/** What this site hides from a reader who has not chosen yet; it comes before anything is drawn. */
export function startHiding(kinds: readonly Veil[]): void {
  if (recall(KEY) || recall(KINDS_KEY)) return
  veil.write({ hidden: kinds.length > 0, kinds: kinds.length ? kinds : VEIL })
}

/** Where the press was that asked for a change, until the page has changed. */
let pressedAt: Point | undefined
function choose(next: State, from: Point): void {
  remember(KEY, next.hidden ? 'hidden' : SHOWN)
  remember(KINDS_KEY, next.kinds.join())
  pressedAt = from
  veil.write(next)
}
export const hideNames = (hidden: boolean, from: Point): void => {
  choose({ ...veil.read(), hidden }, from)
}
/** Hides one kind or shows it. With the last one shown nothing is hidden, and with the first one hidden only that is. */
export function turnKind(kind: Veil, from: Point): void {
  const now = hiddenKinds()
  const kinds = VEIL.filter(one => (one === kind) !== now.includes(one))
  choose({ hidden: kinds.length > 0, kinds: kinds.length ? kinds : [kind] }, from)
}
/* another tab of the site is hidden with this one */
window.addEventListener('storage', ({ key }) => {
  if (key === KEY || key === KINDS_KEY) veil.write({ hidden: recall(KEY) !== SHOWN, kinds: kindsIn(recall(KINDS_KEY)) })
})

const isText = (node: Node): node is Text => node.nodeType === Node.TEXT_NODE
const ownText = (box: Element) => [...box.childNodes].filter(isText).map(node => node.data)

function mark(box: Element, told: readonly string[]): void {
  const says = [...new Set(told)].join(' ')
  if ((box.getAttribute(MARK) ?? '') === says) return
  if (says) box.setAttribute(MARK, says)
  else box.removeAttribute(MARK)
}
const KINDS = closed(VEIL)
function toldOfCount(box: Element, texts: readonly string[]): Veil[] {
  if (!texts.some(text => NUMBER.test(text))) return []
  const kind = box.closest(`[${COUNTS}]`)?.getAttribute(COUNTS)
  return KINDS.isValue(kind) ? [kind] : []
}
const toldOfOne = (text: string): Veil[] => (isDated(text) && !isSentence(text) ? [...toldAlone(text), 'date'] : toldAlone(text))
function check(box: Element): void {
  if (box.matches(OURS)) return
  const whole = box.closest(WHOLE)
  const texts = whole ? [whole.textContent] : ownText(box)
  mark(whole ?? box, [...texts.flatMap(toldBy), ...toldOfCount(box, texts), ...(isOwn(box) ? texts.flatMap(toldOfOne) : [])])
}
function checkField(field: EventTarget | null): void {
  if (field instanceof HTMLInputElement) mark(field, toldBy(field.value))
}
const onInput = ({ target }: Event) => {
  checkField(target)
}
function sweep(from: Node): void {
  const texts = document.createTreeWalker(from, NodeFilter.SHOW_TEXT)
  let last: Element | null = null
  while (texts.nextNode()) {
    const box = texts.currentNode.parentElement
    if (box && box !== last) check(box)
    last = box
  }
  if (from instanceof Element) from.querySelectorAll('input').forEach(checkField)
}
function follow({ type, target, addedNodes }: MutationRecord): void {
  if (type === 'attributes') {
    sweep(target)
    return
  }
  if (type === 'characterData') {
    if (target.parentElement) check(target.parentElement)
    return
  }
  if (target instanceof Element) check(target)
  for (const node of addedNodes) if (!isText(node)) sweep(node)
}

function dress(kinds: readonly Veil[]): void {
  if (kinds.length) document.documentElement.setAttribute('data-veil', kinds.join(' '))
  else document.documentElement.removeAttribute('data-veil')
}

/** Once, for the whole site. What a page adds is marked before it is drawn. */
export function useVeil(texts: Readonly<Record<string, string>>): void {
  const kinds = useHiddenKinds()
  const hidden = kinds.length > 0
  useLayoutEffect(() => {
    learnSpoken(Object.values(texts))
    learnCounted(texts['names.counted'] ?? '')
    if (!hidden) return undefined
    sweep(document.body)
    const watch = new MutationObserver(records => {
      records.forEach(follow)
    })
    watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributeFilter: [COUNTS] })
    document.addEventListener('input', onInput)
    return () => {
      document.removeEventListener('input', onInput)
      watch.disconnect()
    }
  }, [hidden, texts])
  /* after the marks: the wave runs over what has one */
  useLayoutEffect(() => {
    const change = () => {
      dress(kinds)
    }
    if (pressedAt) pullFocus(pressedAt, change)
    else change()
    pressedAt = undefined
  }, [kinds])
}
