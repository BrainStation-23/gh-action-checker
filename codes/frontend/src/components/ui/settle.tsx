// Cards that keep their place: when one above them grows, shrinks or goes, the ones below slide after it.
import { Component, createRef, type ReactNode } from 'react'
import { calm } from '@/lib/dom'

interface SettleProps {
  className: string
  children: ReactNode
}
type Tops = ReadonlyMap<HTMLElement, number>
/** a move adds itself to one that is still on its way */
const MOVE: KeyframeAnimationOptions = { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', composite: 'add' }
const LEAST = 2

export class Settle extends Component<SettleProps> {
  private readonly box = createRef<HTMLDivElement>()

  private tops(): Tops {
    const cards = [...(this.box.current?.children ?? [])].filter(card => card instanceof HTMLElement)
    return new Map(cards.map(card => [card, card.offsetTop]))
  }
  override getSnapshotBeforeUpdate(): Tops {
    return this.tops()
  }
  override componentDidUpdate(_props: SettleProps, _state: unknown, stood: Tops) {
    if (calm() || !this.box.current) return
    const now = this.tops()
    const shift = this.box.current.getBoundingClientRect().top - this.box.current.offsetTop
    /* on a page that is scrolled the browser holds the first card in sight where it is */
    const first = window.scrollY > 0 ? [...now].find(([card, top]) => top + card.offsetHeight + shift > 0)?.[0] : undefined
    const held = first ? (stood.get(first) ?? 0) - (now.get(first) ?? 0) : 0
    for (const [card, top] of now) {
      const was = stood.get(card)
      const way = was === undefined ? 0 : was - top - held
      if (Math.abs(way) < LEAST || top + shift > window.innerHeight || top + card.offsetHeight + shift < 0) continue
      card.animate([{ translate: `0 ${way}px` }, { translate: '0 0' }], MOVE)
    }
  }
  override render() {
    return (
      <div ref={this.box} className={this.props.className}>
        {this.props.children}
      </div>
    )
  }
}
