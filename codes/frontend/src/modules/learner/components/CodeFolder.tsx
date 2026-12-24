// One folder of the repo: what is in it, who changed each entry last, and its readme.
import type { Latest } from '@/lib/host'
import { measured } from '@/lib/measured'
import { languageLook } from '@/lib/tech'
import { useWords } from '@/lib/words'
import { Link } from '@/lib/router'
import { Markdown } from '@/lib/markdown'
import { AboutShape, CodeShape } from '@/components/shapes/tabs'
import { Icon } from '@/components/ui/icon'
import { Ago, bytesOf, FileIcon, Loaded, useAsked, type TabProps } from '@/modules/learner/components/kit'
import { DirIcon, type Dirs, type ToPath } from '@/modules/learner/components/CodeTree'
import { linksOf } from '@/modules/learner/components/CodeFile'

const SUBMODULE = -2

interface FolderProps extends Pick<TabProps, 'learner' | 'host' | 'href'> {
  dirs: Dirs
  reference: string
  path: string
  to: ToPath
}

function Listing({ dirs, host, reference, path, to, href }: FolderProps) {
  const { translate, num } = useWords()
  const asked = useAsked<Latest>(`latest:${reference}:${path}`, () => host.deep?.latest(reference, path) ?? Promise.resolve({}))
  const entries = dirs.get(path) ?? []
  return (
    <div className="listing" data-told={host.deep ? '' : undefined}>
      <p className="listing-head" aria-hidden="true">
        <span>{translate('code.col.name')}</span>
        <span>{translate('code.col.change')}</span>
        <span>{translate('code.col.when')}</span>
        <span>{translate('code.col.size')}</span>
      </p>
      {path && (
        <div className="entry up">
          <Link href={to(path.split('/').slice(0, -1).join('/'))}>
            <Icon name="undo" />
            {translate('code.up')}
          </Link>
        </div>
      )}
      {entries.map(entry => {
        const last = asked.data?.[entry.name]
        const size = entry.size === SUBMODULE ? 'submodule' : bytesOf(entry.size, num)
        return (
          <div key={entry.path} className="entry">
            <Link href={to(entry.path)}>
              {entry.dir ? <DirIcon /> : <FileIcon path={entry.path} />}
              <span>{entry.name}</span>
            </Link>
            <span className="last">
              {last && (
                <Link href={href({ tab: 'commits', commit: last.sha })} data-tip={last.name} data-tells="commit">
                  {last.title}
                </Link>
              )}
            </span>
            <small>{last && <Ago time={last.at} />}</small>
            <small>{entry.dir ? translate('entries.n', { n: dirs.get(entry.path)?.length ?? 0 }) : size}</small>
          </div>
        )
      })}
    </div>
  )
}

/** Under the list, in a frame of its own with its name on top, as a code host shows it. */
function Readme({ learner, host, reference, path, name, to }: Omit<FolderProps, 'dirs' | 'href'> & { name: string }) {
  const asked = useAsked(`${reference}:${path}`, () => host.text(reference, path))
  if (asked.error) return null
  return (
    <article className="file">
      <header>
        <FileIcon path={path} />
        <div>
          <b>
            <Link href={to(path)}>{name}</Link>
          </b>
        </div>
      </header>
      <Loaded asked={asked} repo={learner.repo} wait={<CodeShape count={6} />}>
        {text => <Markdown text={text ?? ''} resolve={linksOf(path, to)} />}
      </Loaded>
    </article>
  )
}

function About({ host }: Pick<FolderProps, 'host'>) {
  const { translate, num, site } = useWords()
  const asked = useAsked('about', () => Promise.all([host.repo(), host.languages()]))
  if (asked.error) return null
  if (!asked.data) return <AboutShape alone />
  const [repo, languages] = asked.data
  const total = languages.reduce((sum, [, size]) => sum + size, 0)
  const top = languages.slice(0, 5).map(([name, size]) => ({ ...languageLook(site, name), share: size / total }))
  const rest = 1 - top.reduce((sum, one) => sum + one.share, 0)
  const list = rest > 0.001 && total ? [...top, { name: translate('code.other'), icon: 'more', share: rest }] : top
  return (
    <div className="about">
      {repo.about && <p>{repo.about}</p>}
      {total > 0 && (
        <>
          <div className="langs" aria-hidden="true">
            {list.map((one, index) => (
              <i key={one.name} className="grows" {...measured({ grow: one.share, hue: 266 + index * 58 })} />
            ))}
          </div>
          <ul>
            {list.map((one, index) => (
              <li key={one.name} {...measured({ hue: 266 + index * 58 })}>
                <i />
                <Icon name={one.icon} />
                {one.name} <small>{num(one.share * 100)}%</small>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="facts">
        <span>
          {translate('code.pushed')} <Ago time={repo.pushed} />
        </span>
        <span>{translate('stars.n', { n: repo.stars })}</span>
        <span>{translate('forks.n', { n: repo.forks })}</span>
        {repo.license && <span>{repo.license}</span>}
      </p>
    </div>
  )
}

/** The readme of a folder; when it has none and holds one folder only, that one's. */
function readmeOf(dirs: Dirs, path: string): string | undefined {
  const entries = dirs.get(path) ?? []
  const folders = entries.filter(entry => entry.dir)
  const own = entries.find(entry => /^readme(\.md)?$/i.test(entry.name))
  if (own ?? folders.length !== 1) return own?.path
  return folders[0] && readmeOf(dirs, folders[0].path)
}

export function FolderView(props: FolderProps) {
  const { dirs, path, host } = props
  const readme = readmeOf(dirs, path)
  return (
    <>
      {path === '' && <About host={host} />}
      <Listing {...props} />
      {readme && <Readme key={readme} {...props} path={readme} name={path ? readme.slice(path.length + 1) : readme} />}
    </>
  )
}
