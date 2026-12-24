// How the work with AI shows in each repo: every way that found something, by how much it proves, with its name and number.
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { Activity, RepoActivity, Way } from '@/lib/dto'
import { WorkTags } from '@/components/ui/work-tags'
import { callout } from '@/lib/callout'
import { STRENGTH_HUE, STRENGTHS } from '@/lib/enums'
import type { Strength } from '@/lib/enums.generated'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useOnlyWith } from '@/lib/scope'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import type { Row } from '@/modules/activity/lib/activity'
import { waysOf } from '@/modules/activity/lib/ai'

const HINT = 'hint'

export function StrengthMark({ strength }: { strength: Strength }) {
  const { translate } = useWords()
  return (
    <span
      className="strength"
      data-strength={strength}
      {...callout({
        title: translate(`ai.strength.${strength}`),
        note: translate(`ai.strength.${strength}.text`),
        hue: STRENGTH_HUE[strength],
      })}
    >
      {translate(`ai.strength.${strength}`)}
    </span>
  )
}

function StrengthKey() {
  const { translate } = useWords()
  return (
    <ul className="strengths">
      {STRENGTHS.values.map(strength => (
        <li key={strength}>
          <span className="strength" data-strength={strength}>
            {translate(`ai.strength.${strength}`)}
          </span>
          {translate(`ai.strength.${strength}.text`)}
        </li>
      ))}
    </ul>
  )
}

export function WayMark({ way, count }: { way: Way; count?: number }) {
  const { translate, full } = useWords()
  const [name, amount] = [translate(`ai.way.${way.key}`), count === undefined ? '' : full(count)]
  return (
    <li
      className="way"
      data-strength={count === undefined ? undefined : way.strength}
      {...callout({
        title: name,
        ...(amount && { value: amount }),
        note: translate(`ai.way.${way.key}.text`),
        icon: way.icon,
        hue: STRENGTH_HUE[way.strength],
        rows: [{ label: translate('ai.sureness'), value: translate(`ai.strength.${way.strength}`) }],
      })}
    >
      <Icon name={way.icon} />
      <span>{name}</span>
      {amount && <b data-counts={way.gives === 'commit' ? 'commit' : undefined}>{amount}</b>}
    </li>
  )
}

/** What a repo is worked on with, in a line: the tools and models that are more than a hint, and how sure that is. */
export function Conclusion({ activity, repo }: { activity: Activity; repo: RepoActivity }) {
  const { translate } = useWords()
  const more = <Found extends { strength: Strength }>(found: readonly Found[]) => {
    const sure = found.filter(one => one.strength !== HINT)
    return sure.length ? sure : found
  }
  const used = more(repo.tools)
  const tools = activity.tools.filter(tool => used.some(one => one.key === tool.key))
  const models = [...new Map(more(repo.models).map(model => [model.model, model])).values()]
  return (
    <div className="conclusion">
      {tools.map(tool => (
        <span key={tool.key}>
          <Icon name={tool.icon} className="tool" />
          {tool.name}
        </span>
      ))}
      {models.map(model => (
        <span key={model.model}>
          <Icon name={activity.makers[model.maker]?.icon ?? 'chip'} className="tool" />
          {model.model}
        </span>
      ))}
      {!models.length && <small>{translate('ai.models.unnamed')}</small>}
    </div>
  )
}

export function AiWays({ activity, rows }: { activity: Activity; rows: readonly Row[] }) {
  const { translate, full } = useWords()
  const onlyWith = useOnlyWith()
  const box = useShuffle<HTMLUListElement>(rows.map(row => row.learner.id).join())
  return (
    <Panel id="ai-ways" wide icon="search" title={translate('ai.ways')} note={translate('ai.ways.text', { n: activity.ways.length })}>
      <StrengthKey />
      <ul className="way-rows" ref={box}>
        {rows.map(({ learner, repo }) => {
          const { found } = waysOf(activity, repo)
          return (
            <li key={learner.id} data-row={learner.id}>
              <div>
                <Link href={`/learner/${learner.id}?tab=ai`} data-testid={`activity-ways-${learner.id}`}>
                  <Avatar name={learner.name} repo={learner.repo} size="sm" />
                  <span>{nameParts(learner.name).name}</span>
                </Link>
                <div className="whose-tags">
                  <WorkTags learner={learner} linkTo={onlyWith} from="activity-ways" repo />
                </div>
                <p>
                  {repo.surest && <StrengthMark strength={repo.surest} />}
                  <small>
                    <Rolling text={translate('ai.ways.n', { a: full(found.length), b: full(activity.ways.length) })} />
                  </small>
                </p>
              </div>
              <div>
                <Conclusion activity={activity} repo={repo} />
                <ul className="ways">
                  {found.map(way => (
                    <WayMark key={way.key} way={way} count={way.count} />
                  ))}
                </ul>
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
