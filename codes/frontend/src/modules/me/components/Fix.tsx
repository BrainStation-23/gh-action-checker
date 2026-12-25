// What to fix first, with a tick for what is done: the marks show at once what the next check could give.
import { useMemo, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { DigestPart, Learner, Module } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { flipped } from '@/lib/numbers'
import { isLost, partId, partsOf, projected } from '@/lib/results'
import { useWords } from '@/lib/words'
import { Fixes } from '@/modules/reports/components/digest/Fixes'

const NONE: ReadonlySet<string> = new Set()
/** Every lost part of the items that are ticked. */
const partsIn = (module: Module, learner: Learner, items: ReadonlySet<string>): ReadonlySet<string> =>
  new Set(
    module.scoring.items
      .filter(item => items.has(item.key))
      .flatMap(item =>
        partsOf(module, learner, item)
          .parts.filter(isLost)
          .map(part => partId(item, part)),
      ),
  )

interface FixProps {
  module: Module
  learner: Learner
  part: DigestPart
}
export function Fix({ module, learner, part }: FixProps) {
  const { translate, num } = useWords()
  const [done, setDone] = useState(NONE)
  const next = useMemo(() => projected(module, learner, partsIn(module, learner, done)), [module, learner, done])
  return (
    <Panel id="part-fix" icon={part.icon} title={part.title} note={part.says} wide>
      <div className="me-gain" data-on={done.size > 0 || undefined} aria-live="polite">
        <span className="me-track" aria-hidden="true">
          <i className="as-wide next" {...measured({ v: next.percent / 100 })} />
          <i className="as-wide now" {...measured({ v: learner.percent / 100 })} />
        </span>
        <p>
          <span>{translate(done.size ? 'me.then' : 'me.now')}</span>
          <b className="figure">
            <Rolling text={`${num(next.percent)}%`} counts />
          </b>
        </p>
        <p className="me-hint">
          {done.size ? `${translate(next.passes ? 'try.passes' : 'try.open')} ${translate('me.next')}` : translate('me.tick')}
        </p>
        {done.size > 0 && (
          <Button
            look="quiet"
            icon="undo"
            data-testid="me-clear"
            onClick={() => {
              setDone(NONE)
            }}
          >
            {translate('clear')}
          </Button>
        )}
      </div>
      <Fixes
        part={part}
        tick={({ key, name }) => (
          <button
            type="button"
            className="me-tick"
            role="checkbox"
            aria-checked={done.has(key)}
            aria-label={translate('me.tick.one', { name })}
            data-testid={`me-tick-${key}`}
            onClick={() => {
              setDone(now => flipped(now, key))
            }}
          >
            <Icon name="s-pass" />
            {translate('me.tick.done')}
          </button>
        )}
      />
    </Panel>
  )
}
