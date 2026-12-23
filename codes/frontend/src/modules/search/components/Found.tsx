// The list of what was found, by group, with one highlight that moves to the row in reach.
import { groupBy } from '@/lib/group'
import { use, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { ask } from '@/lib/api'
import { recall, remember } from '@/lib/dom'
import { useWords } from '@/lib/words'
import { helpOf, tabsOf } from '@/app/routes'
import { reveal } from '@/lib/reveal'
import { Row } from '@/modules/search/components/Row'
import { Scopes } from '@/modules/search/components/Scopes'
import { entriesOf, GROUPS, type Action, type Entry, type Group } from '@/modules/search/lib/entries'
import { askedFor, find } from '@/modules/search/lib/match'

const RECENT = 'gac-recent'
const MOST_RECENT = 4
/** the panel is out of sight by then */
const LEAVES_MS = 300
const MOST = 60
/* With everything asked for, a group shows this many; its own scope shows them all. */
const MOST_EACH = 5
const recentKeys = () => recall(RECENT).split('\n').filter(Boolean)

export interface Keys {
  move: (by: number) => void
  pick: () => void
  /** takes the row in reach off the list of what was opened; false where it is not on it */
  forget: () => boolean
}
interface FoundProps {
  query: string
  id: string
  keys: RefObject<Keys | null>
  onQuery: (query: string) => void
  onAct: (action: Action) => void
  onClose: () => void
  onActive: (id: string) => void
  /** the button in focus is about to go: the field takes it */
  onGone: () => void
}

/** With nothing asked: what was opened last, the pages and the actions. */
function atRest(entries: readonly Entry[], keys: readonly string[]): Entry[] {
  const recent = keys.flatMap(key => entries.filter(entry => entry.key === key).map(entry => ({ ...entry, group: 'recent' as const })))
  return [...recent, ...entries.filter(entry => entry.group === 'pages' || entry.group === 'actions')]
}

/** The groups in the order of their best match. */
function ranked(best: readonly Entry[], scope: Group | null): Entry[] {
  if (scope) return best.filter(entry => entry.group === scope).slice(0, MOST)
  const order = [...new Set(best.map(entry => entry.group))]
  return order.flatMap(group => best.filter(entry => entry.group === group).slice(0, MOST_EACH))
}

/** What was opened last, kept from one visit to the next. */
function useRecent() {
  const [recent, setRecent] = useState<readonly string[]>(recentKeys)
  const keep = (next: readonly string[]) => {
    remember(RECENT, next.join('\n'))
    setRecent(next)
  }
  return {
    recent,
    /* its row goes to the top only once the panel has closed: before that the list would jump under the pointer */
    add: (key: string) => {
      const next = [key, ...recent.filter(one => one !== key)].slice(0, MOST_RECENT)
      remember(RECENT, next.join('\n'))
      window.setTimeout(setRecent, LEAVES_MS, next)
    },
    forget: (key: string) => {
      keep(recent.filter(one => one !== key))
    },
    clear: () => {
      keep([])
    },
  }
}

interface HeadingProps {
  group: Group
  /** how many more there are than are shown */
  more: number
  onMore: () => void
  onClear: () => void
}
function Heading({ group, more, onMore, onClear }: HeadingProps) {
  const { t } = useWords()
  const name = t(`seek.group.${group}`)
  if (group === 'recent')
    return (
      <p>
        <span aria-hidden="true">{name}</span>
        <button type="button" data-testid="search-recent-clear" aria-label={`${t('seek.recent.clear')}: ${name}`} onClick={onClear}>
          {t('seek.recent.clear')}
        </button>
      </p>
    )
  return (
    <p aria-hidden="true">
      {name}
      {more > 0 && (
        <button type="button" tabIndex={-1} onClick={onMore}>
          {t('seek.more.n', { n: more })}
        </button>
      )}
    </p>
  )
}

export function Found({ query, id, keys, onQuery, onAct, onClose, onActive, onGone }: FoundProps) {
  const words = useWords()
  const { t, lang, site } = words
  const { lines } = use(ask('search', lang))
  const entries = useMemo(() => entriesOf(words, [...tabsOf(site), ...helpOf(site)], lines), [words, site, lines])
  const late = useDeferredValue(query)
  const best = useMemo(() => (askedFor(late).length ? find(entries, late).map(found => found.entry) : []), [entries, late])
  const counts = useMemo(() => groupBy(best, entry => entry.group), [best])
  const { recent, add, forget, clear } = useRecent()
  const [asked, setScope] = useState<Group | null>(null)
  const scope = asked && counts.has(asked) ? asked : null
  const rows = useMemo(() => (askedFor(late).length ? ranked(best, scope) : atRest(entries, recent)), [entries, best, scope, late, recent])
  const [picked, setPicked] = useState({ query: late, at: 0 })
  const at = picked.query === late ? Math.min(picked.at, rows.length - 1) : 0
  const list = useRef<HTMLDivElement>(null)
  const rowId = (place: number) => `${id}-${place}`
  const reach = (place: number) => {
    setPicked({ query: late, at: place })
  }

  useLayoutEffect(() => {
    const row = document.getElementById(`${id}-${at}`)
    list.current?.style.setProperty('--y', `${row?.offsetTop ?? 0}px`)
    list.current?.style.setProperty('--h', `${row?.offsetHeight ?? 0}px`)
  })
  useEffect(() => {
    onActive(rows.length ? `${id}-${at}` : '')
  }, [id, at, rows, onActive])
  useEffect(() => {
    keys.current = {
      move: by => {
        const next = (at + by + rows.length) % rows.length
        if (!rows.length) return
        reach(next)
        document.getElementById(rowId(next))?.scrollIntoView({ block: 'nearest' })
      },
      pick: () => {
        document.getElementById(rowId(at))?.click()
      },
      forget: () => {
        const row = rows[at]
        if (row?.group !== 'recent') return false
        forget(row.key)
        return true
      },
    }
  })

  const pick = (entry: Entry) => {
    if (!entry.href && !entry.action) {
      onQuery(entry.title)
      return
    }
    add(entry.key)
    onClose()
    if (entry.action) onAct(entry.action)
    if (entry.sought) reveal(entry.sought)
  }

  if (!rows.length)
    return (
      <p className="finder-none" role="status">
        {t('seek.none', { q: late })}
      </p>
    )
  return (
    <>
      {counts.size > 1 && (
        <Scopes
          counts={GROUPS.flatMap(group => (counts.has(group) ? [[group, counts.get(group)?.length ?? 0] as const] : []))}
          scope={scope}
          onScope={next => {
            setScope(next)
            setPicked({ query: late, at: 0 })
          }}
        />
      )}
      <div ref={list} className="finder-list" role="listbox" id={id} aria-label={t('seek.open')} data-still={picked.query !== late}>
        <i className="reached" aria-hidden="true" />
        {GROUPS.filter(group => rows.some(row => row.group === group))
          .sort((one, two) => rows.findIndex(row => row.group === one) - rows.findIndex(row => row.group === two))
          .map(group => (
            <div key={group} role="group" aria-label={t(`seek.group.${group}`)}>
              <Heading
                group={group}
                more={scope ? 0 : (counts.get(group)?.length ?? 0) - MOST_EACH}
                onMore={() => {
                  setScope(group)
                }}
                onClear={() => {
                  clear()
                  onGone()
                }}
              />
              {rows.map(
                (entry, place) =>
                  entry.group === group && (
                    <Row
                      key={entry.key}
                      id={rowId(place)}
                      entry={entry}
                      query={late}
                      active={place === at}
                      onReach={() => {
                        reach(place)
                      }}
                      onPick={() => {
                        pick(entry)
                      }}
                      onForget={
                        group === 'recent'
                          ? () => {
                              forget(entry.key)
                              onGone()
                            }
                          : undefined
                      }
                    />
                  ),
              )}
            </div>
          ))}
      </div>
      <p className="sr" role="status">
        {t('seek.n', { n: rows.length })}
      </p>
    </>
  )
}
