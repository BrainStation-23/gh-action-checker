// One repo's history: the same charts as the module page, the people and the busiest files.
import '@/styles/activity.css'
import '@/styles/graphs.css'
import { use } from 'react'
import { Fact } from '@/components/charts/Fact'
import { Panel } from '@/components/charts/panel'
import { Empty } from '@/components/ui/feedback'
import { guarded } from '@/components/ui/safe'
import { ask, askWork } from '@/lib/api'
import type { Learner, RepoActivity } from '@/lib/dto'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Clock, Comb, DayKinds, Growth, Habits, Moves, Sizes } from '@/modules/activity/components/Graphs'
import { CommitKinds, FileKinds, Hours, Languages, Lines } from '@/modules/activity/components/Panels'
import { Waiting } from '@/modules/activity/components/Waiting'
import { emptyWord, isRead } from '@/modules/activity/lib/activity'

type Href = (changes: Record<string, string>) => string
interface RepoProps {
  repo: RepoActivity
  href: Href
}
const BUSY = 3

function FactsCard({ repo }: { repo: RepoActivity }) {
  const { t, full, short, ago } = useWords()
  return (
    <ul className="facts">
      <Fact
        icon="commit"
        hue="var(--tile-sky)"
        label={t('act.commits')}
        value={full(repo.commits)}
        note={t('act.last', { ago: ago(repo.last) })}
      />
      <Fact
        icon="calendar"
        hue="var(--tile-violet)"
        label={t('act.active')}
        value={full(repo.days.length)}
        note={t('act.streak.n', { n: repo.streak })}
      />
      <Fact
        icon="plusminus"
        hue="var(--green)"
        label={t('act.added')}
        value={short(repo.added)}
        note={t('act.removed.n', { count: short(repo.removed) })}
      />
      <Fact
        icon="file"
        hue="var(--tile-peach)"
        label={t('act.filecount')}
        value={full(repo.files)}
        note={t('act.given.n', { n: repo.given })}
      />
      <Fact
        icon="branch"
        hue="var(--tile-pink)"
        label={t('act.branches')}
        value={full(repo.branches)}
        note={t('act.merges.n', { n: repo.merges })}
      />
      <Fact
        icon="spark"
        hue="var(--chart-1)"
        label={t('act.signed')}
        value={full(repo.signed)}
        note={t('act.of.commits', { n: repo.commits })}
        share={repo.signed / repo.commits}
      />
    </ul>
  )
}
const Facts = guarded({ id: 'facts', icon: 'pulse', title: 'tab.activity', look: 'line' }, FactsCard)

function PeopleCard({ repo }: { repo: RepoActivity }) {
  const { t, full, short, date } = useWords()
  const most = Math.max(1, ...repo.people.map(person => person.commits))
  return (
    <Panel hint="people" icon="people" title={t('act.people')} note={t('act.people.text')}>
      <ul className="ranks">
        {repo.people.map(person => (
          <li key={person.name}>
            <p>
              <b>{person.name}</b>
              <span>{t('act.commits.n', { n: person.commits })}</span>
            </p>
            <span className="share">
              <i style={{ scale: `${person.commits / most} 1` }} />
            </span>
            <small title={`${full(person.added)} / ${full(person.removed)}`}>
              {t('act.updown', { up: short(person.added), down: short(person.removed) })} ·{' '}
              {t('act.lastday', { day: date(person.last, 'short') })}
            </small>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
const People = guarded({ id: 'people', icon: 'people', title: 'act.people' }, PeopleCard)

function TouchedCard({ repo, href }: RepoProps) {
  const { t } = useWords()
  const most = Math.max(1, ...repo.touched.map(([, count]) => count))
  if (repo.touched.length < BUSY) return null
  return (
    <Panel hint="touched" icon="file" title={t('act.touched')} note={t('act.touched.text')}>
      <ul className="ranks">
        {repo.touched.map(([path, count, kept]) => (
          <li key={path}>
            <p>
              {kept ? (
                <Link href={href({ tab: 'code', path })}>
                  <code>{path}</code>
                </Link>
              ) : (
                <code>{path}</code>
              )}
              <span>{t('act.commits.n', { n: count })}</span>
            </p>
            <span className="share">
              <i style={{ scale: `${count / most} 1` }} />
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
const Touched = guarded({ id: 'touched', icon: 'file', title: 'act.touched' }, TouchedCard)

export default function LearnerActivity({ learner, branch, href }: { learner: Learner; branch: string; href: Href }) {
  const { t, lang } = useWords()
  const activity = use(ask('activity', lang))
  const whole = activity.learners[learner.id]
  const repo = (branch && isRead(whole) ? use(askWork(learner.id, branch)) : null) ?? whole
  if (!isRead(repo))
    return (
      <Empty icon="pulse" title={t(emptyWord(repo, learner.lock))}>
        <Waiting activity={activity} learners={[learner]} />
      </Empty>
    )
  const repos = [repo]
  return (
    <div className="activity">
      <Facts repo={repo} />
      <div className="act-grid">
        <Comb rows={[{ learner, repo }]} />
        <Growth repos={repos} />
        <DayKinds repos={repos} />
        <Hours repos={repos} />
        <Clock repos={repos} />
        <Moves repos={repos} />
        <Habits repos={repos} />
        <Sizes repos={repos} sizes={activity.sizes} />
        <Lines repos={repos} />
        <CommitKinds repos={repos} />
        <FileKinds repos={repos} />
        <Languages repos={repos} />
        <People repo={repo} />
        <Touched repo={repo} href={href} />
      </div>
      <p className="note">{t(activity.minutes ? 'act.source' : 'act.source.asked', { n: activity.minutes })}</p>
    </div>
  )
}
