// The models a repo names, each with who made it and how sure that is: signed on a commit, set for a tool, or only
// mentioned in a file.
import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import type { Activity, ModelFound } from '@/lib/dto'
import { SOURCE_ICON } from '@/lib/enums'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'

const SURE = 'signed'

function useSourceText(): (model: ModelFound) => string {
  const { translate } = useWords()
  return ({ source, count }) => translate(`ai.source.${source}.n`, { n: count })
}

export function Models({
  activity,
  models,
  samples,
}: {
  activity: Pick<Activity, 'makers'>
  models: readonly ModelFound[]
  samples?: (model: ModelFound) => ReactNode
}) {
  const { translate } = useWords()
  const said = useSourceText()
  const box = useShuffle<HTMLUListElement>(models.map(model => `${model.model}${model.source}`).join())
  if (!models.length) return <p className="note">{translate('ai.models.none')}</p>
  return (
    <ul className="models" ref={box}>
      {models.map(model => {
        const maker = activity.makers[model.maker]
        return (
          <li
            key={`${model.model}${model.source}`}
            data-row={`${model.model}${model.source}`}
            data-sure={model.source === SURE || undefined}
            {...callout({
              title: model.model,
              value: maker?.name ?? '',
              note: said(model),
              icon: SOURCE_ICON[model.source],
              hue: model.source === SURE ? 'hue-chart-1' : 'hue-chart-rest',
            })}
          >
            <Icon name={maker?.icon ?? 'chip'} className="tool" />
            <b>{model.model}</b>
            <small>
              <Icon name={SOURCE_ICON[model.source]} />
              <Rolling text={said(model)} />
            </small>
            {samples && <span className="samples">{samples(model)}</span>}
          </li>
        )
      })}
    </ul>
  )
}
