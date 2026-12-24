import { useState } from 'react'
import markUrl from '@/icon.svg?url'
import spriteUrl from '@/sprite.svg?url'
import type { Part, Status } from '@/lib/dto'
import { keyOf, partIcon } from '@/lib/results'
import { useWords } from '@/lib/words'
import { measured } from '@/lib/measured'

const INKED = '/logos/mono/'
/** The address of a picture as it is now. */
const marked = (path: string) => `${path}?${LOGOS_MARK}`

interface IconProps {
  name: string
  className?: string
  /** a picture is there with the first frame, for what opens under the pointer */
  now?: boolean
}
/** A line of the sprite, or a picture when the name is a path. A logo of one colour wears the text's own. */
export function Icon({ name, className = '', now = false }: IconProps) {
  if (name.startsWith(INKED))
    return <span className={`i inked ${className}`} {...measured({ logo: `url("${marked(name)}")` })} aria-hidden="true" />
  if (name.startsWith('/')) return <Picture key={name} src={name} className={className} now={now} />
  return (
    <svg className={`i ${className}`} data-i={name} aria-hidden="true">
      <use href={`${spriteUrl}#${name}`} />
    </svg>
  )
}

/** The app's own sign. */
export const Mark = () => <img src={markUrl} alt="" width="26" height="26" loading="lazy" />

/* A picture that is not lazy would hold a whole page back in React until it is there. */
function Picture({ src, className, now }: { src: string; className: string; now: boolean }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <Icon name="cube" className={className} />
  return (
    <img
      className={`i logo ${className}`}
      src={marked(src)}
      alt=""
      width="18"
      height="18"
      {...(now ? { decoding: 'sync' } : { loading: 'lazy' })}
      onError={() => {
        setBroken(true)
      }}
    />
  )
}

export const StatusIcon = ({ status }: { status: Status }) => <Icon name={`s-${status}`} className={`st ${status}`} />

/** One part of a check: a linter, a scanner, a document. */
export function PartIcon({ part }: { part: Part }) {
  const { site } = useWords()
  return <Icon name={partIcon(site, keyOf(part))} className="part-icon" />
}
