// How often the page asks the server for something newer. The reader picks the pace; until then the server's setting holds.
import { useSyncExternalStore } from 'react'
import { checkNow, wonder } from '@/lib/api'
import { recall, remember } from '@/lib/dom'

export interface Turn {
  /** seconds between two looks; 0 is never on its own */
  every: number
  /** when the next look is due */
  until: number
}
const KEY = 'gac-every'
const kept = recall(KEY)

let chosen: number | null = kept ? Number(kept) : null
let turn: Turn = { every: chosen ?? 0, until: 0 }
let timer = 0
let usual = 0
const watchers = new Set<() => void>()

function wait(): void {
  window.clearTimeout(timer)
  const every = chosen ?? usual
  turn = { every, until: Date.now() + every * 1000 }
  if (every) timer = window.setTimeout(() => void look(), every * 1000)
  for (const tell of watchers) tell()
}

async function look(): Promise<void> {
  if (!document.hidden) {
    const manner = await checkNow().catch(wonder)
    if (manner) usual = manner.checkSeconds
  }
  wait()
}

export const lookNow = (): Promise<void> => look()

export function setEvery(seconds: number): void {
  chosen = seconds
  remember(KEY, String(seconds))
  wait()
}

/** Starts the looking; a page that was hidden looks as soon as it is seen again, a device without a network once it has one. */
export function keepPace(): () => void {
  const seen = () => {
    if (!document.hidden && turn.every && Date.now() >= turn.until) void look()
  }
  void look()
  const back = () => void look()
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('online', back)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', seen)
    window.removeEventListener('online', back)
  }
}

export const useTurn = (): Turn =>
  useSyncExternalStore(
    tell => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => turn,
  )
