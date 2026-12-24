// What kept a card from being shown: an error that knows its kind, the question that failed, and how to ask again for it. An
// error of any other class is one of the drawing.
import type { CardTrouble } from '@/lib/enums.generated'

/** The question to the server that failed, as both logs know it. */
export interface Question {
  /** its address, without what may tell who it is about */
  asked: string
  /** its number in the server's log */
  number: string
  /** 0 when nothing answered */
  status: number
  tookMs: number
}
export const NO_QUESTION: Question = { asked: '', number: '', status: 0, tookMs: 0 }

export class Trouble extends Error {
  readonly kind: CardTrouble
  readonly question: Question
  /** Asks anew and settles when the answer is in, whatever it is. */
  readonly again: () => Promise<void>
  constructor(kind: CardTrouble, again: () => Promise<void>, question = NO_QUESTION) {
    super(kind)
    this.name = 'Trouble'
    this.kind = kind
    this.again = again
    this.question = question
  }
  /** The same trouble with another way to ask again. */
  with(again: () => Promise<void>): Trouble {
    return new Trouble(this.kind, again, this.question)
  }
}
export const kindOf = (error: unknown): CardTrouble => (error instanceof Trouble ? error.kind : 'drawing')

const forgets = new Set<() => void>()
/** A failure is kept while its page is shown; the next page asks anew. */
export const onNextPage = (forget: () => void): void => {
  forgets.add(forget)
}
export function forgetTroubles(): void {
  for (const forget of forgets) forget()
  forgets.clear()
}

export const TROUBLE_ICON: Readonly<Record<CardTrouble, string>> = {
  offline: 't-offline',
  silent: 't-silent',
  server: 't-server',
  absent: 't-absent',
  garbled: 't-garbled',
  code: 't-code',
  drawing: 't-drawing',
}
export const TROUBLE_HUE: Readonly<Record<CardTrouble, string>> = {
  offline: 'hue-tile-sky',
  silent: 'hue-chart-3',
  server: 'hue-tile-pink',
  absent: 'hue-chart-4',
  garbled: 'hue-tile-peach',
  code: 'hue-chart-2',
  drawing: 'hue-tile-violet',
}
