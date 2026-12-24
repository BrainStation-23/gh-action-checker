// What a page chooses first (a module, a kind of report) stands in one bar with the way to the page (app/trail.tsx), not on a
// row of its own under it. The page still owns the choice; only its place is there.
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { storeOf } from '@/lib/store'

const place = storeOf<HTMLElement | null>(null)
/** The bar may come in the same step as the page: found before anything is painted, so the page does not move down later. */
function usePlace(): HTMLElement | null {
  const [bar, setBar] = useState(place.read)
  useLayoutEffect(() => {
    const follow = () => {
      setBar(place.read())
    }
    follow()
    return place.watch(follow)
  }, [])
  return bar
}

export const JoinHere = () => <div className="trail-join" ref={place.write} />

/** `instead`: the choices name the last step of the way as well, so that step makes room for them. */
interface JoinedProps {
  children: ReactNode
  instead?: boolean
  /** the page is on its way: shapes hold the place, so nothing moves down when the choices come */
  waiting?: boolean
}
export function Joined({ children, instead = false, waiting = false }: JoinedProps) {
  const bar = usePlace()
  if (!bar) return null
  return createPortal(
    <div className={`joined ${instead ? 'instead' : ''} ${waiting ? 'bones' : ''}`} inert={waiting}>
      {children}
    </div>,
    bar,
  )
}
