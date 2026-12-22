// Commits (with the marked one flagged), one commit's changes, branches against the default one, and pull requests.
import { useState } from 'react'
import { pageUrl, type Branch, type Change, type Commit, type FullCommit } from '@/lib/github'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Button, CopyButton } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import {
  Ago,
  Allowance,
  Face,
  FileIcon,
  isMarked,
  Loaded,
  MarkedFlag,
  RefMenu,
  useAsked,
  Wait,
  type TabProps,
} from '@/modules/learner/components/kit'

const OPEN_FILES = 6
const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/
const nameOf = (person: { name: string; login: string }) => person.login || person.name || '?'

function Row({ learner, commit, href }: Pick<TabProps, 'learner' | 'href'> & { commit: Commit }) {
  const { t } = useWords()
  const [title = '', ...rest] = commit.message.split('\n')
  return (
    <li className={isMarked(learner, commit.sha) ? 'marked' : ''}>
      <Face person={commit} />
      <div>
        <Link href={href({ tab: 'commits', commit: commit.sha })}>{title}</Link>
        {isMarked(learner, commit.sha) && <MarkedFlag />}
        <small>
          {nameOf(commit)}, <Ago at={commit.at} />
          {commit.parents > 1 && `, ${t('commit.merge')}`}
          {rest.join('').trim() && `, ${t('commit.notes')}`}
        </small>
      </div>
      <code>{commit.sha.slice(0, 7)}</code>
      <CopyButton text={commit.sha} label={t('commit.copy')} />
      <Link
        className="btn quiet square"
        href={href({ tab: 'code', ref: commit.sha })}
        aria-label={t('commit.code')}
        data-tip={t('commit.code')}
      >
        <Icon name="code" />
      </Link>
    </li>
  )
}

function More({
  github,
  learner,
  href,
  reference,
  path,
  first,
}: Pick<TabProps, 'github' | 'learner' | 'href'> & { reference: string; path: string; first: Commit[] }) {
  const { t, day, site } = useWords()
  const [list, setList] = useState(first)
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'end'>(first.length < site.learner.commitsPerPage ? 'end' : 'idle')
  const load = () => {
    setState('busy')
    github.commits(reference, list.length / site.learner.commitsPerPage + 1, path).then(
      next => {
        setList([...list, ...next])
        setState(next.length < site.learner.commitsPerPage ? 'end' : 'idle')
      },
      () => {
        setState('failed')
      },
    )
  }
  return (
    <>
      {[...Map.groupBy(list, commit => day(commit.at, 'long'))].map(([date, commits]) => (
        <section key={date}>
          <h3>{date}</h3>
          <ol className="rows">
            {commits.map(commit => (
              <Row key={commit.sha} learner={learner} commit={commit} href={href} />
            ))}
          </ol>
        </section>
      ))}
      {!list.length && <Empty icon="commit" title={t('commit.none')} />}
      {state !== 'end' && (
        <Button icon="chevron" disabled={state === 'busy'} data-testid="learner-more-commits" onClick={load}>
          {t(state === 'failed' ? 'commit.retry' : 'commit.older')}
        </Button>
      )}
    </>
  )
}
function Commits({ learner, github, at, href, go }: TabProps) {
  const { t } = useWords()
  const path = at('path')
  const asked = useAsked(`${at('ref')}:${path}`, async () => {
    const [branches, info] = await Promise.all([github.branches(), github.repo()])
    const reference = at('ref') || info.main
    return { branches, reference, path, first: await github.commits(reference, 1, path) }
  })
  return (
    <Loaded asked={asked} repo={learner.repo}>
      {({ branches, reference, first, path: used }) => {
        const after = first.findIndex(commit => isMarked(learner, commit.sha))
        return (
          <div className="history">
            <div className="gh-bar">
              <RefMenu
                learner={learner}
                branches={branches}
                value={reference}
                marked={false}
                onPick={ref => {
                  go({ tab: 'commits', ref, path })
                }}
              />
              <p>
                {used ? (
                  <>
                    {t('commit.path', { path: used })} <Link href={href({ tab: 'commits', ref: at('ref') })}>{t('show.all')}</Link>
                  </>
                ) : (
                  after > 0 && t('commit.after', { n: after })
                )}
              </p>
            </div>
            <More
              key={`${reference}:${used}`}
              github={github}
              learner={learner}
              href={href}
              reference={reference}
              path={used}
              first={first}
            />
            <Allowance />
          </div>
        )
      }}
    </Loaded>
  )
}

function Diff({ patch }: { patch: string }) {
  const { t } = useWords()
  let before = 0
  let after = 0
  const rows = patch.split('\n').map((line, at) => {
    const hunk = HUNK.exec(line)
    if (hunk) {
      before = Number(hunk[1])
      after = Number(hunk[2])
      return (
        <div key={at} className="ln hunk">
          {hunk[3]?.trim() || '…'}
        </div>
      )
    }
    const kind = line.startsWith('+') ? 'add' : line.startsWith('-') ? 'cut' : ''
    const row = (
      <div key={at} className={`ln ${kind}`} data-o={kind === 'add' ? '' : before} data-n={kind === 'cut' ? '' : after}>
        {line.slice(1) || '\n'}
      </div>
    )
    if (kind !== 'add') before += 1
    if (kind !== 'cut') after += 1
    return row
  })
  return (
    <div className="code diff" tabIndex={0} role="region" aria-label={t('commit.changes')}>
      {rows}
    </div>
  )
}
const Count = ({ change }: { change: { added: number; removed: number } }) => {
  const { num } = useWords()
  return (
    <span className="change">
      <b className="pass">+{num(change.added)}</b> <b className="fail">−{num(change.removed)}</b>
    </span>
  )
}

function File({ commit, file, href, first }: { commit: FullCommit; file: Change; href: TabProps['href']; first: boolean }) {
  const { t, site } = useWords()
  const [open, setOpen] = useState(first && Boolean(file.patch) && file.added + file.removed <= site.learner.openDiffLines)
  return (
    <details
      className="file"
      open={open}
      onToggle={event => {
        setOpen(event.currentTarget.open)
      }}
    >
      <summary>
        <Icon name="chevron" />
        <FileIcon path={file.path} />
        <div>
          <b>{file.path}</b>
          {file.from ? (
            <small>{t('commit.was', { path: file.from })}</small>
          ) : (
            file.status !== 'modified' && <small>{t(`change.${file.status}`)}</small>
          )}
        </div>
        <Count change={file} />
      </summary>
      {open && (
        <>
          {file.patch ? <Diff patch={file.patch} /> : <p className="none">{t('commit.nolines')}</p>}
          {file.status !== 'removed' && (
            <Link className="whole" href={href({ tab: 'code', ref: commit.sha, path: file.path })}>
              {t('commit.whole')}
              <Icon name="next" />
            </Link>
          )}
        </>
      )}
    </details>
  )
}
function One({ learner, github, at, href }: TabProps) {
  const { t } = useWords()
  const asked = useAsked(at('commit'), () => github.commit(at('commit')))
  return (
    <>
      <Link className="btn plain" href={href({ tab: 'commits' })}>
        <Icon name="prev" />
        <span>{t('commit.all')}</span>
      </Link>
      <Loaded asked={asked} repo={learner.repo} wait={<Wait lines rows={14} />}>
        {commit => {
          const [title, ...rest] = commit.message.split('\n')
          return (
            <div className="history">
              <header className="commit-head">
                <h2>{title}</h2>
                {rest.join('\n').trim() && <pre>{rest.join('\n').trim()}</pre>}
                <p>
                  <Face person={commit} />
                  <b>{nameOf(commit)}</b>
                  <Ago at={commit.at} />
                  <code>{commit.sha.slice(0, 7)}</code>
                  <CopyButton text={commit.sha} label={t('commit.copy')} />
                  {isMarked(learner, commit.sha) && <MarkedFlag />}
                </p>
                <p>
                  {t('files.n', { n: commit.files.length })} <Count change={commit} />{' '}
                  <Link href={href({ tab: 'code', ref: commit.sha })}>{t('commit.code')}</Link>{' '}
                  <Link href={pageUrl(learner.repo, 'commit', commit.sha)}>GitHub</Link>
                </p>
              </header>
              {commit.files.map((file, index) => (
                <File key={file.path} commit={commit} file={file} href={href} first={index < OPEN_FILES} />
              ))}
              <Allowance />
            </div>
          )
        }}
      </Loaded>
    </>
  )
}

function Gap({ github, main, branch, now }: { github: TabProps['github']; main: string; branch: Branch; now: boolean }) {
  const { t } = useWords()
  const [wanted, setWanted] = useState(now)
  const asked = useAsked(`${branch.name}:${String(wanted)}`, () => (wanted ? github.compare(main, branch.name) : Promise.resolve(null)))
  if (!wanted)
    return (
      <Button
        data-testid="learner-compare"
        onClick={() => {
          setWanted(true)
        }}
      >
        {t('compare')}
      </Button>
    )
  if (asked.error) return <small>{t('gh.offline')}</small>
  if (!asked.data) return <span className="bone" style={{ width: 160, height: 14 }} />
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
function Branches({ learner, github, href }: TabProps) {
  const { t, site } = useWords()
  const asked = useAsked('branches', () => Promise.all([github.branches(), github.repo()]))
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<Wait rows={4} />}>
      {([branches, { main }]) => {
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
                    </small>
                  </div>
                  {branch.name === main ? (
                    <small>{t('branch.default')}</small>
                  ) : (
                    <Gap github={github} main={main} branch={branch} now={others.indexOf(branch) < site.learner.compareBranches} />
                  )}
                  <Link className="btn plain" href={href({ tab: 'commits', ref: branch.name })}>
                    <Icon name="commit" />
                    <span>{t('tab.commits')}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Allowance />
          </div>
        )
      }}
    </Loaded>
  )
}

const PULL = { open: ['pull', 'pass'], merged: ['merged', 'tone-blue'], closed: ['close', 'fail'] } as const
function Pulls({ learner, github }: TabProps) {
  const { t } = useWords()
  const asked = useAsked('pulls', () => github.pulls())
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<Wait rows={4} />}>
      {pulls =>
        pulls.length === 0 ? (
          <Empty icon="pull" title={t('pull.none')}>
            <p>{t('pull.none.text')}</p>
          </Empty>
        ) : (
          <div className="history">
            <p className="says">{t('pull.lead', { n: pulls.length })}</p>
            <ul className="rows">
              {pulls.map(pull => (
                <li key={pull.number}>
                  <span className={`chip ${PULL[pull.state][1]}`}>
                    <Icon name={PULL[pull.state][0]} />
                    {t(pull.draft ? 'pull.draft' : `pull.${pull.state}`)}
                  </span>
                  <div>
                    <Link href={`https://github.com/${learner.repo}/pull/${pull.number}`}>{pull.title}</Link>
                    <small>
                      #{pull.number} {pull.by}, <Ago at={pull.at} />
                    </small>
                  </div>
                  <small className="route">
                    <code>{pull.head}</code>
                    <Icon name="next" />
                    <code>{pull.base}</code>
                  </small>
                </li>
              ))}
            </ul>
            <Allowance />
          </div>
        )
      }
    </Loaded>
  )
}

export default function History({ kind, ...props }: TabProps & { kind: string }) {
  if (kind === 'branches') return <Branches {...props} />
  if (kind === 'pulls') return <Pulls {...props} />
  return props.at('commit') ? <One key={props.at('commit')} {...props} /> : <Commits {...props} />
}
