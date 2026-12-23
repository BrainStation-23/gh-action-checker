// Keeps trouble inside one card. Whatever breaks in it, its drawing, its data or its code, leaves the rest of the page
// alone: the card keeps its name and its place, says what happened, and asks again for what failed.
import { Component, Suspense, use, type ComponentType, type ReactNode } from 'react'
import { Bars } from '@/components/shapes/parts'
import { Ink } from '@/components/ui/bones'
import { Icon } from '@/components/ui/icon'
import { TroubleNote, type TroubleProps } from '@/components/ui/trouble'
import { ask } from '@/lib/api'
import type { Answers } from '@/lib/dto'
import { tellFault } from '@/lib/faults'
import { pageHue } from '@/lib/pages'
import { useWords } from '@/lib/words'

interface CatchProps {
  /** what the server's log calls it */
  name: string
  /** what broke is forgotten when this changes, as it is when the children do */
  on?: string
  show: (trouble: TroubleProps) => ReactNode
  children: ReactNode
}
interface CatchState {
  broke: boolean
  error: unknown
  tries: number
  on: string | undefined
  children: ReactNode
}
export class Catch extends Component<CatchProps, CatchState> {
  override state: CatchState = { broke: false, error: null, tries: 0, on: this.props.on, children: this.props.children }
  static getDerivedStateFromProps({ children, on }: CatchProps, now: CatchState): Partial<CatchState> | null {
    if (on !== now.on) return { children, on, broke: false, error: null, tries: 0 }
    return children === now.children ? null : { children, broke: false, error: null }
  }
  static getDerivedStateFromError(error: unknown): Partial<CatchState> {
    return { broke: true, error }
  }
  override componentDidCatch(error: unknown) {
    tellFault(this.props.name, error)
  }
  override componentDidUpdate() {
    if (!this.state.broke && this.state.tries) this.setState({ tries: 0 })
  }
  readonly onShow = (byHand: boolean) => {
    this.setState(({ tries }) => ({ broke: false, error: null, tries: tries + Number(byHand) }))
  }
  override render() {
    const { broke, error, tries } = this.state
    return broke ? this.props.show({ error, tries, onShow: this.onShow }) : this.props.children
  }
}

/** For what a page can do without, a part of a bar say: when it breaks, its place stays empty. */
export const Quiet = ({ id, children }: { id: string; children: ReactNode }) => (
  <Catch name={id} show={() => null}>
    {children}
  </Catch>
)

type Look = 'card' | 'part' | 'bare' | 'line' | 'tile'
const CLASS: Readonly<Record<Look, string>> = { card: 'panel', part: 'part', bare: 'bare', line: 'line', tile: 'panel' }
interface Frame {
  id: string
  icon: string
  title: string
  wide?: boolean
  /** `card`: a card of its own; `part`: a part of one; `bare`: a part without its name; `line`: a row of small things;
   * `tile`: a card of the first page */
  look?: Look
  className?: string
}
interface SafeProps extends Frame {
  /** what stands here until it is there */
  shape?: ReactNode
  children: ReactNode
}

/** The card itself without what is in it. */
function Card({ id, icon, title, wide = false, look = 'card', className = '', children }: Frame & { children: ReactNode }) {
  if (look === 'tile')
    return (
      <li className={`tile ${className} ${pageHue(icon)}`}>
        <section id={id} className="troubled panel" aria-label={title}>
          <header className="tile-name">
            <span className="hue">
              <Icon name={icon} />
            </span>
            <b>{title}</b>
          </header>
          {children}
        </section>
      </li>
    )
  return (
    <section id={id} className={`troubled ${CLASS[look]} ${wide ? 'wide' : ''} ${className}`} aria-label={title}>
      {look !== 'line' && look !== 'bare' && (
        <header>
          <h2 className="titled">
            <span className="well">
              <Icon name={icon} />
            </span>
            {title}
          </h2>
        </header>
      )}
      {children}
    </section>
  )
}

export function Safe({ shape, children, ...frame }: SafeProps) {
  const coming = shape ?? (
    <Card {...frame}>
      <div className="bones" inert>
        <Bars count={frame.wide ? 26 : 12} height={180} />
        <Ink />
      </div>
    </Card>
  )
  return (
    <Suspense fallback={coming}>
      <Catch
        name={frame.id}
        show={trouble => (
          <Card {...frame}>
            <TroubleNote {...trouble} {...((frame.look === 'line' || frame.look === 'bare') && { subject: frame.title })} />
          </Card>
        )}
      >
        {children}
      </Catch>
    </Suspense>
  )
}

/** A card that is safe wherever it stands. `title` is the key of its name. */
export function guarded<Props extends object>(frame: Frame, Shown: ComponentType<Props>) {
  return function Guarded(props: Props) {
    const { translate } = useWords()
    return (
      <Safe {...frame} title={translate(frame.title)}>
        <Shown {...props} />
      </Safe>
    )
  }
}

/** Shows its children once an answer the page itself can do without is here; without it the card says why. */
export function With({ answer, children }: { answer: keyof Answers; children: ReactNode }) {
  use(ask(answer, useWords().lang))
  return children
}
