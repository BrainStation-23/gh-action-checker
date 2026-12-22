import { useSyncExternalStore } from 'react'

let text = ''
let timer = 0
const watchers = new Set<() => void>()
const set = (next: string) => {
  text = next
  for (const tell of watchers) tell()
}
export function say(next: string): void {
  set(next)
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    set('')
  }, 4500)
}
export function Toast() {
  const now = useSyncExternalStore(
    tell => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => text,
  )
  return (
    <div className={`toast ${now ? 'on' : ''}`} role="status">
      {now}
    </div>
  )
}
