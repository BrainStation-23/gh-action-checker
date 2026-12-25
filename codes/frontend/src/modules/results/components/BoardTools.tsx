// The search, the filters and the export above the table.
import { Button, CopyButton } from '@/components/ui/button'
import { ExportMenu } from '@/components/ui/export'
import { Filtering } from '@/components/ui/filtering'
import { Icon } from '@/components/ui/icon'
import { Range } from '@/components/ui/range'
import { Segments } from '@/components/ui/segments'
import { Select } from '@/components/ui/select'
import { useResultFile } from '@/lib/documents'
import type { Learner, Module } from '@/lib/dto'
import { offered, type Field } from '@/lib/filters'
import { isOpen, OPEN, type Bounds } from '@/lib/range'
import { bandsOf, itemIcon, levelsOf, toneOf } from '@/lib/results'
import { bandIcon } from '@/lib/signs'
import { WORK_ICON } from '@/lib/uses'
import { useWords, type Words } from '@/lib/words'
import { Find } from '@/modules/results/components/Find'
import { CLEAR, endUnder, FACETS, facetOptions, isOffered, markSteps, marksAs, type Facet, type View } from '@/modules/results/lib/state'

const FACET_ICON: Readonly<Record<Facet, string>> = { ...WORK_ICON, level: 'layers', band: 'medal', needs: 's-partial', mark: 'passed' }
/** a step of the marks is split into whole per cents */
const PARTS = 5

export const pageOf = (learner: Learner) => `/learner/${learner.id}`

/** The marks as a range, with the bands to pick at once. */
function Marks({ module, view }: { module: Module; view: View }) {
  const { translate, digits } = useWords()
  const { marks } = view
  const bands = bandsOf(module)
  const pick = (bounds: Bounds) => {
    view.set({ marks: marksAs(bounds) })
  }
  return (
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
          const bounds = { low: min || null, high: above ? endUnder(above) : null }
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
              <Icon name={bandIcon(tone)} className={`st ${toneOf(tone)}`} />
              {title}
              <small>{digits(min)}%+</small>
            </button>
          )
        })}
      </div>
    </>
  )
}

function fieldsOf(module: Module, view: View, words: Words): Field[] {
  const { translate, digits } = words
  const { marks } = view
  const facets = offered(
    FACETS.filter(facet => isOffered(module, facet)).map(facet => ({
      key: facet,
      label: translate(`facet.${facet}`),
      icon: FACET_ICON[facet],
      options: facetOptions(module, view, facet, words),
      picked: view.facets[facet],
    })),
  )
  if (module.learners.length < 2) return facets
  const scale: Field = {
    key: 'marks',
    label: translate('marks'),
    icon: 'percent',
    said: isOpen(marks) ? '' : `${digits(marks.low ?? 0)}–${digits(marks.high ?? 100)}%`,
    pane: <Marks module={module} view={view} />,
    onClear: () => {
      view.set({ marks: null })
    },
  }
  return [...facets, scale]
}

export function Tools({ module, view, list, onOpen }: { module: Module; view: View; list: Learner[]; onOpen: (id: string) => void }) {
  const words = useWords()
  const file = useResultFile(module, list)
  const { translate } = words
  return (
    <div className="board-tools">
      <Filtering
        from="results"
        fields={fieldsOf(module, view, words)}
        count={translate('count.of', { a: list.length, b: module.learners.length })}
        narrowed={list.length < module.learners.length}
        onSet={(facet, values) => {
          view.set({ [facet]: values.join(',') || null })
        }}
        onClear={() => {
          view.set(CLEAR)
        }}
        lead={<Find module={module} view={view} onOpen={onOpen} />}
        tail={
          <>
            <CopyButton
              icon="link"
              text={window.location.href}
              label={translate('share')}
              says={[translate('share.do'), translate('share.done')]}
            />
            <ExportMenu label={translate('export.shown')} testid="results-export-shown" file={file} />
          </>
        }
      >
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
      </Filtering>
    </div>
  )
}
