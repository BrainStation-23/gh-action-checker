// Two lists to start from: where the most marks are lost, and what was pushed last.
import { use } from 'react'
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { guarded } from '@/components/ui/safe'
import { ProjectTag } from '@/components/ui/work-tags'
import { ask } from '@/lib/api'
import type { Learner, Module } from '@/lib/dto'
import { COMMIT_HUE, COMMIT_ICON } from '@/lib/enums'
import { measured } from '@/lib/measured'
import { itemIcon, nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { isRead } from '@/modules/activity/lib/activity'
import { lostBy } from '@/modules/home/lib/tiles'

/** as many as stand beside each other at one height */
const [LOST, ROWS] = [7, 6]

function BlockersCard({ module }: { module: Module }) {
  const { translate, num, site } = useWords()
  const list = lostBy(module, LOST)
  const box = useShuffle<HTMLOListElement>(list.map(({ item }) => item.key).join())
  if (!list.length) return null
  return (
    <Panel icon="flag" title={translate('home.blockers')} note={translate('home.blockers.text')}>
      <ol className="blockers" ref={box}>
        {list.map(({ item, share }) => (
          <li key={item.key} data-row={item.key}>
            <Link href={`/results?module=${module.key}&needs=${item.key}`} data-testid={`home-needs-${item.key}`}>
              <Icon name={itemIcon(site, item.key)} />
              <b>{item.title}</b>
              <span>
                <Rolling text={`${num(share * 100)}%`} />
              </span>
              <i className="thin" {...measured({ v: share })} />
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
export const Blockers = guarded({ id: 'blockers', icon: 'flag', title: 'home.blockers' }, BlockersCard)

export function Pushes({ learners }: { learners: readonly Learner[] }) {
  const { translate, lang, ago, full } = useWords()
  const activity = use(ask('activity', lang))
  const list = learners
    .flatMap(learner => {
      const repo = activity.learners[learner.id]
      const commit = isRead(repo) ? repo.latest[0] : undefined
      return commit ? [{ learner, commit }] : []
    })
    .toSorted((one, two) => two.commit[1].localeCompare(one.commit[1]))
    .slice(0, ROWS)
  const box = useShuffle<HTMLOListElement>(list.map(({ learner, commit }) => `${learner.id}${commit[0]}`).join())
  if (!list.length) return null
  return (
    <Panel icon="commit" title={translate('home.pushes')} note={translate('home.pushes.text')}>
      <ol className="pushes" ref={box} data-own="">
        {list.map(({ learner, commit: [sha, time, kind, , added, removed, files] }) => (
          <li key={`${learner.id}${sha}`} data-row={`${learner.id}${sha}`}>
            <Link href={`/learner/${learner.id}?tab=commits&commit=${sha}`} data-testid={`home-push-${sha}`}>
              <Avatar name={learner.name} repo={learner.repo} />
              <span>
                <b>{nameParts(learner.name).name}</b>
                <small>
                  <ProjectTag learner={learner} />
                  <span className={`chip ${COMMIT_HUE[kind]}`}>
                    <Icon name={COMMIT_ICON[kind]} />
                    {translate(`act.kind.${kind}`)}
                  </span>
                  <span className="with-icon">
                    <Icon name="files" />
                    {translate('files.n', { n: files })}
                  </span>
                </small>
              </span>
              <span className="lines">
                {added + removed > 0 && (
                  <b aria-label={translate('act.updown', { up: added, down: removed })}>
                    <i>+{full(added)}</i> <i>−{full(removed)}</i>
                  </b>
                )}
                <time className="with-icon" dateTime={time}>
                  <Icon name="clock" />
                  {ago(time)}
                </time>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
