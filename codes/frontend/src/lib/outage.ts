// Whether the server is down. A failed read only raises the question; /api/health answers it, twice, before the page is covered.
import { useSyncExternalStore } from 'react'
import { SITE_PART, type SitePart } from '@/lib/enums.generated'

export interface Check {
  part: SitePart
  needed: boolean
  up: boolean
  /** how long it took to answer */
  ms: number
  /** a version, a size, a driver or the kind of an error */
  said: string
}
export interface Health {
  /** something answered, whatever it said */
  answered: boolean
  /** the device itself has no network */
  offline: boolean
  ok: boolean
  checks: readonly Check[]
}
export interface Outage {
  since: number
  health: Health
}
const PATIENCE_MS = 4000
const SECOND_LOOK_MS = 1200
const silent = (): Health => ({ answered: false, offline: !navigator.onLine, ok: false, checks: [] })

const isCheck = (value: unknown): value is Check =>
  typeof value === 'object' && value !== null && 'part' in value && 'up' in value && SITE_PART.some(part => part === value.part)

export async function askHealth(): Promise<Health> {
  try {
    const answer = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE_MS) })
    const body: unknown = await answer.json()
    const checks: unknown = typeof body === 'object' && body !== null && 'checks' in body ? body.checks : []
    return { answered: true, offline: false, ok: answer.ok, checks: Array.isArray(checks) ? checks.filter(isCheck) : [] }
  } catch {
    return silent()
  }
}

let outage: Outage | null = null
let asking: Promise<boolean> | null = null
const watchers = new Set<() => void>()

async function decide(): Promise<boolean> {
  const since = Date.now()
  if ((await askHealth()).ok) return false
  await new Promise(done => {
    window.setTimeout(done, SECOND_LOOK_MS)
  })
  const health = await askHealth()
  if (health.ok) return false
  outage = { since, health }
  for (const tell of watchers) tell()
  return true
}

/** Something failed the way it does when the server is down. True when it is. */
export function suspect(): Promise<boolean> {
  if (outage) return Promise.resolve(true)
  asking ??= decide().finally(() => {
    asking = null
  })
  return asking
}

export const useOutage = (): Outage | null =>
  useSyncExternalStore(
    tell => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => outage,
  )
