import { type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { warm } from '@/lib/warmth'

/** Marks as a bar: what was earned out of what an item is worth. Without a tone it is as warm as its share. */
export const Meter = ({ share, tone }: { share: number; tone?: string }) => (
  <span className={`meter ${tone ?? ''}`} style={tone ? undefined : { '--b': warm(share) }} aria-hidden="true">
    <i style={{ '--v': Math.min(1, share) }} />
  </span>
)

export const Empty = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) => (
  <div className="empty">
    <Icon name={icon} />
    <b>{title}</b>
    {children}
  </div>
)
