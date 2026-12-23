// Which build of the pages the server holds. An open page that is older loads the new one at its next link.
import { announcer } from '@/lib/store'
import { useSyncExternalStore } from 'react'

const RELOADED = 'gac-reloaded'
const APART_MS = 20_000
const changes = announcer()
let mine = ''
let old = false
let leaving = false

export const isOld = (): boolean => old
export const buildOf = (): string => mine

/** Every answer of the API names the build that is there now; the first one is this page's own. */
export function noteBuild(mark: string | null): void {
  if (!mark) return
  mine ||= mark
  if (old || mark === mine) return
  old = true
  changes.tell()
}

export const useOld = (): boolean => useSyncExternalStore(changes.watch, isOld)

/** A part of an old build is gone from the server. One reload brings the new one; a second in a row would not help.
    True when the page is on its way out. */
export function reloadOnce(): boolean {
  if (leaving) return true
  const last = Number(sessionStorage.getItem(RELOADED) ?? 0)
  if (Date.now() - last < APART_MS) return false
  sessionStorage.setItem(RELOADED, String(Date.now()))
  leaving = true
  location.reload()
  return true
}
