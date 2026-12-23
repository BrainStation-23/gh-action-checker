// The head of a page: its sign in its own colour, its name, one line on what it is for, and its tools at the end.
import { type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { pageHue } from '@/lib/pages'

export const PageSign = ({ icon }: { icon: string }) => (
  <span className="hue page-sign" style={{ '--b': pageHue(icon) }}>
    <Icon name={icon} />
  </span>
)

interface PageHeadProps {
  icon: string
  title: string
  lede: string
  children?: ReactNode
}
export const PageHead = ({ icon, title, lede, children }: PageHeadProps) => (
  <header className="page-head">
    <PageSign icon={icon} />
    <h1>{title}</h1>
    <p>{lede}</p>
    {children && <div className="page-tools">{children}</div>}
  </header>
)
