// A column per day, cut into the kinds that make it up.
import { useCallback } from 'react'
import type { Amount } from '@/components/charts/types'
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import type { Veil } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
import { useShuffle } from '@/lib/shuffle'
import { useWidth } from '@/lib/width'

export interface StackColumn {
  key: string
  label: string
  total: string
  parts: readonly Amount[]
  says: string
  card: Callout
}

const LABEL_WIDTH = 62

export function StackColumns({ columns, label, counts }: { columns: readonly StackColumn[]; label: string; counts?: Veil }) {
  const [watch, width] = useWidth<HTMLUListElement>()
  const shuffle = useShuffle<HTMLUListElement>(columns.map(column => column.key).join())
  const hold = useCallback(
    (node: HTMLUListElement | null) => {
      const ends = [shuffle(node), watch(node)]
      return () => {
        for (const end of ends) end?.()
      }
    },
    [shuffle, watch],
  )
  const every = width ? Math.max(1, Math.ceil((columns.length * LABEL_WIDTH) / width)) : columns.length
  const sums = columns.map(column => column.parts.reduce((sum, part) => sum + part.value, 0))
  const most = Math.max(1, ...sums)
  return (
    <ul ref={hold} className="stack-columns" data-counts={counts} aria-label={label}>
      {columns.map((column, index) => (
        <li key={column.key} data-row={column.key} {...callout(column.card)}>
          <span className="sr">{column.says}</span>
          <span data-point className="pile pc-tall" {...measured({ tall: ((sums[index] ?? 0) / most) * 100, i: index })} aria-hidden="true">
            {sums[index] ? (
              <b>
                <Rolling text={column.total} />
              </b>
            ) : null}
            {column.parts.map(
              part => part.value > 0 && <i key={part.key} className={`grows ${part.hue}`} {...measured({ grow: part.value })} />,
            )}
          </span>
          <small aria-hidden="true">{index % every === 0 ? column.label : ''}</small>
        </li>
      ))}
    </ul>
  )
}
