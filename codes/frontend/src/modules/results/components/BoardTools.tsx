// The search, the filters and the export above the table.
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { reportPaper } from '@/lib/files/report'
import { levelsOf } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { ExportMenu } from '@/components/ui/export'
import { Select } from '@/components/ui/select'
import { CLEAR, FACETS, chartFilter, facetOptions, matches, type View } from '@/modules/results/lib/state'

const FACET_ICONS = { level: 'layers', stack: 'cube', project: 'folder', band: 'medal', needs: 's-partial' } as const

const SUGGEST = 6

export const pageOf = (learner: Learner) => `/learner/${learner.id}`

function Marked({ text, find }: { text: string; find: string }) {
  const words = find
    .split(/\s+/)
    .filter(Boolean)
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length) return text
  return text.split(new RegExp(`(${words.join('|')})`, 'ig')).map((part, at) => (at % 2 ? <mark key={at}>{part}</mark> : part))
}

/* As the trainer types: the table narrows, and the first matches show under the field with their marks. */
function Find({ module, view, onOpen }: { module: Module; view: View; onOpen: (id: string) => void }) {
  const { t, num } = useWords()
  const [text, setText] = useState(view.find)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = useId()
  useEffect(() => {
    setText(now => (view.find === now.trim() ? now : view.find))
  }, [view.find])
  const found = text.trim() ? module.learners.filter(learner => matches(learner, text)).slice(0, SUGGEST) : []
  const pick = (learner: Learner | undefined) => {
    if (learner) {
      setOpen(false)
      onOpen(learner.id)
    }
  }
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step && found.length) {
      event.preventDefault()
      setOpen(true)
      setActive((active + step + found.length) % found.length)
      return
    }
    if (event.key === 'Enter' && active >= 0) {
      event.preventDefault()
      pick(found[active])
      return
    }
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      setOpen(false)
    }
  }
  const shown = open && found.length > 0
  return (
    <div
      className="find"
      onBlur={() => {
        setOpen(false)
      }}
    >
      <label className="field">
        <Icon name="search" />
        <input
          type="search"
          data-find
          data-testid="results-search"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={shown}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          aria-label={t('find')}
          placeholder={t('find')}
          value={text}
          onFocus={() => {
            setOpen(true)
          }}
          onKeyDown={keys}
          onChange={event => {
            setText(event.target.value)
            setOpen(true)
            setActive(-1)
            view.set({ q: event.target.value.trim() })
          }}
        />
        <kbd aria-hidden="true">/</kbd>
      </label>
      {shown && (
        <ul className="menu-box suggest" role="listbox" id={id} aria-label={t('find.matches')}>
          {found.map((learner, at) => (
            <li
              key={learner.id}
              id={`${id}-${at}`}
              role="option"
              aria-selected={at === active}
              data-active={at === active || undefined}
              data-testid={`results-suggest-${learner.id}`}
              onPointerMove={() => {
                if (active !== at) setActive(at)
              }}
              onPointerDown={event => {
                event.preventDefault()
              }}
              onClick={() => {
                pick(learner)
              }}
            >
              <Avatar name={learner.name} repo={learner.repo} size="sm" />
              <span>
                <b>
                  <Marked text={learner.name} find={text} />
                </b>
                <small>{learner.repo}</small>
              </span>
              <em>{num(learner.percent)}%</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Tools({ module, view, list, onOpen }: { module: Module; view: View; list: Learner[]; onOpen: (id: string) => void }) {
  const words = useWords()
  const { t, digits } = words
  const chart = chartFilter(module, view, words)
  const filtered = Boolean(chart || view.find || view.show !== 'all' || FACETS.some(facet => view.facets[facet].length))
  return (
    <div className="board-tools">
      <Find module={module} view={view} onOpen={onOpen} />
      <Segments
        label={t('show')}
        testid="results-show"
        value={view.show}
        onPick={show => {
          view.set({ show: show === 'all' ? null : show })
        }}
        options={[
          { value: 'all', label: t('show.all') },
          { value: 'yes', label: t('passed') },
          { value: 'no', label: t('notyet') },
        ]}
      />
      <div className="right">
        <ExportMenu
          label={t('export.shown')}
          testid="results-export-shown"
          paper={() => (list.length ? reportPaper(module, list, words) : null)}
        />
      </div>
      <div className="filters">
        {FACETS.map(facet => {
          const options = facetOptions(module, facet, words)
          return (
            options.length > 0 && (
              <Select
                key={facet}
                multiple
                label={t(`facet.${facet}`)}
                icon={FACET_ICONS[facet]}
                options={options}
                value={view.facets[facet]}
                testid={`results-${facet}`}
                onPick={value => {
                  view.set({ [facet]: value.join(',') })
                }}
              />
            )
          )
        })}
        {levelsOf(module).length > 0 && (
          <Button
            icon="group"
            aria-pressed={view.group}
            data-testid="results-group-level"
            onClick={() => {
              view.set({ group: view.group ? null : '1' })
            }}
          >
            {t('group.level')}
          </Button>
        )}
        <Select
          label={t('sort')}
          icon="sort"
          value={[view.sort]}
          testid="results-sort"
          onPick={([sort]) => {
            view.set({ sort: sort === 'result' ? null : (sort ?? null) })
          }}
          options={[
            { value: 'result', label: t('sort.result'), icon: 'passed' },
            { value: 'score', label: t('sort.score'), icon: 'trend' },
            { value: 'name', label: t('sort.name'), icon: 'az' },
            ...module.scoring.items.map(item => ({ value: item.key, label: item.title, icon: words.site.icons.items[item.key] ?? 'file' })),
          ]}
        />
        <span className="count" role="status">
          {t('count.of', { a: list.length, b: module.learners.length })}
        </span>
        {chart && (
          <Button
            look="quiet"
            icon="s-clear"
            className="set"
            data-testid="results-clear-filter"
            onClick={() => {
              view.set({ mark: null, bucket: null })
            }}
          >
            {chart}
          </Button>
        )}
        {filtered && (
          <Button
            look="quiet"
            icon="undo"
            data-testid="results-clear-all"
            onClick={() => {
              view.set(CLEAR)
            }}
          >
            {t('clear')}
          </Button>
        )}
      </div>
      <span className="sr">{digits(list.length)}</span>
    </div>
  )
}
