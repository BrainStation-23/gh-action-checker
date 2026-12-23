// Every item on one pane of glass: its category, how much of it was earned as a ring around its sign, and the mark.
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import { useMiddle } from '@/lib/dom'
import type { Item, Learner, Module } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { itemIcon, markOf, toneOf } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

interface ListProps {
  module: Module
  learner: Learner
  /** the item on show; none when all of them are */
  here: string
  itemLink: (key: string) => string
}

function Row({ item, module, learner, here, itemLink }: ListProps & { item: Item }) {
  const { num, site } = useWords()
  const mark = markOf(module, learner, item.key)
  return (
    <Link href={itemLink(item.key)} aria-current={item.key === here ? 'true' : undefined} data-testid={`learner-item-${item.key}`}>
      <span className={`sign-ring ${mark.status}`} {...measured({ v: mark.marks ? mark.earned / mark.marks : 0 })}>
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16" />
          {mark.earned > 0 && <circle cx="18" cy="18" r="16" pathLength="100" className="reach" />}
        </svg>
        <Icon name={itemIcon(site, item.key)} />
      </span>
      <span>{item.title}</span>
      <em>
        <Rolling text={num(mark.earned)} />
        <small>/{num(mark.marks)}</small>
      </em>
    </Link>
  )
}

export function ItemList({ module, learner, here, itemLink }: ListProps) {
  const { translate, num, site } = useWords()
  const { items, categories } = module.scoring
  const track = useMiddle<HTMLDivElement>(here)
  return (
    <nav className="item-list" aria-label={translate('items')}>
      <div className="item-track slides strip" ref={track}>
        {Object.entries(categories).map(([key, kind]) => {
          const mine = items.filter(one => one.category === key)
          if (!mine.length) return null
          const sum = (pick: 'earned' | 'marks') => mine.reduce((total, one) => total + markOf(module, learner, one.key)[pick], 0)
          return (
            <div key={key}>
              <h3
                className={toneOf(kind.tone)}
                tabIndex={0}
                {...callout({
                  title: kind.title,
                  note: [kind.note, translate('hint.ring')].filter(Boolean).join('\n\n'),
                  tone: toneOf(kind.tone),
                })}
              >
                <Icon name={site.icons.categories[key] ?? 'layers'} />
                {kind.title}
                <small>
                  <Rolling text={`${num(sum('earned'))}/${num(sum('marks'))}`} />
                </small>
              </h3>
              {mine.map(one => (
                <Row key={one.key} item={one} module={module} learner={learner} here={here} itemLink={itemLink} />
              ))}
            </div>
          )
        })}
      </div>
    </nav>
  )
}
