import type { DigestName, Picture, Veil } from '@/lib/enums.generated'

/** One thing in a picture. What the server leaves out is empty (codes/backend/app/modules/reports/digests/model.py). */
export interface DigestMark {
  key: string
  name: string
  /** its number, written out */
  text?: string
  value?: number
  /** where it begins, for one that goes on from another */
  start?: number
  note?: string
  icon?: string
  /** a colour of styles/tokens.css by its name; without one it is as warm as its heat */
  hue?: string
  heat?: number
  repo?: string
  href?: string
  parts?: DigestMark[]
  /** what its number counts, when that can be hidden */
  counts?: Veil
}
export interface DigestPart {
  key: string
  picture: Picture
  icon: string
  title: string
  says: string
  marks: DigestMark[]
  axes?: DigestMark[]
  /** the same of all its numbers */
  counts?: Veil
}
/** A drawn report: the page and every file are made from it. */
export interface Digest {
  name: DigestName
  key: string
  title: string
  about: string
  says: string
  more: string
  checked: string
  score?: DigestMark
  repo?: string
  parts?: DigestPart[]
  left?: string[]
}
