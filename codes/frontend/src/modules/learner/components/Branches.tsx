// Every branch against the default one, and the tags.
import { useState } from 'react'
import { TabShape } from '@/components/shapes/tabs'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { Branch, Tag } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Ago, Allowance, isMarked, Loaded, MarkedFlag, useAsked, type TabProps } from '@/modules/learner/components/kit'

function Tags({ tags, href }: { tags: readonly Tag[]; href: TabProps['href'] }) {
  const { t } = useWords()
  return (
    <section>
      <h3>
        <Icon name="tag" />
        {t('tags.n', { n: tags.length })}
      </h3>
      <ul className="rows">
        {tags.map(tag => (
          <li key={tag.name}>
            <Icon name="tag" />
            <div>
              <Link href={href({ tab: 'code', ref: tag.name })}>{tag.name}</Link>
              <small>
                <Ago at={tag.at} />
              </small>
            </div>
            <Link href={href({ tab: 'commits', commit: tag.sha })}>
              <code>{tag.sha.slice(0, 7)}</code>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const known = ({ ahead, behind }: Branch) => (ahead === undefined || behind === undefined ? null : { ahead, behind })

function Gap({ host, main, branch, now }: { host: TabProps['host']; main: string; branch: Branch; now: boolean }) {
  const { t } = useWords()
  const said = known(branch)
  const [wanted, setWanted] = useState(now || said !== null)
  const asked = useAsked(`${branch.name}:${String(wanted)}`, () =>
    wanted && !said ? host.compare(main, branch.name) : Promise.resolve(said),
  )
  if (!wanted)
    return (
      <Button
        icon="swap"
        data-testid="learner-compare"
        onClick={() => {
          setWanted(true)
        }}
      >
        {t('compare')}
      </Button>
    )
  if (asked.error) return <small>{t('gh.offline')}</small>
  if (!asked.data) return <span className="bone" style={{ width: 160 }} />
  const most = Math.max(asked.data.ahead, asked.data.behind, 1)
  return (
    <span className="gap">
      <span>
        <small>{t('branch.behind', { n: asked.data.behind })}</small>
        <i style={{ scale: `${asked.data.behind / most} 1` }} />
      </span>
      <span>
        <small>{t('branch.ahead', { n: asked.data.ahead })}</small>
        <i style={{ scale: `${asked.data.ahead / most} 1` }} />
      </span>
    </span>
  )
}
export function Branches({ learner, host, href }: TabProps) {
  const { t, site } = useWords()
  const asked = useAsked('branches', () => Promise.all([host.branches(), host.main(), host.deep?.tags() ?? []]))
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<TabShape tab="branches" />}>
      {([branches, main, tags]) => {
        const others = branches.filter(branch => branch.name !== main)
        return (
          <div className="history">
            <p className="says">{t('branch.lead', { n: branches.length, main })}</p>
            <ul className="rows">
              {[...branches.filter(branch => branch.name === main), ...others].map(branch => (
                <li key={branch.name}>
                  <Icon name="branch" />
                  <div>
                    <Link href={href({ tab: 'code', ref: branch.name })}>{branch.name}</Link>
                    {isMarked(learner, branch.sha) && <MarkedFlag />}
                    <small>
                      {t('branch.latest')}{' '}
                      <Link href={href({ tab: 'commits', commit: branch.sha })}>
                        <code>{branch.sha.slice(0, 7)}</code>
                      </Link>
                      {branch.at && (
                        <>
                          , {branch.by}, <Ago at={branch.at} />
                        </>
                      )}
                    </small>
                  </div>
                  {branch.name === main ? (
                    <small>{t('branch.default')}</small>
                  ) : (
                    <Gap host={host} main={main} branch={branch} now={others.indexOf(branch) < site.learner.compareBranches} />
                  )}
                  <Link className="btn plain" href={href({ tab: 'commits', ref: branch.name })}>
                    <Icon name="commit" />
                    <span>{t('tab.commits')}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {tags.length > 0 && <Tags tags={tags} href={href} />}
            <Allowance host={host} />
          </div>
        )
      }}
    </Loaded>
  )
}
