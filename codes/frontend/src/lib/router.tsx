// The address says what is on screen: a path and its query. Links are plain <a>, so a new tab always works.
import {
  addTransitionType,
  startTransition,
  useEffect,
  useState,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from 'react'

import { isOld } from '@/lib/build'
import { cover, uncover } from '@/lib/cover'
import { calm } from '@/lib/dom'
import { leadsTo } from '@/lib/secrets'
import { announcer } from '@/lib/store'
import { forgetTroubles } from '@/lib/trouble'
import { unfold } from '@/lib/unfold'
import { isHidden, useHidden } from '@/lib/veil'

const watchers = new Set<() => void>()
/* What was asked for, a moment before it is on screen: the menu answers the press itself, not the page's arrival. */
const asked = announcer()
let askedPath = location.pathname
let shown = location.pathname
/* a link that names a part of its page opens at that part, the first time too */
let toTop = location.hash !== ''
/* Kept here and not on the page's root: a sign there has the browser work out the style of the whole page. */
let travelling = false
let arriving = 0
const setTravelling = (now: boolean) => {
  travelling = now
  document.querySelector('.travel')?.toggleAttribute('data-on', now)
}
/** The next page has been asked for and is not here yet. */
export const isTravelling = () => travelling
/** One page takes the place of another, or the search lies over it: what only decorates stands still. */
export const isTurning = () => travelling || arriving > 0 || document.documentElement.matches('.moving, .finding')
/* The bars get a layer of their own only while something travels: with one they could not see the page to blur it. */
const SETTLED_MS = 280
let settling = 0
const setMoving = (moving: boolean) => {
  window.clearTimeout(settling)
  document.documentElement.classList.toggle('moving', moving)
  if (!moving) delete document.documentElement.dataset.side
}
/** The next page is a neighbour of this one: it comes in from the side it stands on. */
export const comeFrom = (side: 'before' | 'after') => {
  document.documentElement.dataset.side = side
}
const settle = () => {
  window.clearTimeout(settling)
  settling = window.setTimeout(setMoving, SETTLED_MS, false)
}
/** A page that takes longer than this shows its own shape, and the old one goes. */
const LATE_MS = 140
interface Coming {
  /** the page at the present address can be drawn */
  whole: () => Promise<unknown>
  /** its code and its styles are here, so its shape can be */
  code: () => Promise<unknown>
}
const HERE = () => Promise.resolve()
let coming: Coming = { whole: HERE, code: HERE }
export const readyBy = (next: Coming) => {
  coming = next
}
/* A face travels to its page and back, and one person's page to the next: only these are worth a picture of the whole
   window, which holds everything still while it is taken. */
const isOfPerson = (path: string) => path.startsWith('/learner/')

/* Another page is a transition: the old one stays until the new one can be drawn. The same page follows at once, so a
   field bound to the address keeps every letter. */
let isPlainPick = false
/** A choice on a track with a lens: `act` changes the address, and no picture of the window is taken, as that would hold
    the lens still on its way. */
export function pick(act: () => void): void {
  isPlainPick = true
  try {
    act()
  } finally {
    isPlainPick = false
  }
}
/** the lens of the bar, and the time it gets to reach the tab that was pressed */
const LENS = '.top .nav[data-glass-host]'
const HEAD_START_MS = 70
const tell = (glide = false) => {
  const follow = () => {
    for (const one of watchers) one()
  }
  if (location.pathname === shown) {
    if (glide && !isPlainPick) {
      setMoving(true)
      startTransition(follow)
      settle()
    } else follow()
    return
  }
  const isPictured = isOfPerson(location.pathname) || isOfPerson(shown)
  shown = location.pathname
  askedPath = shown
  forgetTroubles()
  setTravelling(true)
  asked.tell()
  if (isPictured) setMoving(true)
  const [path, draw] = [
    shown,
    () => {
      startTransition(() => {
        if (isPictured) addTransitionType('page')
        follow()
      })
    },
  ]
  /* drawing a page stops everything for a moment, and a lens on its way would be seen to stick */
  if (document.querySelector(LENS)) window.setTimeout(draw, HEAD_START_MS)
  else draw()
  void showLate(path, follow)
}
async function showLate(path: string, follow: () => void): Promise<void> {
  const late = await Promise.race([
    coming.whole().then(() => false),
    new Promise<boolean>(done => {
      window.setTimeout(done, LATE_MS, true)
    }),
  ])
  if (!late) return
  await coming.code().catch(() => undefined)
  /* a part of a page has to be there before the window can go to it */
  if (path === shown && !location.hash && travelling) follow()
}
window.addEventListener('popstate', () => {
  /* a page that was asked for and never came must not send this one to its top */
  toTop = false
  dress()
  tell()
})
/* another tab hid the names or showed them */
window.addEventListener('storage', () => {
  dress()
})

const ARRIVING_MS = 260
/** The page asked for is on screen: stops the waiting line, and starts at the top unless the browser went back. */
export function arrive(): void {
  const isPlainTurn = travelling && !document.documentElement.classList.contains('moving')
  setTravelling(false)
  settle()
  if (toTop) toAnchor()
  toTop = false
  if (!isPlainTurn) return
  window.clearTimeout(arriving)
  arriving = window.setTimeout(() => {
    arriving = 0
  }, ARRIVING_MS)
  unfold()
}

/** Part of an address as it reads. One that was cut or typed wrong stays as it is, so its page still opens. */
function readable(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}
/** The part of the page the address names. */
export const anchor = (): string => readable(location.hash.slice(1))

const ROW_HEIGHT = 90
const GLOW_MS = 1600

/** To the part of the page the address names, or to its start. One row among many lights up for a moment. */
function toAnchor(): void {
  const part = document.getElementById(anchor())
  if (!part) {
    window.scrollTo(0, 0)
    return
  }
  const row = part.offsetHeight <= ROW_HEIGHT
  part.scrollIntoView({ block: row ? 'center' : 'start' })
  if (row && !calm())
    part.animate([{ backgroundColor: 'var(--accent-soft)' }, { backgroundColor: 'transparent' }], { duration: GLOW_MS, easing: 'ease-in' })
}

/* Links made for the old static pages: learner.html#id=…, read.html?doc=…, index.html#module/learner. */
function fromOldAddress(): string | null {
  const page = /\/(index|learner|guide|paper|how-it-works|read)\.html$/.exec(location.pathname)?.[1]
  const hash = anchor()
  if (page === 'learner') {
    const found = new URLSearchParams(hash)
    const id = found.get('id') ?? ''
    found.delete('id')
    return `/learner/${id}?${found.toString()}`
  }
  if (page === 'read') return `/docs/${new URLSearchParams(location.search).get('doc') ?? ''}`
  if (page === 'how-it-works') return '/how'
  if (page === 'guide' || page === 'paper') return `/${page}${hash ? `?module=${hash}` : ''}`
  const [module, learner] = hash.split('/')
  if (learner && (page === 'index' || location.pathname === '/')) return `/results?module=${module ?? ''}&open=${learner}`
  /* the results were the first page once, with what they show in its address */
  if (location.pathname === '/' && /[?&](?!module=)\w+=/.test(location.search)) return `/results${location.search}`
  return page ? '/' : null
}
const moved = fromOldAddress()
if (moved) history.replaceState(null, '', moved)

/** The present address with its names covered, or open again. */
export function dress(): void {
  const now = location.pathname + location.search + location.hash
  const next = (isHidden() ? cover : uncover)(now)
  if (next !== now) history.replaceState(null, '', next)
}
dress()
/** An address of the site as it may be seen now. */
export const dressed = (address: string): string => (isHidden() ? cover(address) : address)

export interface Route {
  path: string
  query: URLSearchParams
}
let current = ''
let route: Route = { path: '/', query: new URLSearchParams() }
function read(): Route {
  const now = location.pathname + location.search
  if (now !== current) {
    current = now
    route = { path: readable(uncover(location.pathname)), query: queryNow() }
  }
  return route
}
export function useRoute(): Route {
  const [now, setNow] = useState(read)
  useEffect(() => {
    const follow = () => {
      setNow(read())
    }
    follow()
    watchers.add(follow)
    return () => {
      watchers.delete(follow)
    }
  }, [])
  return now
}

/** The path that was asked for last, at once; `useRoute` has it when its page is there. */
export const useAsked = () => useSyncExternalStore(asked.watch, () => askedPath)

/** `glide`: what is still on the page moves to its new place. Not for a field being typed in. */
export function go(address: string, { replace = false, keepScroll = false, glide = false } = {}): void {
  const href = dressed(address)
  const samePage = new URL(href, location.href).pathname === location.pathname
  if (!samePage && isOld()) {
    location.assign(href)
    return
  }
  /* a press on the page that is open is no step of its own: one press of Back still leaves it */
  const isHere = new URL(href, location.href).href === location.href
  if (isHere && travelling) return
  history[replace || isHere ? 'replaceState' : 'pushState'](null, '', href)
  if (!samePage) toTop = !keepScroll
  tell(glide)
  if (samePage && location.hash) requestAnimationFrame(toAnchor)
}

/** The query as asked for last. A change starts from it and not from what is drawn, so a quick second one keeps the first. */
export const queryNow = () => new URLSearchParams(uncover(location.search))

/** `base` with these query values set; an empty value takes the name away. */
export function withQuery(base: string, query: URLSearchParams, changes: Record<string, string | null | undefined>): string {
  const next = new URLSearchParams(query)
  for (const [name, value] of Object.entries(changes))
    if (value) next.set(name, value)
    else next.delete(name)
  const text = next.toString().replaceAll('%2F', '/')
  return text ? `${base}?${text}` : base
}

/** A click that opens the link here, not in a new tab. */
export const isPlain = (event: MouseEvent) =>
  !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string
  /** the next page opens as far down as this one is */
  keepScroll?: boolean
}
export function Link({ href, onClick, keepScroll = false, ...rest }: LinkProps) {
  const hidden = useHidden()
  const isOutside = /^[a-z][\w+.-]*:/i.test(href)
  if (isOutside && hidden && leadsTo(href)) return <a {...rest} role="link" tabIndex={0} aria-disabled="true" data-closed="" />
  if (isOutside) return <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} {...rest} />
  if (href.startsWith('#')) return <a href={href} onClick={onClick} {...rest} />
  return (
    <a
      href={hidden ? cover(href) : href}
      onClick={event => {
        onClick?.(event)
        if (!isPlain(event)) return
        event.preventDefault()
        go(href, { keepScroll })
      }}
      {...rest}
    />
  )
}
