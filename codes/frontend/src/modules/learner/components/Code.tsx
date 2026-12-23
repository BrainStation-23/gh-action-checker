// The repo at a branch or commit, in one frame: where you are, its files, and the folder or file that is open.
import '@/styles/desk.css'
import { callout } from '@/lib/callout'
import { linkTo } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { TabShape } from '@/components/shapes/tabs'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Allowance, bytesOf, choose, Loaded, RefMenu, short, useAsked, useChoices, type TabProps } from '@/modules/learner/components/kit'
import { dirsOf, locate, Side, type Dirs, type ToPath } from '@/modules/learner/components/CodeTree'
import { CodeLines } from '@/modules/learner/components/CodeLines'
import { File } from '@/modules/learner/components/CodeFile'
import { FolderView } from '@/modules/learner/components/CodeFolder'

function Crumbs({ repo, path, to }: { repo: string; path: string; to: ToPath }) {
  const { t } = useWords()
  const parts = [repo.split('/')[1] ?? repo, ...path.split('/').filter(Boolean)]
  return (
    <nav
      className="crumbs"
      aria-label={t('code.folder')}
      ref={line => {
        if (line) line.scrollLeft = line.scrollWidth
      }}
    >
      <ol>
        {parts.map((part, at) => (
          <li key={at}>{at === parts.length - 1 ? <b>{part}</b> : <Link href={to(parts.slice(1, at + 1).join('/'))}>{part}</Link>}</li>
        ))}
      </ol>
    </nav>
  )
}

function Foot({ host, dirs, path, cut }: Pick<TabProps, 'host'> & { dirs: Dirs; path: string; cut: boolean }) {
  const { t, num } = useWords()
  const entries = dirs.get(path)
  const size = entries?.reduce((sum, entry) => sum + Math.max(entry.size, 0), 0) ?? 0
  return (
    <footer>
      {entries && (
        <p>
          {t('entries.n', { n: entries.length })}
          {size > 0 && `, ${bytesOf(size, num)}`}
        </p>
      )}
      {cut && <p>{t('code.cut')}</p>}
      <Allowance host={host} />
    </footer>
  )
}

/** To the same folder, file or line on the code host. */
function WayOut({ repo, reference, path, isFile, line }: { repo: string; reference: string; path: string; isFile: boolean; line: number }) {
  const { t, site } = useWords()
  const page = linkTo(site.host, isFile ? 'file' : 'folder', repo, reference, path)
  const what = isFile ? (line ? 'line' : 'file') : path ? 'folder' : 'repo'
  const label = t(`gh.open.${what}`, { n: line })
  return (
    <Link
      className="btn quiet way-out"
      href={isFile && line ? `${page}#L${line}` : page}
      data-testid="learner-code-out"
      {...callout({ title: label, note: `${path || repo}\n${short(reference)}`, icon: site.host.icon })}
    >
      <Icon name={site.host.icon} />
      <span>{label}</span>
      <Icon name="out" />
    </Link>
  )
}

function SideSwitch() {
  const { t } = useWords()
  const { all, own } = useChoices()
  const isOpen = all.side === 'on'
  const label = t(isOpen ? 'code.files.hide' : 'code.files.show')
  return (
    <Button
      look="quiet"
      icon="columns"
      className="side-switch"
      aria-expanded={isOpen}
      aria-label={label}
      data-tip={label}
      data-testid="learner-side"
      onClick={() => {
        choose({ ...own, side: isOpen ? 'off' : 'on' })
      }}
    />
  )
}

/** The whole repo. Without a path the project's own folder opens. */
const ROOT = '/'

export default function Code(props: TabProps) {
  const { learner, host, at, href, go } = props
  const { t } = useWords()
  const { all } = useChoices()
  const known = at('ref') || (all.ref === 'checked' ? learner.commit : '')
  const asked = useAsked(`${learner.repo}@${known}`, async () => {
    const reference = known || (await host.main())
    const [branches, tree] = await Promise.all([host.branches(), host.tree(reference)])
    return { reference, branches, tree, dirs: dirsOf(tree.files) }
  })
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<TabShape tab="code" />}>
      {({ reference, branches, tree, dirs }) => {
        const to: ToPath = path => href({ tab: 'code', ref: at('ref'), path: path || ROOT })
        const path = at('path') ? locate(tree.files, at('path').replace(/\/$/, '')) : dirs.has(learner.folder) ? learner.folder : ''
        const open = path ?? ''
        return (
          <div className="desk">
            <header>
              <SideSwitch />
              <RefMenu
                learner={learner}
                branches={branches}
                value={reference}
                onPick={ref => {
                  go({ tab: 'code', ref, path: open })
                }}
              />
              <Crumbs repo={learner.repo} path={open} to={to} />
              <WayOut
                repo={learner.repo}
                reference={reference}
                path={open}
                isFile={path !== null && !dirs.has(path)}
                line={Number(at('line')) || 0}
              />
            </header>
            {reference !== learner.commit && (
              <p className="notice">
                <Icon name="clock" />
                {t('code.reading', { ref: short(reference) })}{' '}
                <Link href={href({ tab: 'code', ref: learner.commit, path: open })}>{t('code.marked')}</Link>
              </p>
            )}
            <Side
              files={tree.files}
              dirs={dirs}
              current={open}
              to={to}
              more={find =>
                host.deep && (
                  <CodeLines
                    deep={host.deep}
                    reference={reference}
                    find={find}
                    to={(file, line) => href({ tab: 'code', ref: at('ref'), path: file, line: String(line) })}
                  />
                )
              }
            />
            <div className="desk-main" key={`${reference}:${open}`}>
              {path === null && (
                <Empty icon="s-missing" title={t('code.absent', { path: at('path') })}>
                  <p>{t('code.absent.text')}</p>
                </Empty>
              )}
              {path !== null && dirs.has(path) && (
                <FolderView learner={learner} host={host} href={href} dirs={dirs} reference={reference} path={path} to={to} />
              )}
              {path !== null && !dirs.has(path) && (
                <File {...props} reference={reference} path={path} size={tree.files.find(([one]) => one === path)?.[1] ?? 0} to={to} />
              )}
            </div>
            <Foot host={host} dirs={dirs} path={open} cut={tree.cut} />
          </div>
        )
      }}
    </Loaded>
  )
}
