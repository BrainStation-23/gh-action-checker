// The tokens and the price a repo's log wrote down itself: numbers of finished stages, not a guess.
import { Panel } from '@/components/charts/panel'
import { Legend, StackBar } from '@/components/charts/StackBar'
import type { RepoActivity } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'

const PARTS = ['output', 'input', 'cacheWrite', 'cacheRead'] as const
const HUES = ['hue-tile-sky', 'hue-tile-violet', 'hue-dawn'] as const
const PART_HUE = {
  output: 'hue-dawn',
  input: 'hue-tile-pink',
  cacheWrite: 'hue-tile-violet',
  cacheRead: 'hue-tile-sky',
} as const

/** US dollars, as the log has them, in the language's own digits. */
export function usePrice(): (cost: number) => string {
  const { digits } = useWords()
  return cost => `$${digits(cost.toFixed(2))}`
}

export function Spent({ repo: { spent } }: { repo: RepoActivity }) {
  const { translate, short, full } = useWords()
  const [share, price] = [useShare(), usePrice()]
  if (!spent.stages) return null
  const models = spent.models.map((model, index) => ({
    key: model.model,
    label: `${model.model} ${price(model.cost)}`,
    value: model.cost,
    hue: HUES[index % HUES.length] ?? HUES[0],
  }))
  return (
    <Panel hint="spent" icon="sigma" title={translate('ai.spent')} note={translate('ai.spent.text', { n: spent.stages })}>
      <p className="token-range">
        <b className="figure">{short(spent.output)}</b>
        <span>{translate('ai.spent.output')}</span>
        <b className="figure">{price(spent.cost)}</b>
      </p>
      <StackBar parts={models} says={(part, size) => `${part.label}: ${share(size)}`} />
      <Legend parts={models} />
      <dl className="token-parts">
        {PARTS.map(part => (
          <div key={part}>
            <dt>
              <i className={`dot ${PART_HUE[part]}`} />
              {translate(`ai.spent.${part}`)}
            </dt>
            <dd>{full(spent[part])}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
