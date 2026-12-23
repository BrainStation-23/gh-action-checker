// The parts of a loading shape. They wear the classes of the real thing, so its paddings, columns and breakpoints are
// the real ones; lib/ink.ts paints what they mark.
import type { ReactNode } from 'react'
import { LANGS } from '@/lib/enums'
import type { Lang } from '@/lib/enums.generated'
import { ink, inStep } from '@/lib/ink'
import { measured } from '@/lib/measured'

/** Letters of the usual width, in words of the usual length. They are never seen. */
const LETTERS: Record<Lang, string> = { en: 'Learn hold mode di circa erat ', bn: 'কম নামি তার রেখা মনে সাদর ' }
/** How many letters a text has, or how many in English and in Bangla. */
export type Size = number | readonly [english: number, bangla: number]

function fill(size: Size): string {
  const lang = LANGS.or(document.documentElement.lang, 'en')
  const count = typeof size === 'number' ? size : size[lang === 'bn' ? 1 : 0]
  return LETTERS[lang].repeat(Math.ceil(count / LETTERS[lang].length)).slice(0, count)
}
export const times = (count: number, make: (index: number) => ReactNode) => Array.from({ length: count }, (_, index) => make(index))
/** One of a row of different sizes, the same at every visit. */
export const uneven = (index: number, least: number, most: number) => least + ((index * 37 + 11) % (most - least + 1))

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

/** In pixels, or in percent of what it stands in. */
type Length = number | `${number}%`
const unitOf = (side: 'wide' | 'tall', size?: Length) => (size === undefined ? '' : `${typeof size === 'number' ? 'px' : 'pc'}-${side}`)
const countOf = (size?: Length) => (typeof size === 'string' ? parseFloat(size) : size)

interface BoneProps {
  /** of the real thing, when it has a size of its own */
  className?: string
  width?: Length
  height?: Length
  /** makes a ring of it: how much of it is open */
  hole?: number
  /** numbers for its class */
  sizes?: Parameters<typeof measured>[0]
}
export const Bone = ({ className = '', width, height, hole, sizes }: BoneProps) => (
  <span
    className={`bit ${className} ${unitOf('wide', width)} ${unitOf('tall', height)}`}
    data-bone
    data-hole={hole}
    {...measured({ breadth: countOf(width), tall: countOf(height), ...sizes })}
  />
)
/** A button or a chip, as wide as its signs and its words make it. */
export const Pill = ({ className, size, signs = 1 }: { className: string; size: Size; signs?: number }) => (
  <span className={className} data-bone>
    {times(signs, index => (
      <i key={index} className="i" />
    ))}
    <span>{fill(size)}</span>
  </span>
)

/** One bar by itself, where a word of a row is missing. `says` tells a screen reader what is on its way. */
export const LoneBone = ({ className = '', width, says }: { className?: string; width?: Length; says?: string }) => (
  <span
    className={`bone ${className} ${unitOf('wide', width)}`}
    {...measured({ breadth: countOf(width) })}
    ref={inStep}
    {...(says ? { role: 'status', 'aria-label': says } : { 'aria-hidden': true })}
  />
)

/** Paints the marked parts of the element it closes, which has to be positioned. Layers of one name follow each other. */
export const Ink = ({ name }: { name?: string }) => <i className="ink" data-of={name} ref={ink} aria-hidden="true" />
