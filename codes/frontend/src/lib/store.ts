// One value that lives outside the components and that any of them can follow.
import { useSyncExternalStore } from 'react'

export interface Store<Value> {
  read: () => Value
  write: (next: Value) => void
  useValue: () => Value
}

export function storeOf<Value>(first: Value): Store<Value> {
  const watchers = new Set<() => void>()
  let now = first
  const read = () => now
  const watch = (tell: () => void) => {
    watchers.add(tell)
    return () => {
      watchers.delete(tell)
    }
  }
  return {
    read,
    write(next) {
      if (Object.is(next, now)) return
      now = next
      for (const tell of watchers) tell()
    },
    useValue: () => useSyncExternalStore(watch, read),
  }
}
