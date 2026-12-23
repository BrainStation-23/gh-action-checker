// Lets a page open the search of the whole site, which lives in the bar.
const asked = new EventTarget()
const say = (name: 'open' | 'want') => () => {
  asked.dispatchEvent(new Event(name))
}

export const openFinder = say('open')
/** For a button that opens it: what the search needs is fetched when the pointer or the focus gets there. */
export const warmsFinder = { onPointerEnter: say('want'), onFocus: say('want') }

export function onFinder(open: () => void, want: () => void): () => void {
  asked.addEventListener('open', open)
  asked.addEventListener('want', want)
  return () => {
    asked.removeEventListener('open', open)
    asked.removeEventListener('want', want)
  }
}
/** What the keyboard here writes for the key that opens it. */
export const FINDER_KEYS = /mac|iphone|ipad/i.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'
