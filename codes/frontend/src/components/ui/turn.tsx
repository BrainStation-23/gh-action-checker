// The one before this page and the one after it, among its neighbours; each is named in the callout.
import { Icon } from '@/components/ui/icon'
import type { Option } from '@/components/ui/select'
import { comeFrom, go, isPlain, Link } from '@/lib/router'
import { useWords } from '@/lib/words'

interface TurnProps {
  /** the neighbours in their order; the value of each is its address */
  places: readonly Option[]
  here: string
  testid: string
  /** called just before the page turns */
  onGo?: () => void
  keepScroll?: boolean
}

/** Opens a neighbour from a list: it comes in from the side it stands on. */
export function turnTo(next: string | undefined, { places, here, onGo, keepScroll = false }: Omit<TurnProps, 'testid'>): void {
  if (!next || next === here) return
  const at = (href: string) => places.findIndex(one => one.value === href)
  comeFrom(at(next) < at(here) ? 'before' : 'after')
  onGo?.()
  go(next, { keepScroll })
}

export function Turn({ places, here, testid, onGo, keepScroll = false }: TurnProps) {
  const { t, digits } = useWords()
  const at = places.findIndex(one => one.value === here)
  if (places.length < 2 || at < 0) return null
  const step = (side: 'before' | 'after', icon: string, place: Option | undefined) =>
    place ? (
      <Link
        className="btn quiet square"
        href={place.value}
        keepScroll={keepScroll}
        aria-label={`${t(side === 'before' ? 'previous' : 'next')}: ${place.label}`}
        data-tip={place.label}
        data-testid={`${testid}-${side}`}
        onClick={event => {
          if (!isPlain(event)) return
          comeFrom(side)
          onGo?.()
        }}
      >
        <Icon name={icon} />
      </Link>
    ) : (
      <span className="btn quiet square" aria-hidden="true">
        <Icon name={icon} />
      </span>
    )
  return (
    <div className="turn">
      {step('before', 'prev', places[at - 1])}
      <small>{t('turn', { a: digits(at + 1), b: digits(places.length) })}</small>
      {step('after', 'next', places[at + 1])}
    </div>
  )
}
