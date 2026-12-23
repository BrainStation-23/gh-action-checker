// The whole page turns into its next self at once: no word changes before the others.
import { calm } from '@/lib/dom'

const FADING = 'fading'
/** a change that takes longer goes on without the picture over it */
const PATIENCE_MS = 900

export async function crossfade(ready: Promise<unknown>, change: () => Promise<void>): Promise<void> {
  await ready
  if (calm() || !('startViewTransition' in document)) {
    await change()
    return
  }
  const root = document.documentElement
  root.classList.add(FADING)
  const turn = document.startViewTransition(() => Promise.race([change(), new Promise<void>(done => window.setTimeout(done, PATIENCE_MS))]))
  /* a second click skips the first turn, which is no error */
  turn.ready.catch(() => undefined)
  await turn.finished.catch(() => undefined)
  root.classList.remove(FADING)
}
