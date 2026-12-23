// Everything that narrows a report. The server does the narrowing; these only write the address.
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DateRange } from '@/components/ui/date-range'
import { Icon } from '@/components/ui/icon'
import { Popover } from '@/components/ui/popover'
import { Range } from '@/components/ui/range'
import { Select } from '@/components/ui/select'
import type { ReportColumn, ReportPage } from '@/lib/dto'
import { isOpen, type Bounds, type Step } from '@/lib/range'
import { moduleKeyOf } from '@/lib/results'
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
  const { t } = useWords()
  const { set } = view
  const [tell] = useState(() => (q: string) => {
    set({ q })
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
        aria-label={t('rep.search.hint')}
        placeholder={t('rep.search.hint')}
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
const numberIn = (text: string | null) => (text && Number.isFinite(Number(text)) ? Number(text) : null)
const boundsIn = (query: URLSearchParams, key: string): Bounds => ({
  low: numberIn(query.get(`min.${key}`)),
  high: numberIn(query.get(`max.${key}`)),
})

function Scale({ column, steps, view }: { column: ReportColumn; steps: readonly Step[]; view: View }) {
  const { t } = useWords()
  const isPercent = column.kind === 'percent'
  return (
    <Range
      label={t(`rep.col.${column.key}`)}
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
  const { t, digits } = useWords()
  return data.columns.map(column => {
    const steps = data.scales[column.key]
    if (column.kind !== 'percent' || !steps) return null
    const name = t(`rep.col.${column.key}`)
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
  const { t, digits } = useWords()
  const columns = data.columns.filter(column => column.kind === 'number' && data.scales[column.key])
  const asked = columns.filter(column => !isOpen(boundsIn(view.query, column.key))).length
  if (!columns.length) return null
  return (
    <Popover
      label={t('rep.numbers')}
      icon="sliders"
      testid="reports-numbers"
      set={asked > 0}
      className="knob-box"
      {...(asked ? { text: `${t('rep.numbers')} · ${digits(asked)}` } : {})}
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

export function Filters({ data, view }: { data: ReportPage; view: View }) {
  const { t, site } = useWords()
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
        /* the same person in two modules is told apart by the heading over the name */
        const headings = column.key === 'learner' && Object.keys(modules).length > 1 ? modules : null
        if (headings) values.sort((one, two) => (headings[moduleKeyOf(one)] ?? '').localeCompare(headings[moduleKeyOf(two)] ?? ''))
        return (
          <Select
            key={column.key}
            multiple
            label={t(`rep.col.${column.key}`)}
            icon={columnIcon(column.key)}
            value={view.picked(column.key)}
            testid={`reports-is-${column.key}`}
            options={values.map(value => {
              const heading = headings?.[moduleKeyOf(value)]
              const label = column.labels[value] ?? value
              const repo = column.repos[value]
              return {
                value,
                label,
                icon: optionIcon(site, column, value),
                tone: toneClass(column, value),
                count: counts.get(value) ?? 0,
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
          {t('clear')}
        </Button>
      )}
    </div>
  )
}
