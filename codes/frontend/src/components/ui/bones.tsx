// The parts of a loading shape. They wear the classes of the real thing, so its paddings, columns and breakpoints are
// the real ones; lib/ink.ts paints what they mark.
import type { CSSProperties, ReactNode } from 'react'
import { LANGS } from '@/lib/enums'
import type { Lang } from '@/lib/enums.generated'
import { ink, inStep } from '@/lib/ink'

/** Letters of the usual width, in words of the usual length. They are never seen. */
const LETTERS: Record<Lang, string> = { en: 'Learn hold mode di circa erat ', bn: 'কম নামি তার রেখা মনে সাদর ' }
/** How many letters a text has, or how many in English and in Bangla. */
export type Size = number | readonly [english: number, bangla: number]

function fill(size: Size): string {
  const lang = LANGS.or(document.documentElement.lang, 'en')
  const count = typeof size === 'number' ? size : size[lang === 'bn' ? 1 : 0]
  return LETTERS[lang].repeat(Math.ceil(count / LETTERS[lang].length)).slice(0, count)
}
export const times = (count: number, make: (at: number) => ReactNode) => Array.from({ length: count }, (_, at) => make(at))
/** One of a row of different sizes, the same at every visit. */
export const uneven = (at: number, least: number, most: number) => least + ((at * 37 + 11) % (most - least + 1))

interface SayProps {
  as?: 'b' | 'code' | 'h1' | 'h2' | 'h3' | 'legend' | 'p' | 'small' | 'span' | 'time'
  size: Size
  className?: string
}
/** A text still to come. It breaks into lines where the real one does. */
export const Say = ({ as: Tag = 'span', size, className }: SayProps) => (
  <Tag className={className} data-lines>
    {fill(size)}
  </Tag>
)

interface BoneProps {
  /** of the real thing, when it has a size of its own */
  className?: string
  width?: number | string
  height?: number | string
  /** makes a ring of it: how much of it is open */
  hole?: number
  style?: CSSProperties
}
export const Bone = ({ className = '', width, height, hole, style }: BoneProps) => (
  <span className={`bit ${className}`} data-bone data-hole={hole} style={{ width, height, ...style }} />
)
/** A button or a chip, as wide as its signs and its words make it. */
export const Pill = ({ className, size, signs = 1 }: { className: string; size: Size; signs?: number }) => (
  <span className={className} data-bone>
    {times(signs, at => (
      <i key={at} className="i" />
    ))}
    <span>{fill(size)}</span>
  </span>
)

/** One bar by itself, where a word of a row is missing. `says` tells a screen reader what is on its way. */
export const LoneBone = ({ className = '', width, says }: { className?: string; width?: number | string; says?: string }) => (
  <span
    className={`bone ${className}`}
    style={{ width }}
    ref={inStep}
    {...(says ? { role: 'status', 'aria-label': says } : { 'aria-hidden': true })}
  />
)

/** Paints the marked parts of the element it closes, which has to be positioned. Layers of one name follow each other. */
export const Ink = ({ of }: { of?: string }) => <i className="ink" data-of={of} ref={ink} aria-hidden="true" />
