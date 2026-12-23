// What was there for the first time, on small panes of glass over the commit it came with.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { Grown } from '@/lib/dto'
import { MILESTONE_LOOK } from '@/lib/enums'
import { useWords } from '@/lib/words'
import { LANE, type Sign } from '@/modules/growth/lib/signs'

interface SignsProps {
  signs: readonly Sign[]
  grown: Grown
  /** the step the page shows */
  at: number
  height: number
  /** how high the water stands at a place */
  upAt: (x: number) => number
  onPick: (step: number) => void
}
const [TOP, PANE] = [10, 32]

export function Signs({ signs, grown, at, height, upAt, onPick }: SignsProps) {
  const { t, clock } = useWords()
  return (
    <ul className="tank-signs" aria-label={t('grow.firsts')}>
      {signs.map(({ firsts, x, left, lane, named }) => {
        const top = TOP + lane * LANE
        const down = Math.max(0, height - upAt(x) - top - PANE)
        return (
          <li key={firsts[0]?.key} data-on={firsts.some(first => first.at <= at) || undefined}>
            <i className="tank-stem" style={{ translate: `${x}px ${top + PANE}px`, scale: `1 ${down / height}` }} />
            <div className="tank-sign" style={{ translate: `${left}px ${top}px` }}>
              {firsts.map(first => {
                const [icon, hue] = MILESTONE_LOOK[first.key]
                const [name, step] = [t(`grow.first.${first.key}`), grown.steps[first.at]]
                return (
                  <button
                    key={first.key}
                    type="button"
                    data-on={first.at <= at || undefined}
                    data-testid={`grow-sign-${first.key}`}
                    aria-label={name}
                    style={{ '--b': hue }}
                    onClick={() => {
                      onPick(first.at)
                    }}
                    {...callout({ title: name, value: step ? clock(step.at) : '', note: step?.title ?? '', icon, hue })}
                  >
                    <Icon name={icon} />
                    {named && <span>{name}</span>}
                  </button>
                )
              })}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
