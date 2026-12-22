// The repo at a branch or commit: its folders, its files and what GitHub says about it.
import { pageUrl } from '@/lib/github'
import { Markdown } from '@/lib/markdown'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import {
  Ago,
  Allowance,
  bytesOf,
  FileIcon,
  Loaded,
  RefMenu,
  short,
  useAsked,
  useChoices,
  Wait,
  type TabProps,
} from '@/modules/learner/components/kit'
import { dirsOf, locate, DirIcon, Side, type Dirs, type ToPath } from '@/modules/learner/components/CodeTree'
import { File, linksOf } from '@/modules/learner/components/CodeFile'

function Listing({ dirs, path, to }: { dirs: Dirs; path: string; to: ToPath }) {
  const { t, num } = useWords()
  return (
    <div className="listing">
      {path && (
        <Link href={to(path.split('/').slice(0, -1).join('/'))}>
          <span className="file-ico">
            <Icon name="undo" />
          </span>
          <span>{t('code.up')}</span>
        </Link>
      )}
      {dirs.get(path)?.map(entry => (
        <Link key={entry.path} href={to(entry.path)}>
          {entry.dir ? <DirIcon /> : <FileIcon path={entry.path} />}
          <span>{entry.name}</span>
          <small>
            {entry.dir
              ? t('entries.n', { n: dirs.get(entry.path)?.length ?? 0 })
              : entry.size === -2
                ? 'submodule'
                : bytesOf(entry.size, num)}
          </small>
        </Link>
      ))}
    </div>
  )
}

function Readme({
  learner,
  github,
  reference,
  path,
  to,
}: {
  learner: TabProps['learner']
  github: TabProps['github']
  reference: string
  path: string
  to: ToPath
}) {
  const asked = useAsked(`${reference}:${path}`, () => github.text(reference, path))
  if (asked.error) return null
  return (
    <article className="file">
      <header>
        <FileIcon path={path} />
        <div>
          <b>{path.split('/').pop()}</b>
        </div>
      </header>
      <Loaded asked={asked} repo={learner.repo} wait={<Wait lines rows={6} />}>
        {text => <Markdown text={text ?? ''} resolve={linksOf(path, to)} />}
      </Loaded>
    </article>
  )
}

function About({ github }: { github: TabProps['github'] }) {
  const { t, num } = useWords()
  const asked = useAsked('about', () => Promise.all([github.repo(), github.languages()]))
  if (!asked.data) return null
  const [repo, languages] = asked.data
  const total = languages.reduce((sum, [, size]) => sum + size, 0)
  const top = languages.slice(0, 5).map(([name, size]) => ({ name, share: size / total }))
  const rest = 1 - top.reduce((sum, one) => sum + one.share, 0)
  const list = rest > 0.001 && total ? [...top, { name: t('code.other'), share: rest }] : top
  return (
    <div className="about">
      {repo.about && <p>{repo.about}</p>}
      {total > 0 && (
        <>
          <div className="langs" aria-hidden="true">
            {list.map((one, at) => (
              <i key={one.name} style={{ flexGrow: one.share, '--hue': 266 + at * 58 }} />
            ))}
          </div>
          <ul>
            {list.map((one, at) => (
              <li key={one.name} style={{ '--hue': 266 + at * 58 }}>
                <i />
                {one.name} <small>{num(one.share * 100)}%</small>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="facts">
        <span>
          {t('code.pushed')} <Ago at={repo.pushed} />
        </span>
        <span>{t('stars.n', { n: repo.stars })}</span>
        <span>{t('forks.n', { n: repo.forks })}</span>
        {repo.license && <span>{repo.license}</span>}
      </p>
    </div>
  )
}

export default function Code(props: TabProps) {
  const { learner, github, at, href, go } = props
  const { t } = useWords()
  const { all } = useChoices()
  const known = at('ref') || (all.ref === 'checked' ? learner.commit : '')
  const asked = useAsked(`${learner.repo}@${known}`, async () => {
    const reference = known || (await github.repo()).main
    const [branches, tree] = await Promise.all([github.branches(), github.tree(reference)])
    return { reference, branches, tree, dirs: dirsOf(tree.files) }
  })
  return (
    <Loaded asked={asked} repo={learner.repo}>
      {({ reference, branches, tree, dirs }) => {
        const to: ToPath = path => href({ tab: 'code', ref: at('ref'), path })
        const path = locate(tree.files, at('path').replace(/\/$/, ''))
        const parts = path ? path.split('/') : []
        const readme = path === null ? undefined : dirs.get(path)?.find(entry => /^readme(\.md)?$/i.test(entry.name))
        return (
          <div className="code-view">
            <div className="gh-bar">
              <RefMenu
                learner={learner}
                branches={branches}
                value={reference}
                onPick={ref => {
                  go({ tab: 'code', ref, path: path ?? '' })
                }}
              />
              <nav className="crumbs" aria-label={t('code.folder')}>
                <Link href={to('')}>{learner.repo.split('/')[1]}</Link>
                {parts.map((part, index) => (
                  <span key={index}>
                    / {index === parts.length - 1 ? <b>{part}</b> : <Link href={to(parts.slice(0, index + 1).join('/'))}>{part}</Link>}
                  </span>
                ))}
              </nav>
              <Link className="btn plain" href={pageUrl(learner.repo, 'tree', reference)}>
                <span>GitHub</span>
                <Icon name="out" />
              </Link>
            </div>
            {reference !== learner.commit && (
              <p className="notice">
                <Icon name="clock" />
                {t('code.reading', { ref: short(reference) })}{' '}
                <Link href={href({ tab: 'code', ref: learner.commit, path: path ?? '' })}>{t('code.marked')}</Link>
              </p>
            )}
            {path === '' && <About github={github} />}
            <div className="code-grid">
              <Side files={tree.files} dirs={dirs} current={path ?? ''} to={to} />
              <div className="code-main">
                {path === null ? (
                  <Empty icon="s-missing" title={t('code.absent', { path: at('path') })}>
                    <p>{t('code.absent.text')}</p>
                  </Empty>
                ) : dirs.has(path) ? (
                  <>
                    <Listing dirs={dirs} path={path} to={to} />
                    {readme && (
                      <Readme key={readme.path} learner={learner} github={github} reference={reference} path={readme.path} to={to} />
                    )}
                  </>
                ) : (
                  <File
                    key={`${reference}:${path}`}
                    {...props}
                    reference={reference}
                    path={path}
                    size={tree.files.find(([one]) => one === path)?.[1] ?? 0}
                    to={to}
                  />
                )}
              </div>
            </div>
            {tree.cut && <p className="note">{t('code.cut')}</p>}
            <Allowance />
          </div>
        )
      }}
    </Loaded>
  )
}
