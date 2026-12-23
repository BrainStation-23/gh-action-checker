// Work that can wait: done while the browser has nothing else to do.
const SETTLED_MS = 1500

/** Runs `work` once the page has been left alone for `after` ms. Returns what takes it back. */
export function whenQuiet(work: () => void, after = SETTLED_MS): () => void {
  let isWanted = true
  const run = () => {
    if (isWanted) work()
  }
  const timer = window.setTimeout(() => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(run)
    else run()
  }, after)
  return () => {
    isWanted = false
    window.clearTimeout(timer)
  }
}
