// Every branch against the default one, and the tags.
import { useState } from 'react'
import { TabShape } from '@/components/shapes/tabs'
import { LoneBone } from '@/components/ui/bones'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import { linkTo, type Branch, type Tag } from '@/lib/host'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { searchable, useHiddenKinds } from '@/lib/veil'
import { useWords } from '@/lib/words'
import { Ago, Allowance, Loaded, MarkedFlag, OutLink, useAsked, type TabProps } from '@/modules/learner/components/kit'

function Tags({ tags, href }: { tags: readonly Tag[]; href: TabProps['href'] }) {
  const { translate } = useWords()
  return (
    <section>
      <h3>
        <Icon name="tag" />
        {translate('tags.n', { n: tags.length })}
      </h3>
      <ul className="rows">
        {tags.map(tag => (
          <li key={tag.name}>
            <Icon name="tag" />
            <div>
              <Link href={href({ tab: 'code', ref: tag.name })}>
                <span data-tells="branch">{tag.name}</span>
              </Link>
              <small>
                <Ago time={tag.at} />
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
  const { translate } = useWords()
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
        {translate('compare')}
      </Button>
    )
  if (asked.error) return <small>{translate('gh.offline')}</small>
  if (!asked.data) return <LoneBone width={160} />
  const most = Math.max(asked.data.ahead, asked.data.behind, 1)
  return (
    <span className="gap" tabIndex={0} {...callout({ title: translate('compare'), note: translate('hint.gap'), icon: 'branch' })}>
      <span>
        <small>{translate('branch.behind', { n: asked.data.behind })}</small>
        <i className="as-wide" {...measured({ v: asked.data.behind / most })} />
      </span>
      <span>
        <small>{translate('branch.ahead', { n: asked.data.ahead })}</small>
        <i className="as-wide" {...measured({ v: asked.data.ahead / most })} />
      </span>
    </span>
  )
}
/** So many branches are found by looking. */
const FIND_FROM = 6
export function Branches({ learner, host, href }: TabProps) {
  const { translate, site } = useWords()
  const [find, setFind] = useState('')
  const hidden = useHiddenKinds()
  const asked = useAsked('branches', () => Promise.all([host.branches(), host.main(), host.deep?.tags() ?? []]))
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<TabShape tab="branches" />}>
      {([branches, main, tags]) => {
        const others = branches.filter(branch => branch.name !== main)
        const inOrder = [...branches.filter(branch => branch.name === main), ...others]
        const wanted = find.trim().toLowerCase()
        const list = inOrder.filter(({ name }) => !wanted || searchable(name, hidden, 'branch').toLowerCase().includes(wanted))
        return (
          <div className="history">
            <div className="gh-bar">
              <p className="says" data-tells="branch">
                {translate('branch.lead', { n: branches.length, main })}
              </p>
              {branches.length > FIND_FROM && (
                <label className="field">
                  <Icon name="search" />
                  <input
                    type="search"
                    data-testid="learner-branch-find"
                    aria-label={translate('branch.find')}
                    placeholder={translate('branch.find')}
                    value={find}
                    onChange={event => {
                      setFind(event.target.value)
                    }}
                  />
                </label>
              )}
            </div>
            {!list.length && <Empty icon="search" title={translate('select.none')} />}
            <ul className="rows">
              {list.map(branch => (
                <li key={branch.name}>
                  <Icon name="branch" />
                  <div>
                    <Link href={href({ tab: 'code', ref: branch.name })} data-tells="branch">
                      {branch.name}
                    </Link>
                    {branch.name === learner.branch && <MarkedFlag />}
                    <small>
                      {translate('branch.latest')}{' '}
                      <Link href={href({ tab: 'commits', commit: branch.sha })}>
                        <code>{branch.sha.slice(0, 7)}</code>
                      </Link>
                      {branch.at && (
                        <>
                          , <span data-tells="person">{branch.by}</span>, <Ago time={branch.at} />
                        </>
                      )}
                    </small>
                  </div>
                  {branch.name === main ? (
                    <small>{translate('branch.default')}</small>
                  ) : (
                    <Gap host={host} main={main} branch={branch} now={others.indexOf(branch) < site.learner.compareBranches} />
                  )}
                  <Link className="btn plain" href={href({ tab: 'commits', ref: branch.name })}>
                    <Icon name="commit" />
                    <span>{translate('tab.commits')}</span>
                  </Link>
                  <OutLink
                    href={linkTo(site.host, 'folder', learner.repo, branch.name)}
                    label={translate('gh.open.branch')}
                    note={branch.name}
                    tells="branch"
                  />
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
