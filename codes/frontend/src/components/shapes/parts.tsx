// What the loading shapes of several pages have in them. A size is how many letters a text has, or how many in English
// and in Bangla.
import type { ReactNode } from 'react'
import { Bone, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'
import { measured } from '@/lib/measured'

export const Sign = () => <Bone className="hue page-sign" />

export const Title = ({ size }: { size: Size }) => (
  <h2 className="titled">
    <Bone className="well" />
    <Say size={size} />
  </h2>
)

export const PageHead = ({ title, lede, children }: { title: Size; lede: Size; children?: ReactNode }) => (
  <header className="page-head">
    <Sign />
    <Say as="h1" size={title} />
    <Say as="p" size={lede} />
    {children && <div className="page-tools">{children}</div>}
  </header>
)

/** A row of choices on one track, the first of them chosen. */
export const Track = ({ sizes, className = '' }: { sizes: readonly Size[]; className?: string }) => (
  <div className={`seg ${className}`} data-cut>
    {sizes.map((size, index) => (
      <a key={index} aria-current={index ? undefined : 'true'}>
        <Bone className="i" />
        {size !== 0 && <Say size={size} />}
      </a>
    ))}
  </div>
)

export const Choose = ({ size }: { size: Size }) => <Pill className="btn plain" size={size} signs={2} />

/** The bar of glass a page's filters stand on: the button that opens them, and how many are shown. */
export const FilterShape = ({ count, children }: { count: Size; children?: ReactNode }) => (
  <div className="filter-bar glass">
    <div className="filter-line">
      <Pill className="btn plain" size={[6, 6]} signs={1} />
      {children}
      <span className="count">
        <Say size={count} />
      </span>
    </div>
  </div>
)

export const Facts = ({ facts }: { facts: readonly (readonly [label: Size, note: Size])[] }) => (
  <ul className="facts">
    {facts.map(([label, note], index) => (
      <li key={index} className="fact">
        <p>
          <Say size={label} />
          <Bone className="hue" />
        </p>
        <Say as="b" className="figure" size={3} />
        <Say as="small" size={note} />
      </li>
    ))}
  </ul>
)

export const Bars = ({ count, height }: { count: number; height: number }) => (
  <div className="bit-bars px-tall" {...measured({ tall: height })}>
    {times(count, index => (
      <Bone key={index} height={`${uneven(index, 26, 96)}%`} />
    ))}
  </div>
)

export const Lines = ({ sizes }: { sizes: readonly Size[] }) => sizes.map((size, index) => <Say key={index} as="p" size={size} />)

export const Named = ({ size, sign = 'i' }: { size: Size; sign?: string }) => (
  <>
    <Bone className={sign} />
    <Say size={size} />
  </>
)
