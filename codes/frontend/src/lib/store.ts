// One value that lives outside the components and that any of them can follow.
import { useSyncExternalStore } from 'react'

export interface Announcer {
  /** has a listener told of every change, until the answer is called */
  watch: (listener: () => void) => () => void
  tell: () => void
}

export function announcer(): Announcer {
  const listeners = new Set<() => void>()
  return {
    watch(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    tell() {
      for (const listener of listeners) listener()
    },
  }
}

export interface Store<Value> {
  read: () => Value
  write: (next: Value) => void
  useValue: () => Value
  watch: Announcer['watch']
}

export function storeOf<Value>(first: Value): Store<Value> {
  const changes = announcer()
  let now = first
  const read = () => now
  return {
    read,
    write(next) {
      if (Object.is(next, now)) return
      now = next
      changes.tell()
    },
    useValue: () => useSyncExternalStore(changes.watch, read),
    watch: changes.watch,
  }
}
