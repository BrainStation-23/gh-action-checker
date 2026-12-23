// How one repo shows AI: the ways that found something, each with the command behind it and where it was found, then the
// ways that found nothing.
import { Panel } from '@/components/charts/panel'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { Activity, RepoActivity, Way, WayFound } from '@/lib/dto'
import { STRENGTHS } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Samples, type Href } from '@/modules/activity/components/Samples'
import { Conclusion, StrengthMark, WayMark } from '@/modules/activity/components/Ways'
import { waysOf } from '@/modules/activity/lib/ai'

interface WaysProps {
  activity: Activity
  repo: RepoActivity
  href: Href
}

function OpenWay({ way, repo, href }: { way: Way & WayFound } & Omit<WaysProps, 'activity'>) {
  const { t, full } = useWords()
  return (
    <details className="open-way" data-testid={`learner-way-${way.key}`}>
      <summary>
        <span className="mark">
          <Icon name={way.icon} />
        </span>
        <span>{t(`ai.way.${way.key}`)}</span>
        <b>{full(way.count)}</b>
        <Icon name="chevron" />
      </summary>
      <p>{t(`ai.way.${way.key}.text`)}</p>
      <p className="samples">
        <Samples gives={way.gives} samples={way.samples} repo={repo} href={href} />
      </p>
      <div className="by-hand">
        <small>{t('ai.ways.hand')}</small>
        <code>{way.how}</code>
        <CopyButton text={way.how} label={t('copy.code')} />
      </div>
    </details>
  )
}

export function LearnerWays({ activity, repo, href }: WaysProps) {
  const { t, full } = useWords()
  const { found, missed } = waysOf(activity, repo)
  const { branch } = repo.place
  return (
    <Panel wide hint="ways-one" icon="search" title={t('ai.ways.this')} note={t('ai.ways.this.text')}>
      <div className="verdict">
        {repo.surest && <StrengthMark strength={repo.surest} />}
        <Conclusion activity={activity} repo={repo} />
        <small>{t('ai.ways.n', { a: full(found.length), b: full(activity.ways.length) })}</small>
      </div>
      {branch && (
        <p className="place" data-tip={t('ai.place.text')}>
          <Icon name="branch" />
          <Link href={href({ tab: 'code', ref: branch })}>{t('ai.place', { branch })}</Link>
        </p>
      )}
      {!found.length && <p className="note">{t('ai.ways.nothing', { n: activity.ways.length })}</p>}
      <div className="way-groups">
        {STRENGTHS.values.map(strength => {
          const ways = found.filter(way => way.strength === strength)
          if (!ways.length) return null
          return (
            <section key={strength} data-strength={strength}>
              <h3>
                {t(`ai.strength.${strength}`)}
                <small>{t(`ai.strength.${strength}.text`)}</small>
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
          <h3>{t('ai.ways.missed')}</h3>
          <ul className="ways">
            {missed.map(way => (
              <WayMark key={way.key} way={way} />
            ))}
          </ul>
          <p className="note">{t('ai.ways.missed.text')}</p>
        </div>
      )}
    </Panel>
  )
}
