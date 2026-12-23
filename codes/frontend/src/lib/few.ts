// What was read is kept for the next look, but not without end: a page may stay open for days.

/** Puts an entry last, and lets go of the oldest ones when there are more than `most`. */
export function keepFew<Value>(
  kept: Map<string, Value>,
  key: string,
  value: Value,
  most: number,
  gone: (key: string) => void = () => undefined,
): void {
  kept.delete(key)
  kept.set(key, value)
  for (const oldest of [...kept.keys()].slice(0, Math.max(0, kept.size - most))) {
    kept.delete(oldest)
    gone(oldest)
  }
}
