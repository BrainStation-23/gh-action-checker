// The frame every chart sits in: a title, a line of what it shows, the chart.
import { type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

export function Panel({
  id,
  icon,
  title,
  note,
  wide = false,
  children,
}: {
  id?: string
  icon: string
  title: string
  note: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <section id={id} className={`panel ${wide ? 'wide' : ''}`}>
      <header>
        <h2 className="titled">
          <span className="well">
            <Icon name={icon} />
          </span>
          {title}
        </h2>
        <p>{note}</p>
      </header>
      {children}
    </section>
  )
}
