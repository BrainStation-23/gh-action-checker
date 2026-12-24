// How one repo shows AI: the ways that found something, each with the command behind it and where it was found, then the
// ways that found nothing.
import type { WorkProps } from '@/modules/activity/lib/props'
import { Panel } from '@/components/charts/panel'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { Way, WayFound } from '@/lib/dto'
import { STRENGTHS } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Samples } from '@/modules/activity/components/Samples'
import { Conclusion, StrengthMark, WayMark } from '@/modules/activity/components/Ways'
import { waysOf } from '@/modules/activity/lib/ai'

function OpenWay({ way, repo, href }: { way: Way & WayFound } & Omit<WorkProps, 'activity'>) {
  const { translate, full } = useWords()
  return (
    <details className="open-way" data-testid={`learner-way-${way.key}`}>
      <summary>
        <span className="mark">
          <Icon name={way.icon} />
        </span>
        <span>{translate(`ai.way.${way.key}`)}</span>
        <b data-counts={way.gives === 'commit' ? 'commit' : undefined}>{full(way.count)}</b>
        <Icon name="chevron" />
      </summary>
      <p>{translate(`ai.way.${way.key}.text`)}</p>
      <p className="samples">
        <Samples gives={way.gives} samples={way.samples} repo={repo} href={href} />
      </p>
      <div className="by-hand">
        <small>{translate('ai.ways.hand')}</small>
        <code>{way.how}</code>
        <CopyButton text={way.how} label={translate('copy.code')} />
      </div>
    </details>
  )
}

export function LearnerWays({ activity, repo, href }: WorkProps) {
  const { translate, full } = useWords()
  const { found, missed } = waysOf(activity, repo)
  const { branch } = repo.place
  return (
    <Panel wide hint="ways-one" icon="search" title={translate('ai.ways.this')} note={translate('ai.ways.this.text')}>
      <div className="verdict">
        {repo.surest && <StrengthMark strength={repo.surest} />}
        <Conclusion activity={activity} repo={repo} />
        <small>{translate('ai.ways.n', { a: full(found.length), b: full(activity.ways.length) })}</small>
      </div>
      {branch && (
        <p className="place" data-tip={translate('ai.place.text')}>
          <Icon name="branch" />
          <Link href={href({ tab: 'code', ref: branch })} data-tells="branch">
            {translate('ai.place', { branch })}
          </Link>
        </p>
      )}
      {!found.length && <p className="note">{translate('ai.ways.nothing', { n: activity.ways.length })}</p>}
      <div className="way-groups">
        {STRENGTHS.values.map(strength => {
          const ways = found.filter(way => way.strength === strength)
          if (!ways.length) return null
          return (
            <section key={strength} data-strength={strength}>
              <h3>
                {translate(`ai.strength.${strength}`)}
                <small>{translate(`ai.strength.${strength}.text`)}</small>
              </h3>
              <div>
                {ways.map(way => (
                  <OpenWay key={way.key} way={way} repo={repo} href={href} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
      {missed.length > 0 && (
        <div className="missed">
          <h3>{translate('ai.ways.missed')}</h3>
          <ul className="ways">
            {missed.map(way => (
              <WayMark key={way.key} way={way} />
            ))}
          </ul>
          <p className="note">{translate('ai.ways.missed.text')}</p>
        </div>
      )}
    </Panel>
  )
}
