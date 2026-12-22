// The address says what is on screen: a path and its query. Links are plain <a>, so a new tab always works.
import { startTransition, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

const watchers = new Set<() => void>()
const tell = () => {
  for (const one of watchers) one()
}
window.addEventListener('popstate', () => {
  startTransition(tell)
})

/* Links made for the old static pages: learner.html#id=…, read.html?doc=…, index.html#module/learner. */
function fromOldAddress(): string | null {
  const page = /\/(index|learner|guide|paper|how-it-works|read)\.html$/.exec(location.pathname)?.[1]
  const hash = decodeURIComponent(location.hash.slice(1))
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
  if (learner && location.pathname === '/') return `/?module=${module ?? ''}&open=${learner}`
  return page ? '/' : null
}
const moved = fromOldAddress()
if (moved) history.replaceState(null, '', moved)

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
    route = { path: decodeURIComponent(location.pathname), query: new URLSearchParams(location.search) }
  }
  return route
}
export const useRoute = (): Route =>
  useSyncExternalStore(one => {
    watchers.add(one)
    return () => watchers.delete(one)
  }, read)

export function go(href: string, { replace = false, keepScroll = false } = {}): void {
  const samePage = new URL(href, location.href).pathname === location.pathname
  history[replace ? 'replaceState' : 'pushState'](null, '', href)
  startTransition(tell)
  if (!samePage && !keepScroll) window.scrollTo(0, 0)
}

/** `base` with these query values set; an empty value takes the name away. */
export function withQuery(base: string, query: URLSearchParams, changes: Record<string, string | null | undefined>): string {
  const next = new URLSearchParams(query)
  for (const [name, value] of Object.entries(changes))
    if (value) next.set(name, value)
    else next.delete(name)
  const text = next.toString().replaceAll('%2F', '/')
  return text ? `${base}?${text}` : base
}

export function follow(event: MouseEvent<HTMLAnchorElement>, href: string): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  go(href)
}

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  if (/^[a-z][\w+.-]*:/i.test(href)) return <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} {...rest} />
  if (href.startsWith('#')) return <a href={href} onClick={onClick} {...rest} />
  return (
    <a
      href={href}
      onClick={event => {
        onClick?.(event)
        follow(event, href)
      }}
      {...rest}
    />
  )
}
