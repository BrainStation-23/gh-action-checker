// Commits (with the marked one flagged), one commit's changes, and pull requests.
import { groupBy } from '@/lib/group'
import { useState } from 'react'
import { linkTo, type Change, type Commit, type FullCommit, type Pull } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { CommitShape, CommitsShape, TabShape } from '@/components/shapes/tabs'
import { Button, CopyButton } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { Tag } from '@/components/ui/work-tags'
import { Branches } from '@/modules/learner/components/Branches'
import { Graph } from '@/modules/learner/components/Graph'
import {
  Ago,
  Allowance,
  Face,
  FileIcon,
  isMarked,
  Loaded,
  MarkedFlag,
  OutLink,
  short,
  useAsked,
  type TabProps,
} from '@/modules/learner/components/kit'

const OPEN_FILES = 6
const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/
const nameOf = (person: { name: string; login: string }) => person.login || person.name || '?'

function Row({ learner, commit, href }: Pick<TabProps, 'learner' | 'href'> & { commit: Commit }) {
  const { translate, site } = useWords()
  const [title = '', ...rest] = commit.message.split('\n')
  return (
    <li className={isMarked(learner, commit.sha) ? 'marked' : ''}>
      <Face person={commit} />
      <div>
        <Link href={href({ tab: 'commits', commit: commit.sha })} data-tells="commit">
          {title}
        </Link>
        {isMarked(learner, commit.sha) && <MarkedFlag />}
        <small>
          <span data-tells="person">{nameOf(commit)}</span>, <Ago time={commit.at} />
          {commit.parents > 1 && `, ${translate('commit.merge')}`}
          {rest.join('').trim() && `, ${translate('commit.notes')}`}
        </small>
      </div>
      <code>{commit.sha.slice(0, 7)}</code>
      <CopyButton text={commit.sha} label={translate('commit.copy')} />
      <Link
        className="btn quiet square"
        href={href({ tab: 'code', ref: commit.sha })}
        aria-label={translate('commit.code')}
        data-tip={translate('commit.code')}
      >
        <Icon name="code" />
      </Link>
      <OutLink href={linkTo(site.host, 'commit', learner.repo, commit.sha)} label={translate('gh.open.commit')} note={title} tells="commit" />
    </li>
  )
}

function More({
  host,
  learner,
  href,
  reference,
  path,
  first,
}: Pick<TabProps, 'host' | 'learner' | 'href'> & { reference: string; path: string; first: Commit[] }) {
  const { translate, day, site } = useWords()
  const [list, setList] = useState(first)
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'end'>(first.length < site.learner.commitsPerPage ? 'end' : 'idle')
  const load = () => {
    setState('busy')
    host.commits(reference, list.length / site.learner.commitsPerPage + 1, path).then(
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
      {[...groupBy(list, commit => day(commit.at, 'long'))].map(([date, commits]) => (
        <section key={date}>
          <h3>
            <Icon name="calendar" />
            <span data-tells="date">{date}</span>
          </h3>
          <ol className="rows">
            {commits.map(commit => (
              <Row key={commit.sha} learner={learner} commit={commit} href={href} />
            ))}
          </ol>
        </section>
      ))}
      {!list.length && <Empty icon="commit" title={translate('commit.none')} />}
      {state !== 'end' && (
        <Button icon="chevron" disabled={state === 'busy'} data-testid="learner-more-commits" onClick={load}>
          {translate(state === 'failed' ? 'commit.retry' : 'commit.older')}
        </Button>
      )}
    </>
  )
}
function Commits({ learner, host, param, href }: TabProps) {
  const { translate, site } = useWords()
  const path = param('path')
  const known = param('ref') || learner.branch
  const asked = useAsked(`${known}:${path}`, async () => {
    const reference = known || (await host.main())
    return { reference, path, first: await host.commits(reference, 1, path) }
  })
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<CommitsShape />}>
      {({ reference, first, path: used }) => {
        const after = first.findIndex(commit => isMarked(learner, commit.sha))
        const from = short(reference)
        const says = used
          ? [
              translate('commit.path', { path: used }),
              ' ',
              <Link key="all" href={href({ tab: 'commits', ref: param('ref') })} children={translate('show.all')} />,
            ]
          : after > 0 && translate('commit.after', { n: after })
        return (
          <div className="history">
            <div className="gh-bar">
              {/* a branch stands in the row of choices already */}
              {from !== reference && (
                <Tag icon="commit" title={translate('gh.at')} name={reference}>
                  <b>{from}</b>
                </Tag>
              )}
              {says && <p>{says}</p>}
              <Link className="btn quiet" href={linkTo(site.host, 'folder', learner.repo, reference)}>
                <Icon name={site.host.icon} />
                <span>{translate(from === reference ? 'gh.open.branch' : 'gh.open.repo')}</span>
                <Icon name="out" />
              </Link>
            </div>
            <More key={`${reference}:${used}`} host={host} learner={learner} href={href} reference={reference} path={used} first={first} />
            <Allowance host={host} />
          </div>
        )
      }}
    </Loaded>
  )
}

function Diff({ patch }: { patch: string }) {
  const { translate } = useWords()
  let before = 0
  let after = 0
  const rows = patch.split('\n').map((line, index) => {
    const hunk = HUNK.exec(line)
    if (hunk) {
      before = Number(hunk[1])
      after = Number(hunk[2])
      return (
        <div key={index} className="ln hunk">
          {hunk[3]?.trim() || '…'}
        </div>
      )
    }
    const kind = line.startsWith('+') ? 'add' : line.startsWith('-') ? 'cut' : ''
    const row = (
      <div key={index} className={`ln ${kind}`} data-o={kind === 'add' ? '' : before} data-n={kind === 'cut' ? '' : after}>
        {line.slice(1) || '\n'}
      </div>
    )
    if (kind !== 'add') before += 1
    if (kind !== 'cut') after += 1
    return row
  })
  return (
    <div className="code diff" tabIndex={0} role="region" aria-label={translate('commit.changes')}>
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
  const { translate, site } = useWords()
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
            <small>{translate('commit.was', { path: file.from })}</small>
          ) : (
            file.status !== 'modified' && <small>{translate(`change.${file.status}`)}</small>
          )}
        </div>
        <Count change={file} />
      </summary>
      {open && (
        <>
          {file.patch ? <Diff patch={file.patch} /> : <p className="none">{translate('commit.nolines')}</p>}
          {file.status !== 'removed' && (
            <Link className="whole" href={href({ tab: 'code', ref: commit.sha, path: file.path })}>
              {translate('commit.whole')}
              <Icon name="next" />
            </Link>
          )}
        </>
      )}
    </details>
  )
}
function One({ learner, host, param, href }: TabProps) {
  const { translate, site } = useWords()
  const asked = useAsked(param('commit'), () => host.commit(param('commit')))
  return (
    <>
      <Link className="btn plain" href={href({ tab: 'commits' })}>
        <Icon name="prev" />
        <span>{translate('commit.all')}</span>
      </Link>
      <Loaded asked={asked} repo={learner.repo} wait={<CommitShape />}>
        {commit => {
          const [title, ...rest] = commit.message.split('\n')
          return (
            <div className="history">
              <header className="commit-head">
                <h2>
                  <Icon name="commit" />
                  <span data-tells="commit">{title}</span>
                </h2>
                {rest.join('\n').trim() && <pre data-tells="commit">{rest.join('\n').trim()}</pre>}
                <p>
                  <Face person={commit} />
                  <b data-tells="person">{nameOf(commit)}</b>
                  <Ago time={commit.at} />
                  <code>{commit.sha.slice(0, 7)}</code>
                  <CopyButton text={commit.sha} label={translate('commit.copy')} />
                  {isMarked(learner, commit.sha) && <MarkedFlag />}
                </p>
                <p>
                  {translate('files.n', { n: commit.files.length })} <Count change={commit} />{' '}
                  <Link href={href({ tab: 'code', ref: commit.sha })}>{translate('commit.code')}</Link>
                  <Link className="with-icon" href={linkTo(site.host, 'commit', learner.repo, commit.sha)}>
                    <Icon name={site.host.icon} />
                    {translate('gh.open.commit')}
                  </Link>
                </p>
              </header>
              {commit.files.map((file, index) => (
                <File key={file.path} commit={commit} file={file} href={href} first={index < OPEN_FILES} />
              ))}
              <Allowance host={host} />
            </div>
          )
        }}
      </Loaded>
    </>
  )
}

const PULL = { open: ['pull', 'pass'], merged: ['merged', 'tone-blue'], closed: ['close', 'fail'] } as const
const STATES = ['open', 'merged', 'closed'] as const
function Pulls({ learner, host, param, go }: TabProps) {
  const { translate, site } = useWords()
  /* the branch the page shows, from it or into it */
  const isAbout = ({ head, base }: Pull) =>
    !param('ref') || [head, base].some(name => name === param('ref') || name.endsWith(`:${param('ref')}`))
  const asked = useAsked('pulls', () => host.pulls())
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<TabShape tab="pulls" />}>
      {every => {
        const [state, related] = [param('state'), every.filter(isAbout)]
        const pulls = related.filter(pull => !state || pull.state === state)
        return every.length === 0 ? (
          <Empty icon="pull" title={translate('pull.none')}>
            <p>{translate('pull.none.text')}</p>
          </Empty>
        ) : (
          <div className="history">
            <div className="gh-bar">
              <p className="says">{translate('pull.lead', { n: pulls.length })}</p>
              <Segments
                label={translate('result')}
                testid="learner-pulls-state"
                value={state || 'all'}
                onPick={next => {
                  go({ tab: 'pulls', state: next === 'all' ? '' : next }, true)
                }}
                options={[
                  { value: 'all', label: translate('show.all'), icon: 'all', amount: related.length },
                  ...STATES.map(one => ({
                    value: one,
                    label: translate(`pull.${one}`),
                    icon: PULL[one][0],
                    amount: related.filter(pull => pull.state === one).length,
                  })).filter(({ amount }) => amount),
                ]}
              />
            </div>
            {!pulls.length && <Empty icon="search" title={translate('select.none')} />}
            <ul className="rows">
              {pulls.map(pull => (
                <li key={pull.number}>
                  <span className={`chip ${PULL[pull.state][1]}`}>
                    <Icon name={PULL[pull.state][0]} />
                    {translate(pull.draft ? 'pull.draft' : `pull.${pull.state}`)}
                  </span>
                  <div>
                    <Link href={linkTo(site.host, 'pull', learner.repo, pull.number)} data-tells="commit">
                      {pull.title}
                    </Link>
                    <small>
                      <span data-tells="person">
                        #{pull.number} {pull.by}
                      </span>
                      , <Ago time={pull.at} />
                    </small>
                  </div>
                  <small className="route">
                    <code data-tells="branch">{pull.head}</code>
                    <Icon name="next" />
                    <code data-tells="branch">{pull.base}</code>
                  </small>
                  <OutLink
                    href={linkTo(site.host, 'pull', learner.repo, pull.number)}
                    label={translate('gh.open.pull')}
                    note={`#${pull.number} ${pull.title}`}
                    tells="commit"
                  />
                </li>
              ))}
            </ul>
            <Allowance host={host} />
          </div>
        )
      }}
    </Loaded>
  )
}

/** The commits as a list or as lines that part and meet. */
function Walk(props: TabProps) {
  const { learner, host, param, go, href } = props
  const { translate } = useWords()
  const { deep } = host
  const drawn = deep !== null && param('view') === 'graph'
  return (
    <div className="walk">
      {deep && !param('path') && (
        <Segments
          label={translate('code.as')}
          testid="learner-commits-as"
          value={drawn ? 'graph' : 'list'}
          onPick={view => {
            go({ tab: 'commits', ref: param('ref'), view: view === 'graph' ? view : '' })
          }}
          options={[
            { value: 'list', label: translate('graph.list'), icon: 'list' },
            { value: 'graph', label: translate('graph'), icon: 'merged' },
          ]}
        />
      )}
      {drawn ? <Graph learner={learner} href={href} deep={deep} /> : <Commits {...props} />}
    </div>
  )
}

export default function History({ kind, ...props }: TabProps & { kind: string }) {
  if (kind === 'branches') return <Branches {...props} />
  if (kind === 'pulls') return <Pulls {...props} />
  if (props.param('commit')) return <One key={props.param('commit')} {...props} />
  return <Walk {...props} />
}
