// Sync: whether the page asks for something newer on its own, how often, and whether the server is reading the repos right
// now. The reader switches it; until then the server's setting holds, which is off.
import { announcer } from '@/lib/store'
import { useSyncExternalStore } from 'react'
import { checkNow, wonder } from '@/lib/api'
import { recall, remember } from '@/lib/dom'
import type { Reading } from '@/lib/dto'
import { answerOf, headerOf, readJson } from '@/lib/http'

export interface Turn {
  /** it looks by itself */
  on: boolean
  /** seconds between two looks while it is on */
  pace: number
  /** when the next look is due */
  until: number
  /** the server is reading the repos */
  reading: boolean
}
export type Answered = 'started' | { again: number } | 'refused'

const [KEY, PACE_KEY] = ['gac-every', 'gac-pace']
const READ_AGAIN = '/api/refresh'
const [ANSWERED, ACCEPTED, TOO_SOON] = [200, 202, 429]
/** between two questions whether the server is done reading */
const STEP_MS = 2500

const kept = recall(KEY)
let chosen: boolean | null = kept ? Number(kept) > 0 : null
let pace = Number(recall(PACE_KEY)) || Number(kept) || 0
let turn: Turn = { on: chosen ?? false, pace, until: 0, reading: false }
let timer = 0
const changes = announcer()

function set(next: Partial<Turn>): void {
  turn = { ...turn, ...next }
  changes.tell()
}

function wait(): void {
  window.clearTimeout(timer)
  set({ until: Date.now() + turn.pace * 1000 })
  if (turn.on && turn.pace) timer = window.setTimeout(() => void look(), turn.pace * 1000)
}

const send = (address: string) => answerOf(address, { method: 'post' })
async function isReading(): Promise<boolean> {
  const answer = await answerOf(READ_AGAIN)
  return answer?.status === ANSWERED && Boolean((readJson(answer.data) as Reading | null)?.reading)
}

let isFollowing = false
/** Brings in what the server reads, repo by repo, until it is done. */
async function follow(): Promise<void> {
  if (isFollowing) return
  isFollowing = true
  while (await isReading()) {
    set({ reading: true })
    await new Promise(done => {
      window.setTimeout(done, STEP_MS)
    })
    await checkNow().catch(wonder)
  }
  isFollowing = false
  set({ reading: false })
}

async function look(): Promise<void> {
  if (!document.hidden) {
    const site = await checkNow().catch(wonder)
    if (site) set({ on: chosen ?? site.asking.auto, pace: pace || site.asking.checkSeconds })
    if (site?.refresh && turn.on) {
      await send(`${READ_AGAIN}?due=true`)
      void follow()
    }
  }
  wait()
}

/** Has the server read every repo again now. */
export async function readAgain(): Promise<Answered> {
  const answer = await send(READ_AGAIN)
  if (answer?.status === ACCEPTED) {
    void follow()
    return 'started'
  }
  if (answer?.status !== TOO_SOON) return 'refused'
  void checkNow().catch(wonder)
  return { again: Number(headerOf(answer, 'Retry-After') ?? 0) }
}

export function setSync(on: boolean): void {
  chosen = on
  remember(KEY, String(on ? turn.pace : 0))
  set({ on })
  if (on) void look()
  else wait()
}

export function setPace(seconds: number): void {
  pace = seconds
  remember(PACE_KEY, String(seconds))
  set({ pace })
  wait()
}

/** Starts the looking; a page that was hidden looks as soon as it is seen again, a device without a network once it has one. */
export function keepPace(): () => void {
  const seen = () => {
    if (!document.hidden && turn.on && Date.now() >= turn.until) void look()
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

export const useTurn = (): Turn => useSyncExternalStore(changes.watch, () => turn)
