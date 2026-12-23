import type { Changes } from '@/modules/results/lib/state'
import { type ReactNode } from 'react'
import type { Module } from '@/lib/dto'
import { measured } from '@/lib/measured'

export interface ChartProps {
  module: Module
  open: string
  onOpen: (id: string) => void
  onFilter: (changes: Changes) => void
}

interface PartProps {
  tip: string
  count: number
  onPick: () => void
  className?: string
  /** how much of its bar it takes, beside the others */
  grow?: number
  /** how long it is, in percent of its bar */
  long?: number
  children?: ReactNode
  testid: string
}

export function Part({ tip, count, onPick, className = '', grow, long, children, testid }: PartProps) {
  return (
    <button
      type="button"
      className={`${className} ${grow === undefined ? '' : 'grows'} ${long === undefined ? '' : 'pc-long'}`}
      {...measured({ grow, long })}
      disabled={!count}
      data-tip={tip}
      aria-label={tip}
      data-testid={testid}
      onClick={onPick}
    >
      {children}
    </button>
  )
}
