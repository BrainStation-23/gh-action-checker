import spriteUrl from '@/sprite.svg?url'
import type { Status } from '@/lib/dto'

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <svg className={`i ${className}`} aria-hidden="true">
      <use href={`${spriteUrl}#${name}`} />
    </svg>
  )
}

export const StatusIcon = ({ status }: { status: Status }) => <Icon name={`s-${status}`} className={`st ${status}`} />
