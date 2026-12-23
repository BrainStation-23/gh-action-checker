// Whether the server is down. A failed read only raises the question; /api/health answers it, twice, before the page is covered.
import { announcer } from '@/lib/store'
import { useSyncExternalStore } from 'react'
import type { HealthCheck } from '@/lib/dto'
import { SITE_PART } from '@/lib/enums.generated'

export interface Health {
  /** something answered, whatever it said */
  answered: boolean
  /** the device itself has no network */
  offline: boolean
  ok: boolean
  checks: readonly HealthCheck[]
}
export interface Outage {
  since: number
  health: Health
}
const PATIENCE_MS = 4000
const SECOND_LOOK_MS = 1200
const silent = (): Health => ({ answered: false, offline: !navigator.onLine, ok: false, checks: [] })

const isCheck = (value: unknown): value is HealthCheck =>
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
const changes = announcer()

async function decide(): Promise<boolean> {
  const since = Date.now()
  if ((await askHealth()).ok) return false
  await new Promise(done => {
    window.setTimeout(done, SECOND_LOOK_MS)
  })
  const health = await askHealth()
  if (health.ok) return false
  outage = { since, health }
  changes.tell()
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

export const useOutage = (): Outage | null => useSyncExternalStore(changes.watch, () => outage)
