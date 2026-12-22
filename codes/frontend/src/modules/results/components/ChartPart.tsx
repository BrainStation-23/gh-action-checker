import { type CSSProperties, type ReactNode } from 'react'
import type { Module } from '@/lib/dto'

type Changes = Record<string, string | null>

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
  style?: CSSProperties
  children?: ReactNode
  testid: string
}

export function Part({ tip, count, onPick, className = '', style, children, testid }: PartProps) {
  return (
    <button
      type="button"
      className={className}
      style={style}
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
