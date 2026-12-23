// The repo's folders and the search over its paths.
import { useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { type Tree } from '@/lib/host'
import { go as goTo, Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { FileIcon } from '@/modules/learner/components/kit'

interface Entry {
  path: string
  name: string
  size: number
  dir: boolean
}

export type Dirs = Map<string, Entry[]>

export type ToPath = (path: string) => string

/* Folder path to its entries, folders first. */
export function dirsOf(files: Tree['files']): Dirs {
  const dirs: Dirs = new Map([['', []]])
  for (const [path, size] of files) {
    const cut = path.lastIndexOf('/')
    const parent = path.slice(0, Math.max(cut, 0))
    const list = dirs.get(parent) ?? []
    list.push({ path, name: path.slice(cut + 1), size, dir: size === -1 })
    dirs.set(parent, list)
    if (size === -1 && !dirs.has(path)) dirs.set(path, [])
  }
  for (const list of dirs.values()) list.sort((one, two) => Number(two.dir) - Number(one.dir) || one.name.localeCompare(two.name))
  return dirs
}

/* Evidence names files loosely ("requirements/srs.md"): the exact path, else the one file that ends with it. */
export function locate(files: Tree['files'], wanted: string): string | null {
  if (!wanted || files.some(([path]) => path === wanted)) return wanted
  return (
    files
      .map(([path]) => path)
      .filter(path => path.endsWith(`/${wanted}`))
      .sort((one, two) => one.length - two.length)[0] ?? null
  )
}

/* Letters in order, best when they sit together in the file's name. */
function rankOf(path: string, query: string): number {
  const text = path.toLowerCase()
  const start = text.lastIndexOf(query)
  if (start >= 0) return 1000 - (text.length - start - query.length) - text.length / 100
  let from = 0
  for (const char of query) {
    from = text.indexOf(char, from) + 1
    if (!from) return -1
  }
  return 100 - text.length / 10
}

export const DirIcon = () => (
  <span className="file-ico dir">
    <Icon name="dir" />
  </span>
)

function Folder({ dirs, parent, current, to }: { dirs: Dirs; parent: string; current: string; to: ToPath }) {
  return (
    <ul>
      {dirs.get(parent)?.map(entry => (
        <li key={entry.path}>
          {entry.dir ? (
            <Fold dirs={dirs} entry={entry} current={current} to={to} />
          ) : (
            <Link href={to(entry.path)} aria-current={entry.path === current ? 'true' : undefined}>
              <FileIcon path={entry.path} />
              <span>{entry.name}</span>
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}

function Fold({ dirs, entry, current, to }: { dirs: Dirs; entry: Entry; current: string; to: ToPath }) {
  const here = current === entry.path
  const inside = here || current.startsWith(`${entry.path}/`)
  const [open, setOpen] = useState(inside)
  useEffect(() => {
    if (inside) setOpen(true)
  }, [inside])
  /* The first press on a folder shows it beside the tree; its arrow, or a second press, folds it. */
  const show = (event: MouseEvent<HTMLElement>) => {
    const arrow = event.currentTarget.firstElementChild
    if (here || (event.target instanceof Node && arrow?.contains(event.target))) return
    event.preventDefault()
    setOpen(true)
    goTo(to(entry.path))
  }
  return (
    <details
      open={open}
      onToggle={event => {
        event.stopPropagation()
        setOpen(event.currentTarget.open)
      }}
    >
      <summary aria-current={here ? 'true' : undefined} onClick={show}>
        <Icon name="chevron" />
        <DirIcon />
        <span>{entry.name}</span>
      </summary>
      {open && <Folder dirs={dirs} parent={entry.path} current={current} to={to} />}
    </details>
  )
}

interface SideProps {
  files: Tree['files']
  dirs: Dirs
  current: string
  to: ToPath
  /** more about what was typed, under the names */
  more: (find: string) => ReactNode
}
export function Side({ files, dirs, current, to, more }: SideProps) {
  const { translate, site } = useWords()
  const [text, setText] = useState('')
  const query = useDeferredValue(text.trim().toLowerCase().replace(/\s+/g, ''))
  const found = useMemo(
    () =>
      query
        ? files
            .filter(([, size]) => size >= 0)
            .map(([path]) => ({ path, rank: rankOf(path, query) }))
            .filter(({ rank }) => rank >= 0)
            .sort((one, two) => two.rank - one.rank)
            .slice(0, site.learner.maxFound)
        : [],
    [files, query, site],
  )
  const tree = useRef<HTMLDivElement>(null)
  /* What is open stays in sight in the tree. Only the tree scrolls, never the page. */
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const box = tree.current?.getBoundingClientRect()
      const row = tree.current?.querySelector('[aria-current]')?.getBoundingClientRect()
      if (!tree.current || !box || !row || (row.top >= box.top && row.bottom <= box.bottom)) return
      tree.current.scrollTop += row.top - box.top - box.height / 3
    })
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [current])
  return (
    <aside aria-label={translate('code.files')}>
      <label className="field">
        <Icon name="search" />
        <input
          type="search"
          data-find
          data-testid="learner-find-file"
          placeholder={translate('code.find')}
          aria-label={translate('code.find')}
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={event => {
            setText(event.target.value)
          }}
          onKeyDown={event => {
            if (event.key === 'Enter' && found[0]) goTo(to(found[0].path))
            if (event.key === 'Escape') setText('')
          }}
        />
        <kbd aria-hidden="true">/</kbd>
      </label>
      <div className="tree" ref={tree}>
        {query && more(text.trim())}
        {query ? (
          found.length ? (
            <ul className="found">
              {found.map(({ path }) => (
                <li key={path}>
                  <Link href={to(path)}>
                    <FileIcon path={path} />
                    <span>{path}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="note">{translate('code.none')}</p>
          )
        ) : (
          <Folder dirs={dirs} parent="" current={current} to={to} />
        )}
      </div>
    </aside>
  )
}
