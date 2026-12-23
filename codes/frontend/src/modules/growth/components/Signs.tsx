// What was there for the first time, on small panes of glass over the commit it came with.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { Grown } from '@/lib/dto'
import { MILESTONE_LOOK } from '@/lib/enums'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import { LANE, type Sign } from '@/modules/growth/lib/signs'

interface SignsProps {
  signs: readonly Sign[]
  grown: Grown
  /** the step the page shows */
  stepIndex: number
  height: number
  /** how high the water stands at a place */
  upAt: (x: number) => number
  onPick: (step: number) => void
}
const [TOP, PANE] = [10, 32]

export function Signs({ signs, grown, stepIndex, height, upAt, onPick }: SignsProps) {
  const { translate, clock } = useWords()
  return (
    <ul className="tank-signs" aria-label={translate('grow.firsts')}>
      {signs.map(({ firsts, x, left, lane, named }) => {
        const top = TOP + lane * LANE
        const down = Math.max(0, height - upAt(x) - top - PANE)
        return (
          <li key={firsts[0]?.key} data-on={firsts.some(first => first.stepIndex <= stepIndex) || undefined}>
            <i className="tank-stem px-at" {...measured({ x, y: top + PANE, v: down / height })} />
            <div className="tank-sign px-at" {...measured({ x: left, y: top })}>
              {firsts.map(first => {
                const [icon, hue] = MILESTONE_LOOK[first.key]
                const [name, step] = [translate(`grow.first.${first.key}`), grown.steps[first.stepIndex]]
                return (
                  <button
                    key={first.key}
                    type="button"
                    data-on={first.stepIndex <= stepIndex || undefined}
                    data-testid={`grow-sign-${first.key}`}
                    aria-label={name}
                    className={hue}
                    onClick={() => {
                      onPick(first.stepIndex)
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
