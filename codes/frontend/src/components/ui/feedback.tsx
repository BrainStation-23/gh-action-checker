import { type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

/** Marks as a bar: what was earned out of what an item is worth. */
export const Meter = ({ share, tone }: { share: number; tone: string }) => (
  <span className={`meter ${tone}`} aria-hidden="true">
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
