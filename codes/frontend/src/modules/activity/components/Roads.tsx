// How far the work of each repo got: the stages of its method, part by part, and the boxes ticked in its plans.
import { DotMeter } from '@/components/charts/DotMeter'
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { WorkTags } from '@/components/ui/work-tags'
import { callout } from '@/lib/callout'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useOnlyWith } from '@/lib/scope'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import type { Row } from '@/modules/activity/lib/activity'
import { phasesOf, type PhasePart } from '@/modules/activity/lib/ai'
import { warmOnRoad } from '@/lib/warmth'

const BOXES = 'var(--tile-violet)'

/** One part of the method: a stop for each stage, its name and how many are done. */
function Phase({ part, from, all }: { part: PhasePart; from: number; all: number }) {
  const { t, full } = useWords()
  const { phase, done, stages } = part
  const [name, count] = [t(`ai.phase.${phase}`), t('of', { a: full(done), b: full(stages.length) })]
  const card = { title: name, value: count, rows: stages.map(([stage, state]) => ({ label: stage, value: t(`ai.state.${state}`) })) }
  return (
    <li style={{ flexGrow: stages.length }} {...callout(card)}>
      <span className="stops" aria-hidden="true">
        {stages.map(([stage, state], at) => (
          <i key={`${stage}${at}`} data-state={state} style={{ '--b': warmOnRoad((from + at) / Math.max(1, all - 1)), '--i': from + at }} />
        ))}
      </span>
      <span>
        {name} <b>{count}</b>
      </span>
    </li>
  )
}

export function Roads({ rows }: { rows: readonly Row[] }) {
  const { t, full } = useWords()
  const onlyWith = useOnlyWith()
  const box = useShuffle<HTMLUListElement>(rows.map(row => row.learner.id).join())
  if (!rows.some(({ repo }) => repo.stages.length || repo.boxes.of)) return null
  return (
    <Panel id="ai-roads" wide icon="route" title={t('ai.road')} note={t('ai.road.text')}>
      <ul className="roads" ref={box}>
        {rows.map(({ learner, repo: { stages, boxes } }) => {
          const [road] = stages
          const parts = road ? phasesOf(road) : []
          const before = (at: number) => parts.slice(0, at).reduce((sum, part) => sum + part.stages.length, 0)
          return (
            <li key={learner.id} data-row={learner.id}>
              <div>
                <Link href={`/learner/${learner.id}?tab=ai`} data-testid={`activity-road-${learner.id}`}>
                  <Avatar name={learner.name} repo={learner.repo} size="sm" />
                  <span>{nameParts(learner.name).name}</span>
                </Link>
                <div className="whose-tags">
                  <WorkTags learner={learner} linkTo={onlyWith} from="activity-roads" repo />
                </div>
              </div>
              {road ? (
                <ol className="phases">
                  {parts.map((part, at) => (
                    <Phase key={part.phase} part={part} from={before(at)} all={road.of} />
                  ))}
                </ol>
              ) : (
                <small>{t('ai.road.none')}</small>
              )}
              {road && <b>{t('ai.road.n', { a: full(road.done), b: full(road.of) })}</b>}
              <p>
                {boxes.of ? (
                  <>
                    <DotMeter share={boxes.done / boxes.of} hue={BOXES} />
                    {t('ai.boxes.n', { a: full(boxes.done), b: full(boxes.of) })}
                  </>
                ) : (
                  t('ai.boxes.none')
                )}
              </p>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
