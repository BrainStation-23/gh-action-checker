// One repo's history: the same charts as the module page, the proof of each AI tool, the people and the busiest files.
import '@/styles/activity.css'
import { use } from 'react'
import { Fact } from '@/components/charts/Fact'
import { Panel } from '@/components/charts/panel'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { ask } from '@/lib/api'
import type { Activity, Learner, Proof, RepoActivity } from '@/lib/dto'
import { PROOF_ICON } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Models, useProofText } from '@/modules/activity/components/AiMatrix'
import { CommitKinds, FileKinds, Hours, Languages, Lines } from '@/modules/activity/components/Panels'
import { Waiting } from '@/modules/activity/components/Waiting'
import { isRead } from '@/modules/activity/lib/activity'

type Href = (changes: Record<string, string>) => string
interface RepoProps {
  repo: RepoActivity
  href: Href
}
const SHORT = 7
const BUSY = 3

function Facts({ repo }: { repo: RepoActivity }) {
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
        hue="var(--accent)"
        label={t('act.signed')}
        value={full(repo.signed)}
        note={t('act.of.commits', { n: repo.commits })}
        share={repo.signed / repo.commits}
      />
    </ul>
  )
}

function Samples({ proof, href }: { proof: Proof; href: Href }) {
  const signed = proof.kind === 'signed'
  return proof.samples.map(sample => (
    <Link key={sample} href={href(signed ? { tab: 'commits', commit: sample } : { tab: 'code', path: sample })}>
      <code>{signed ? sample.slice(0, SHORT) : sample}</code>
    </Link>
  ))
}

function AiProofs({ activity, repo, href }: RepoProps & { activity: Activity }) {
  const { t, list, date } = useWords()
  const text = useProofText()
  const found = activity.tools.flatMap(tool => {
    const proofs = repo.tools.find(one => one.key === tool.key)?.proofs
    return proofs ? [{ tool, proofs }] : []
  })
  const unseen = activity.tools.filter(tool => !found.some(one => one.tool.key === tool.key)).map(tool => tool.name)
  return (
    <Panel wide icon="spark" title={t('act.ai.this')} note={t('act.ai.one')}>
      <ul className="proofs">
        {found.map(({ tool, proofs }) => (
          <li key={tool.key}>
            <p>
              <b>{tool.name}</b>
              <small>{t(`act.tool.${tool.kind}`)}</small>
            </p>
            {proofs.map(proof => (
              <p key={proof.kind}>
                <span className={`proof ${proof.kind}`}>
                  <Icon name={PROOF_ICON[proof.kind]} />
                </span>
                {text(proof)}
                {proof.since && <small>{t('act.since', { day: date(proof.since, 'short') })}</small>}
                <Samples proof={proof} href={href} />
              </p>
            ))}
          </li>
        ))}
      </ul>
      <Models models={repo.models} />
      <p className="note">
        {unseen.length > 0 && `${t('act.unseen', { tools: list(unseen) })} `}
        {t('act.ai.limit')}
      </p>
    </Panel>
  )
}

function People({ repo }: { repo: RepoActivity }) {
  const { t, full, short, date } = useWords()
  const most = Math.max(1, ...repo.people.map(person => person.commits))
  return (
    <Panel icon="people" title={t('act.people')} note={t('act.people.text')}>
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

function Touched({ repo, href }: RepoProps) {
  const { t } = useWords()
  const most = Math.max(1, ...repo.touched.map(([, count]) => count))
  if (repo.touched.length < BUSY) return null
  return (
    <Panel icon="file" title={t('act.touched')} note={t('act.touched.text')}>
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

export default function LearnerActivity({ learner, href }: { learner: Learner; href: Href }) {
  const { t, lang } = useWords()
  const activity = use(ask('activity', lang))
  const repo = activity.learners[learner.id]
  if (!isRead(repo))
    return (
      <Empty icon="pulse" title={t('act.empty')}>
        <Waiting activity={activity} learners={[learner]} />
      </Empty>
    )
  const repos = [repo]
  return (
    <div className="activity">
      <Facts repo={repo} />
      <div className="act-grid">
        <AiProofs activity={activity} repo={repo} href={href} />
        <Lines repos={repos} />
        <Hours repos={repos} />
        <CommitKinds repos={repos} />
        <FileKinds repos={repos} />
        <Languages repos={repos} />
        <People repo={repo} />
        <Touched repo={repo} href={href} />
      </div>
      <p className="note">{t('act.source', { n: activity.minutes })}</p>
    </div>
  )
}
