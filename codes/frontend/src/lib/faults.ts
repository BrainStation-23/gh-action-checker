// Tells the server's log that a card broke in a reader's browser: which card on which page, once, and nobody's name.
import { buildOf } from '@/lib/build'
import { Trouble } from '@/lib/trouble'

const told = new Set<string>()

export function tellFault(card: string, error: unknown): void {
  const page = location.pathname.split('/')[1] ?? ''
  const name = `${page} ${card}`
  if (told.has(name) || !navigator.onLine) return
  told.add(name)
  const why = error instanceof Trouble ? error.message : `drawing, ${error instanceof Error ? error.name : typeof error}`
  void fetch('/api/faults', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Checker-Sync': '1' },
    body: JSON.stringify({ card, page: page || 'home', why, build: buildOf() }),
  }).catch(() => undefined)
}
