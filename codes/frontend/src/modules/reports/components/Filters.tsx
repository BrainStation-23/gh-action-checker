// Everything that narrows a report. The server does the narrowing; these only write the address.
import { numberIn } from '@/lib/numbers'
import { useEffect, useState } from 'react'
import { DateRange } from '@/components/ui/date-range'
import { Filtering } from '@/components/ui/filtering'
import { Icon } from '@/components/ui/icon'
import { Range } from '@/components/ui/range'
import type { Option } from '@/components/ui/option'
import type { Module, ReportColumn, ReportPage } from '@/lib/dto'
import { offered, plainOf, type ChoiceField, type Field } from '@/lib/filters'
import { isOpen, type Bounds, type Step } from '@/lib/range'
import { moduleKeyOf } from '@/lib/results'
import { branchOption, peopleOf, projectKey } from '@/lib/uses'
import { useWords, type Words } from '@/lib/words'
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

/** A column of numbers as a filter: from where to where, over how the rows lie. */
function scaleField(column: ReportColumn, steps: readonly Step[], view: View, { translate, digits }: Words): Field {
  const { low, high } = boundsIn(view.query, column.key)
  const [first, last] = [low ?? steps[0]?.[0] ?? 0, high ?? steps.at(-1)?.[1] ?? 0]
  return {
    key: column.key,
    label: translate(`rep.col.${column.key}`),
    icon: columnIcon(column.key),
    said: isOpen({ low, high }) ? '' : `${digits(first)}–${digits(last)}${column.kind === 'percent' ? '%' : ''}`,
    pane: <Scale column={column} steps={steps} view={view} />,
    onClear: () => {
      view.set({ [`min.${column.key}`]: null, [`max.${column.key}`]: null })
    },
  }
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

type Facet = Pick<FiltersProps, 'data' | 'view' | 'known'> & { column: ReportColumn }
/** A column of choices as a filter, each with how many rows it would leave. */
function choiceField({ column, data, view, known }: Facet, { translate, site }: Words): ChoiceField {
  const modules = data.columns.find(({ key }) => key === 'module')?.labels ?? {}
  const [counts, picked] = [new Map(data.facets[column.key]), view.picked(column.key)]
  const values = [...new Set([...counts.keys(), ...picked.map(plainOf)])]
  /* the same person, or a project of the same number, is told apart by the heading over the name */
  const moduleOf = Object.keys(modules).length > 1 ? MODULE_OF[column.key] : undefined
  const headingOf = (value: string) => (moduleOf && modules[moduleOf(value)]) ?? ''
  if (moduleOf) values.sort((one, two) => headingOf(one).localeCompare(headingOf(two)))
  const optionOf = (value: string): Option => {
    const [heading, whole, repo] = [headingOf(value), column.labels[value] ?? value, column.repos[value]]
    /* the heading says the module already */
    const label = heading ? whole.replace(` · ${heading}`, '') : whole
    return {
      value,
      label,
      icon: optionIcon(site, column, value),
      tone: toneClass(column, value),
      count: counts.get(value) ?? 0,
      ...(data.counts && { counts: data.counts }),
      ...whoseOf(column, value, known),
      ...(repo ? { face: { name: label, repo } } : {}),
      ...(heading ? { group: heading } : {}),
    }
  }
  return {
    key: column.key,
    label: translate(`rep.col.${column.key}`),
    icon: columnIcon(column.key),
    options: values.map(optionOf),
    picked,
  }
}

function fieldsOf(props: FiltersProps, words: Words): Field[] {
  const { data, view } = props
  const choices = data.columns.filter(column => data.facets[column.key] ?? view.picked(column.key).length)
  return [
    ...offered(choices.map(column => choiceField({ ...props, column }, words))),
    ...data.columns.flatMap(column => {
      const steps = data.scales[column.key]
      return steps ? [scaleField(column, steps, view, words)] : []
    }),
  ]
}

interface FiltersProps {
  data: ReportPage
  view: View
  /** the modules with their people, none while the results are away */
  known: readonly Module[]
}
export function Filters(props: FiltersProps) {
  const { data, view } = props
  const words = useWords()
  const { translate } = words
  const asked = filtersIn(view.query)
  return (
    <div className="report-filters">
      <Filtering
        key={view.name}
        from="reports"
        fields={fieldsOf(props, words)}
        count={translate('rep.count', { a: data.found, b: data.all })}
        countTells={data.counts || undefined}
        narrowed={asked.length > 0}
        onSet={view.pick}
        onClear={() => {
          view.set(Object.fromEntries(asked.map(key => [key, null])))
        }}
        lead={<Find view={view} />}
      >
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
      </Filtering>
    </div>
  )
}
