// Who made the commits, by their share: everyone of one repo, and the repos of a module that several people work on.
import { useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { StackBar } from '@/components/charts/StackBar'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { guarded } from '@/components/ui/safe'
import type { Person, RepoActivity } from '@/lib/dto/activity'
import { measured } from '@/lib/measured'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import type { Row } from '@/modules/activity/lib/activity'

const FIRST = 12

function PeopleCard({ repo }: { repo: RepoActivity }) {
  const { translate, full, short, date } = useWords()
  const share = useShare()
  const [all, setAll] = useState(false)
  const { people, peopleCount } = repo
  return (
    <Panel hint="people" icon="people" title={translate('act.people')} note={translate('act.people.text')}>
      <ul className="ranks" data-own="">
        {(all ? people : people.slice(0, FIRST)).map((person, place) => (
          <li key={place}>
            <p>
              <b data-tells="person">{person.name}</b>
              <strong>{share(person.share)}</strong>
            </p>
            <span className="share">
              <i className="as-wide" {...measured({ v: person.share })} />
            </span>
            <small data-tip={`${full(person.added)} / ${full(person.removed)}`}>
              {translate('act.commits.n', { n: person.commits })} ·{' '}
              {translate('act.updown', { up: short(person.added), down: short(person.removed) })} ·{' '}
              {translate('act.lastday', { day: date(person.last, 'short') })}
            </small>
          </li>
        ))}
      </ul>
      {people.length > FIRST && (
        <Button
          look="quiet"
          icon={all ? 'close' : 'down'}
          data-testid="people-all"
          onClick={() => {
            setAll(!all)
          }}
        >
          {translate(all ? 'act.people.less' : 'act.people.all', { n: people.length })}
        </Button>
      )}
      {peopleCount > people.length && <p className="note">{translate('more', { count: full(peopleCount - people.length) })}</p>}
    </Panel>
  )
}
export const People = guarded({ id: 'people', icon: 'people', title: 'act.people' }, PeopleCard)

const HUES = ['hue-chart-1', 'hue-chart-2', 'hue-chart-3', 'hue-chart-4', 'hue-chart-5', 'hue-chart-6'] as const

/** The largest shares each in a colour, and all the others as one. */
function partsOf(people: readonly Person[], others: string) {
  const named = people.slice(0, HUES.length).map((person, place) => ({
    key: String(place),
    label: person.name,
    value: person.share,
    hue: HUES[place] ?? HUES[0],
  }))
  const rest = people.slice(HUES.length).reduce((sum, person) => sum + person.share, 0)
  return rest > 0 ? [...named, { key: 'rest', label: others, value: rest, hue: 'hue-grey' }] : named
}

function TeamsCard({ rows }: { rows: readonly Row[] }) {
  const { translate, full } = useWords()
  const share = useShare()
  const teams = rows.filter(row => row.repo.peopleCount > 1).toSorted((one, two) => two.repo.peopleCount - one.repo.peopleCount)
  if (!teams.length) return null
  return (
    <Panel id="teams" wide icon="people" title={translate('act.teams')} note={translate('act.people.text')}>
      <ul className="repo-bars teams">
        {teams.map(({ learner, repo }) => {
          const parts = partsOf(repo.people, translate('more', { count: full(repo.peopleCount - HUES.length) }))
          return (
            <li key={learner.id}>
              <Link href={`/learner/${learner.id}?tab=activity`} data-testid={`activity-team-${learner.id}`}>
                <Avatar name={learner.name} repo={learner.repo} size="sm" />
                <span>{nameParts(learner.name).name}</span>
              </Link>
              <div>
                <StackBar parts={parts} says={(part, size) => `${part.label}: ${share(size)}`} />
                <p className="key">
                  {parts.map(part => (
                    <span key={part.key}>
                      <i className={part.hue} />
                      {part.label} <b>{share(part.value)}</b>
                    </span>
                  ))}
                </p>
              </div>
              <p>
                <small>{translate('act.people.count', { n: repo.peopleCount })}</small>
              </p>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
export const Teams = guarded({ id: 'teams', icon: 'people', title: 'act.teams', wide: true }, TeamsCard)
