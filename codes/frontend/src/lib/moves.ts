// Movement with weight: a thing arrives, settles or shakes its head. The springs are the motion package's small part, which
// hands the browser one ready animation, so the page's own thread has nothing to do while it runs. Their code is fetched
// once the page is at rest and costs its first view nothing. Without it, or for who asked for less movement, the styles alone hold.
import { calm } from '@/lib/dom'
import type { Move } from '@/lib/springs'

let springs: Promise<typeof import('@/lib/springs')> | undefined
const load = () => (springs ??= import('@/lib/springs'))

export function readySprings(): void {
  if (!calm()) load().catch(() => undefined)
}
export function move(node: Element, name: Move): void {
  if (calm()) return
  load().then(
    ({ play }) => {
      if (node.isConnected) play(node, name)
    },
    () => undefined,
  )
}
