// The tokens and the price a repo's log wrote down itself: numbers of finished stages, not a guess.
import { Panel } from '@/components/charts/panel'
import { Legend, StackBar } from '@/components/charts/StackBar'
import type { RepoActivity } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'

const PARTS = ['output', 'input', 'cacheWrite', 'cacheRead'] as const
const HUES = ['var(--tile-sky)', 'var(--tile-violet)', 'var(--dawn)'] as const
const PART_HUE = {
  output: 'var(--dawn)',
  input: 'var(--tile-pink)',
  cacheWrite: 'var(--tile-violet)',
  cacheRead: 'var(--tile-sky)',
} as const

/** US dollars, as the log has them, in the language's own digits. */
export function usePrice(): (cost: number) => string {
  const { digits } = useWords()
  return cost => `$${digits(cost.toFixed(2))}`
}

export function Spent({ repo: { spent } }: { repo: RepoActivity }) {
  const { t, short, full } = useWords()
  const [share, price] = [useShare(), usePrice()]
  if (!spent.stages) return null
  const models = spent.models.map((model, at) => ({
    key: model.model,
    label: `${model.model} ${price(model.cost)}`,
    value: model.cost,
    hue: HUES[at % HUES.length] ?? HUES[0],
  }))
  return (
    <Panel hint="spent" icon="sigma" title={t('ai.spent')} note={t('ai.spent.text', { n: spent.stages })}>
      <p className="token-range">
        <b className="figure">{short(spent.output)}</b>
        <span>{t('ai.spent.output')}</span>
        <b className="figure">{price(spent.cost)}</b>
      </p>
      <StackBar parts={models} says={(part, size) => `${part.label}: ${share(size)}`} />
      <Legend parts={models} />
      <dl className="token-parts">
        {PARTS.map(part => (
          <div key={part}>
            <dt>
              <i className="dot" style={{ '--b': PART_HUE[part] }} />
              {t(`ai.spent.${part}`)}
            </dt>
            <dd>{full(spent[part])}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
