// What kept a card from being shown: an error that knows its kind, the number the server's log has for it, and how to ask
// again for what failed. An error of any other class is one of the drawing.
import type { CardTrouble } from '@/lib/enums.generated'

export class Trouble extends Error {
  readonly kind: CardTrouble
  readonly number: string
  /** Asks anew and settles when the answer is in, whatever it is. */
  readonly again: () => Promise<void>
  constructor(kind: CardTrouble, again: () => Promise<void>, number = '') {
    super(number ? `${kind}, ${number} in the server's log` : kind)
    this.name = 'Trouble'
    this.kind = kind
    this.again = again
    this.number = number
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
  offline: 'var(--tile-sky)',
  silent: 'var(--chart-3)',
  server: 'var(--tile-pink)',
  absent: 'var(--chart-4)',
  garbled: 'var(--tile-peach)',
  code: 'var(--chart-2)',
  drawing: 'var(--tile-violet)',
}
