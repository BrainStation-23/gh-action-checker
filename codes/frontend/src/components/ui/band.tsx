// How good a result is, as a chip. The icon says it too, so it never rests on colour alone.
import type { ReactNode } from 'react'

import type { Tone } from '@/lib/dto'
import { Icon } from '@/components/ui/icon'
import { bandIcon } from '@/lib/signs'

export function Band({ tone, children }: { tone: Tone | undefined; children: ReactNode }) {
  const known = tone ?? 'grey'
  return (
    <span className={`chip tone-${known}`}>
      <Icon name={bandIcon(known)} />
      {children}
    </span>
  )
}
