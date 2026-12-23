import { announcer } from '@/lib/store'
import { useSyncExternalStore } from 'react'

let text = ''
let timer = 0
const changes = announcer()
const set = (next: string) => {
  text = next
  changes.tell()
}
export function say(next: string): void {
  set(next)
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    set('')
  }, 4500)
}
export function Toast() {
  const now = useSyncExternalStore(changes.watch, () => text)
  return (
    <div className={`toast ${now ? 'on' : ''}`} role="status">
      {now}
    </div>
  )
}
