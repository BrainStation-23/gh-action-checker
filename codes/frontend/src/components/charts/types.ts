import type { ReactNode } from 'react'

/** A named amount in a colour: a slice, a segment, a tile. */
export interface Amount<Key extends string = string> {
  key: Key
  label: string
  value: number
  hue: string
  icon?: string
}

/** A place on one side of a grid. */
export interface Axis<Key extends string | number = string> {
  key: Key
  label: ReactNode
  /** the same in plain words, for the tip and a screen reader */
  says: string
}
