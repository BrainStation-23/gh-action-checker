// One second hand for everything on the page that counts: no timer of its own for each.
import { useSyncExternalStore } from 'react'

const watchers = new Set<() => void>()
let now = Date.now()
let timer = 0

const tick = () => {
  now = Date.now()
  for (const tell of watchers) tell()
}
function watch(tell: () => void): () => void {
  if (!watchers.size) {
    now = Date.now()
    timer = window.setInterval(tick, 1000)
  }
  watchers.add(tell)
  return () => {
    watchers.delete(tell)
    if (!watchers.size) window.clearInterval(timer)
  }
}

export const useNow = (): number => useSyncExternalStore(watch, () => now)

const MINUTE_MS = 60_000
/** The start of this minute: for what says "3 minutes ago" and need not be drawn every second. */
export const useMinute = (): number => useSyncExternalStore(watch, () => now - (now % MINUTE_MS))
