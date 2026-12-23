// The search, the filters and the export above the table.
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { useResultFile } from '@/lib/documents'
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
  return text.split(new RegExp(`(${words.join('|')})`, 'ig')).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))
}

/* As the trainer types: the table narrows, and the first matches show under the field with their marks. */
function Find({ module, view, onOpen }: { module: Module; view: View; onOpen: (id: string) => void }) {
  const words = useWords()
  const { translate, num } = words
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
          aria-label={translate('find')}
          placeholder={translate('find')}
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
        <ul ref={standOver} className="menu-box suggest" role="listbox" id={id} aria-label={translate('find.matches')}>
          {found.map((learner, index) => (
            <li
              key={learner.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              data-active={index === active || undefined}
              data-testid={`results-suggest-${learner.id}`}
              onPointerMove={() => {
                if (active !== index) setActive(index)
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
  const { translate, digits } = useWords()
  const { marks } = view
  const bands = bandsOf(module)
  const pick = (bounds: Bounds) => {
    view.set({ marks: marksAs(bounds) })
  }
  return (
    <Popover
      label={translate('marks')}
      icon="percent"
      testid="results-marks"
      set={!isOpen(marks)}
      className="knob-box"
      {...(isOpen(marks) ? {} : { text: `${translate('marks')} ${digits(marks.low ?? 0)}–${digits(marks.high ?? 100)}%` })}
    >
      {() => (
        <>
          <Range
            label={translate('marks')}
            icon="percent"
            steps={markSteps(module)}
            parts={PARTS}
            unit="%"
            value={marks}
            onPick={pick}
            testid="results-range"
          />
          <div className="range-picks">
            {bands.map(({ title, min, tone }, index) => {
              const above = bands[index - 1]?.min
              const bounds = { low: min || null, high: above ? Number((above - TENTH).toFixed(1)) : null }
              const isPicked = !isOpen(bounds) && marksAs(bounds) === marksAs(marks)
              return (
                <button
                  key={title}
                  type="button"
                  aria-pressed={isPicked}
                  data-testid={`results-marks-band-${index}`}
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
  const file = useResultFile(module, list)
  const { translate, digits } = words
  const chart = chartFilter(module, view, words)
  const facets = FACETS.filter(facet => isOffered(module, facet))
  const filtered = Boolean(
    chart || !isOpen(view.marks) || view.find || view.show !== 'all' || facets.some(facet => view.facets[facet].length),
  )
  return (
    <div className="board-tools">
      <Find module={module} view={view} onOpen={onOpen} />
      <Segments
        label={translate('show')}
        testid="results-show"
        value={view.show}
        onPick={show => {
          view.set({ show: show === 'all' ? null : show })
        }}
        options={[
          { value: 'all', label: translate('show.all'), icon: 'people' },
          { value: 'yes', label: translate('passed'), icon: 's-pass' },
          { value: 'no', label: translate('notyet'), icon: 'clock' },
        ]}
      />
      <div className="right">
        <span className="count" role="status">
          <Rolling text={translate('count.of', { a: list.length, b: module.learners.length })} />
        </span>
        <CopyButton
          icon="link"
          text={window.location.href}
          label={translate('share')}
          says={[translate('share.do'), translate('share.done')]}
        />
        <ExportMenu label={translate('export.shown')} testid="results-export-shown" file={file} />
      </div>
      <div className="filters">
        {facets.map(facet => {
          const options = facetOptions(module, view, facet, words)
          return (
            (options.length > 1 || view.facets[facet].length > 0) && (
              <Select
                key={facet}
                multiple
                label={translate(`facet.${facet}`)}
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
            {translate('group.level')}
          </Button>
        )}
        <Select
          label={translate('sort')}
          icon="sort"
          value={[view.sort]}
          testid="results-sort"
          onPick={([sort]) => {
            view.set({ sort: sort === 'result' ? null : (sort ?? null) })
          }}
          options={[
            { value: 'result', label: translate('sort.result'), icon: 'passed' },
            { value: 'score', label: translate('sort.score'), icon: 'trend' },
            { value: 'name', label: translate('sort.name'), icon: 'az' },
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
            {translate('clear')}
          </Button>
        )}
      </div>
      <span className="sr">{digits(list.length)}</span>
    </div>
  )
}
