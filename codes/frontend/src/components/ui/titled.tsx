import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

/** The heading of a group of cards, with its sign before it. */
export const GroupName = ({ icon, children }: { icon: string; children: ReactNode }) => (
  <h2 className="group-name titled">
    <span className="well">
      <Icon name={icon} />
    </span>
    <span>{children}</span>
  </h2>
)
