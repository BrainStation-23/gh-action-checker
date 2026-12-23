// The search, the filters and the export above the table.
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { reportPaper } from '@/lib/files/report'
import { showRow, standOver } from '@/lib/over'
import { isOpen, OPEN, type Bounds } from '@/lib/range'
import { BAND_ICON, bandsOf, itemIcon, levelsOf, toneOf } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Button, CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { ExportMenu } from '@/components/ui/export'
import { Popover } from '@/components/ui/popover'
import { Range } from '@/components/ui/range'
import { Rolling } from '@/components/ui/rolling'
import { Select } from '@/components/ui/select'
import { WORK_ICON } from '@/lib/uses'
import {
  CLEAR,
  FACETS,
  chartFilter,
  facetOptions,
  isOffered,
  markSteps,
  marksAs,
  matches,
  type Facet,
  type View,
} from '@/modules/results/lib/state'

const FACET_ICON: Readonly<Record<Facet, string>> = { ...WORK_ICON, level: 'layers', band: 'medal', needs: 's-partial' }

const SUGGEST = 6
/** a step of the marks is split into whole per cents */
const PARTS = 5
/** marks are told to a tenth, so a band ends one before the next begins */
const TENTH = 0.1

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
  const words = useWords()
  const { t, num } = words
  const [text, setText] = useState(view.find)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = useId()
  useEffect(() => {
    setText(now => (view.find === now.trim() ? now : view.find))
  }, [view.find])
  useEffect(() => {
    if (active >= 0) showRow(document.getElementById(`${id}-${active}`))
  }, [active, id])
  const found = text.trim() ? module.learners.filter(learner => matches(module, learner, text, words)).slice(0, SUGGEST) : []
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
        <ul ref={standOver} className="menu-box suggest" role="listbox" id={id} aria-label={t('find.matches')}>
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

/** The marks as a range, with the bands to pick at once. */
function Marks({ module, view }: { module: Module; view: View }) {
  const { t, digits } = useWords()
  const { marks } = view
  const bands = bandsOf(module)
  const pick = (bounds: Bounds) => {
    view.set({ marks: marksAs(bounds) })
  }
  return (
    <Popover
      label={t('marks')}
      icon="percent"
      testid="results-marks"
      set={!isOpen(marks)}
      className="knob-box"
      {...(isOpen(marks) ? {} : { text: `${t('marks')} ${digits(marks.low ?? 0)}–${digits(marks.high ?? 100)}%` })}
    >
      {() => (
        <>
          <Range
            label={t('marks')}
            icon="percent"
            steps={markSteps(module)}
            parts={PARTS}
            unit="%"
            value={marks}
            onPick={pick}
            testid="results-range"
          />
          <div className="range-picks">
            {bands.map(({ title, min, tone }, at) => {
              const above = bands[at - 1]?.min
              const bounds = { low: min || null, high: above ? Number((above - TENTH).toFixed(1)) : null }
              const isPicked = !isOpen(bounds) && marksAs(bounds) === marksAs(marks)
              return (
                <button
                  key={title}
                  type="button"
                  aria-pressed={isPicked}
                  data-testid={`results-marks-band-${at}`}
                  onClick={() => {
                    pick(isPicked ? OPEN : bounds)
                  }}
                >
                  <Icon name={BAND_ICON[tone ?? 'grey']} className={`st ${toneOf(tone)}`} />
                  {title}
                  <small>{digits(min)}%+</small>
                </button>
              )
            })}
          </div>
        </>
      )}
    </Popover>
  )
}

export function Tools({ module, view, list, onOpen }: { module: Module; view: View; list: Learner[]; onOpen: (id: string) => void }) {
  const words = useWords()
  const { t, digits } = words
  const chart = chartFilter(module, view, words)
  const facets = FACETS.filter(facet => isOffered(module, facet))
  const filtered = Boolean(
    chart || !isOpen(view.marks) || view.find || view.show !== 'all' || facets.some(facet => view.facets[facet].length),
  )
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
          { value: 'all', label: t('show.all'), icon: 'people' },
          { value: 'yes', label: t('passed'), icon: 's-pass' },
          { value: 'no', label: t('notyet'), icon: 'clock' },
        ]}
      />
      <div className="right">
        <span className="count" role="status">
          <Rolling text={t('count.of', { a: list.length, b: module.learners.length })} />
        </span>
        <CopyButton icon="link" text={window.location.href} label={t('share')} />
        <ExportMenu
          label={t('export.shown')}
          testid="results-export-shown"
          paper={() => (list.length ? reportPaper(module, list, words) : null)}
        />
      </div>
      <div className="filters">
        {facets.map(facet => {
          const options = facetOptions(module, view, facet, words)
          return (
            (options.length > 1 || view.facets[facet].length > 0) && (
              <Select
                key={facet}
                multiple
                label={t(`facet.${facet}`)}
                icon={FACET_ICON[facet]}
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
        {module.learners.length > 1 && <Marks module={module} view={view} />}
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
            ...module.scoring.items.map(item => ({ value: item.key, label: item.title, icon: itemIcon(words.site, item.key) })),
          ]}
        />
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
