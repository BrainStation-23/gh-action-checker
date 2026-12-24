// Tells the server's log what broke in a reader's browser: what, where, when and why, each once a page, and nobody's name.
// What could not be sent because the network was gone waits until it is back.
import { buildOf } from '@/lib/build'
import type { PageFault } from '@/lib/enums.generated'
import { http } from '@/lib/http'
import { NO_QUESTION, Trouble } from '@/lib/trouble'

const MOST_WAITING = 10
/** a card that shows the failed question tells of it by its own name; this long the question waits for one */
const CARD_FIRST_MS = 1000
/** the words of these are the engine's own and name code; any other may quote the data */
const OF_CODE: readonly string[] = ['TypeError', 'ReferenceError', 'RangeError']
const PLACE = /assets\/([\w.-]+:\d+:\d+)/

const told = new Set<string>()
const waiting: object[] = []

const pageOf = () => location.pathname.split('/')[1] || 'home'
const nameOf = (error: unknown) => (error instanceof Error ? error.name : typeof error)
function whyOf(error: unknown): string {
  if (error instanceof Trouble) return error.message
  return error instanceof Error && OF_CODE.includes(error.name) ? `${error.name}: ${error.message}` : nameOf(error)
}
const sourceOf = (error: unknown) => (error instanceof Error ? (PLACE.exec(error.stack ?? '')?.[1] ?? '') : '')

function send(line: object): void {
  if (!navigator.onLine) {
    if (waiting.length < MOST_WAITING) waiting.push(line)
    return
  }
  http.post('/api/faults', line).catch(() => undefined)
}

function tell(kind: PageFault, card: string, error: unknown): void {
  const page = pageOf()
  const { asked, number, status, tookMs } = error instanceof Trouble ? error.question : NO_QUESTION
  const name = [kind, page, card || asked].join(' ')
  if (told.has(name)) return
  told.add(name)
  if (number) told.add(number)
  send({
    kind,
    card,
    page,
    why: whyOf(error).slice(0, 400),
    trouble: error instanceof Trouble ? error.kind : nameOf(error).slice(0, 80),
    asked: asked.slice(0, 200),
    status,
    took_ms: tookMs,
    request_id: number,
    source: sourceOf(error).slice(0, 80),
    build: buildOf(),
    lang: document.documentElement.lang,
    screen: `${innerWidth}x${innerHeight}`,
  })
}

/** A card, or a part of one, could not be shown. */
export const tellFault = (card: string, error: unknown): void => {
  tell('card', card, error)
}
/** A question failed that no card may be waiting for. What is not there is an answer, and no fault. */
export function tellQuestion(error: unknown): void {
  if (!(error instanceof Trouble) || ['offline', 'absent'].includes(error.kind)) return
  window.setTimeout(() => {
    if (!told.has(error.question.number)) tell('question', '', error)
  }, CARD_FIRST_MS)
}

/** From now on what breaks outside a card is told too. A script the reader's browser brought along is not ours to tell of. */
export function watchFaults(): void {
  window.addEventListener('error', ({ error }: ErrorEvent) => {
    if (sourceOf(error)) tell('script', '', error)
  })
  window.addEventListener('unhandledrejection', ({ reason }: PromiseRejectionEvent) => {
    if (reason instanceof Trouble) tellQuestion(reason)
    else if (sourceOf(reason)) tell('promise', '', reason)
  })
  window.addEventListener('online', () => {
    for (const line of waiting.splice(0)) send(line)
  })
}
