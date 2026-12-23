// Everything that narrows a report. The server does the narrowing; these only write the address.
import { numberIn } from '@/lib/numbers'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DateRange } from '@/components/ui/date-range'
import { Icon } from '@/components/ui/icon'
import { Popover } from '@/components/ui/popover'
import { Range } from '@/components/ui/range'
import { Select, type Option } from '@/components/ui/select'
import type { Module, ReportColumn, ReportPage } from '@/lib/dto'
import { isOpen, type Bounds, type Step } from '@/lib/range'
import { moduleKeyOf } from '@/lib/results'
import { branchOption, peopleOf, projectKey } from '@/lib/uses'
import { useWords } from '@/lib/words'
import { columnIcon, optionIcon, toneClass } from '@/modules/reports/lib/looks'
import { filtersIn } from '@/modules/reports/lib/query'
import type { View } from '@/modules/reports/lib/view'

const WAIT_MS = 180

/** Follows the letters at once and asks once they pause. */
function useTyped(value: string, tell: (value: string) => void): [string, (value: string) => void] {
  const [text, setText] = useState(value)
  const [sent, setSent] = useState(value)
  if (value !== sent) {
    setSent(value)
    if (value !== text.trim()) setText(value)
  }
  useEffect(() => {
    if (text.trim() === value) return
    const timer = window.setTimeout(() => {
      tell(text.trim())
    }, WAIT_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [text, value, tell])
  return [text, setText]
}

function Find({ view }: { view: View }) {
  const { translate } = useWords()
  const { set } = view
  const [tell] = useState(() => (wanted: string) => {
    set({ q: wanted })
  })
  const [text, setText] = useTyped(view.query.get('q') ?? '', tell)
  return (
    <label className="field report-find">
      <Icon name="search" />
      <input
        type="search"
        data-find
        data-testid="reports-search"
        autoComplete="off"
        spellCheck={false}
        maxLength={100}
        aria-label={translate('rep.search.hint')}
        placeholder={translate('rep.search.hint')}
        value={text}
        onChange={event => {
          setText(event.target.value)
        }}
      />
      <kbd aria-hidden="true">/</kbd>
    </label>
  )
}

/** A per cent is split into whole ones, any other number goes by its steps. */
const PARTS = 5
const boundsIn = (query: URLSearchParams, key: string): Bounds => ({
  low: numberIn(query.get(`min.${key}`)),
  high: numberIn(query.get(`max.${key}`)),
})

function Scale({ column, steps, view }: { column: ReportColumn; steps: readonly Step[]; view: View }) {
  const { translate } = useWords()
  const isPercent = column.kind === 'percent'
  return (
    <Range
      label={translate(`rep.col.${column.key}`)}
      icon={columnIcon(column.key)}
      steps={steps}
      value={boundsIn(view.query, column.key)}
      testid={`reports-range-${column.key}`}
      {...(isPercent ? { unit: '%', parts: PARTS } : {})}
      onPick={({ low, high }) => {
        view.set({ [`min.${column.key}`]: low === null ? null : String(low), [`max.${column.key}`]: high === null ? null : String(high) })
      }}
    />
  )
}

/** A share stands on its own beside the lists; the other numbers of a report are together behind one button. */
function Shares({ data, view }: { data: ReportPage; view: View }) {
  const { translate, digits } = useWords()
  return data.columns.map(column => {
    const steps = data.scales[column.key]
    if (column.kind !== 'percent' || !steps) return null
    const name = translate(`rep.col.${column.key}`)
    const bounds = boundsIn(view.query, column.key)
    return (
      <Popover
        key={column.key}
        label={name}
        icon={columnIcon(column.key)}
        testid={`reports-share-${column.key}`}
        set={!isOpen(bounds)}
        className="knob-box"
        {...(isOpen(bounds) ? {} : { text: `${name} ${digits(bounds.low ?? 0)}–${digits(bounds.high ?? 100)}%` })}
      >
        {() => <Scale column={column} steps={steps} view={view} />}
      </Popover>
    )
  })
}

function Numbers({ data, view }: { data: ReportPage; view: View }) {
  const { translate, digits } = useWords()
  const columns = data.columns.filter(column => column.kind === 'number' && data.scales[column.key])
  const asked = columns.filter(column => !isOpen(boundsIn(view.query, column.key))).length
  if (!columns.length) return null
  return (
    <Popover
      label={translate('rep.numbers')}
      icon="sliders"
      testid="reports-numbers"
      set={asked > 0}
      className="knob-box"
      {...(asked ? { text: `${translate('rep.numbers')} · ${digits(asked)}` } : {})}
    >
      {() => (
        <div className="range-list">
          {columns.map(column => (
            <Scale key={column.key} column={column} steps={data.scales[column.key] ?? []} view={view} />
          ))}
        </div>
      )}
    </Popover>
  )
}

/** The module a value belongs to, for the two kinds that have the same names in each. */
const MODULE_OF: Readonly<Record<string, (value: string) => string>> = {
  learner: moduleKeyOf,
  project: value => value.split('/', 1)[0] ?? '',
}
/** Whose a project or a branch is: the rows of a report do not say it. */
function whoseOf(column: ReportColumn, value: string, modules: readonly Module[]): Partial<Option> {
  if (column.key !== 'project' && column.key !== 'checked') return {}
  const learners = modules.flatMap(module => module.learners)
  if (column.key === 'project') return peopleOf(learners.filter(learner => projectKey(learner) === value))
  /* a report asks for a branch by its whole name */
  return {
    ...branchOption(
      value,
      learners.filter(({ branch }) => branch === value),
      { modules, learners },
    ),
    value,
  }
}

/** `known`: the modules with their people, none while the results are away */
export function Filters({ data, view, known }: { data: ReportPage; view: View; known: readonly Module[] }) {
  const { translate, site } = useWords()
  const facets = data.columns.filter(column => (data.facets[column.key]?.length ?? 0) > 1 || view.picked(column.key).length > 0)
  const asked = filtersIn(view.query)
  const modules = data.columns.find(column => column.key === 'module')?.labels ?? {}
  return (
    <div className="report-filters">
      <Find view={view} />
      {data.when && (
        <DateRange
          testid="reports-range"
          range={{ from: view.query.get('from') ?? '', to: view.query.get('to') ?? '' }}
          counts={new Map(data.days)}
          onPick={({ from, to }) => {
            view.set({ from, to })
          }}
        />
      )}
      {facets.map(column => {
        const counts = new Map(data.facets[column.key])
        const values = [...new Set([...counts.keys(), ...view.picked(column.key)])]
        /* the same person, or a project of the same number, is told apart by the heading over the name */
        const moduleOf = Object.keys(modules).length > 1 ? MODULE_OF[column.key] : undefined
        const headingOf = (value: string) => (moduleOf && modules[moduleOf(value)]) ?? ''
        if (moduleOf) values.sort((one, two) => headingOf(one).localeCompare(headingOf(two)))
        return (
          <Select
            key={column.key}
            multiple
            label={translate(`rep.col.${column.key}`)}
            icon={columnIcon(column.key)}
            value={view.picked(column.key)}
            testid={`reports-is-${column.key}`}
            options={values.map(value => {
              const heading = headingOf(value)
              const label = column.labels[value] ?? value
              const repo = column.repos[value]
              return {
                value,
                label,
                icon: optionIcon(site, column, value),
                tone: toneClass(column, value),
                count: counts.get(value) ?? 0,
                ...whoseOf(column, value, known),
                ...(repo ? { face: { name: label, repo } } : {}),
                ...(heading ? { group: heading } : {}),
              }
            })}
            onPick={value => {
              view.set({ [`is.${column.key}`]: value })
            }}
          />
        )
      })}
      <Shares data={data} view={view} />
      <Numbers key={view.name} data={data} view={view} />
      {asked.length > 0 && (
        <Button
          look="quiet"
          icon="undo"
          data-testid="reports-clear"
          onClick={() => {
            view.set(Object.fromEntries(asked.map(key => [key, null])))
          }}
        >
          {translate('clear')}
        </Button>
      )}
    </div>
  )
}
