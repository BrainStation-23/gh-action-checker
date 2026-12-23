// What a page chooses first (a module, a kind of report) stands in one bar with the way to the page (app/trail.tsx), not on a
// row of its own under it. The page still owns the choice; only its place is there.
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { storeOf } from '@/lib/store'

const place = storeOf<HTMLElement | null>(null)

export const JoinHere = () => <div className="trail-join" ref={place.write} />

/** `instead`: the choices name the last step of the way as well, so that step makes room for them. */
export function Joined({ children, instead = false }: { children: ReactNode; instead?: boolean }) {
  const bar = place.useValue()
  return bar && createPortal(<div className={instead ? 'joined instead' : 'joined'}>{children}</div>, bar)
}
