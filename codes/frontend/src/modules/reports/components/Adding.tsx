// Rows added up by one column, or by one against another: any report turned into any table of its own columns.
import { Select, type Option } from '@/components/ui/select'
import type { ReportPage } from '@/lib/dto'
import { PERIOD } from '@/lib/enums.generated'
import { useWords } from '@/lib/words'
import { columnIcon } from '@/modules/reports/lib/looks'
import type { View } from '@/modules/reports/lib/view'

const NONE = ''

export function Adding({ data, view }: { data: ReportPage; view: View }) {
  const { t } = useWords()
  const [group, split] = [view.query.get('group') ?? NONE, view.query.get('split') ?? NONE]
  const name = (key: string): Option => ({ value: key, label: t(`rep.col.${key}`), icon: columnIcon(key) })
  const choices = data.columns.filter(column => column.kind === 'choice').map(column => name(column.key))
  const periods = data.when ? PERIOD.map(name) : []
  const sums = data.columns.filter(column => column.total !== 'none').map(column => name(column.key))
  const said = (key: string, word: string) => (key ? `${t(word)} · ${t(`rep.col.${key}`)}` : t(word))
  return (
    <>
      <Select
        label={t('rep.group')}
        text={said(group, 'rep.group')}
        icon="sigma"
        value={[group]}
        testid="reports-group"
        options={[{ value: NONE, label: t('rep.group.none'), icon: 'rows' }, ...choices, ...periods]}
        onPick={([next = NONE]) => {
          view.set({ group: next, board: null, sort: null, ...(next && next !== split ? {} : { split: null, measure: null }) })
        }}
      />
      {group && (
        <Select
          label={t('rep.split')}
          text={said(split, 'rep.split')}
          icon="columns"
          value={[split]}
          testid="reports-split"
          options={[
            { value: NONE, label: t('rep.split.none'), icon: 'close' },
            ...[...choices, ...periods].filter(option => option.value !== group),
          ]}
          onPick={([next = NONE]) => {
            view.set({ split: next, ...(next ? {} : { measure: null }) })
          }}
        />
      )}
      {split && sums.length > 0 && (
        <Select
          label={t('rep.measure')}
          icon="hash"
          value={[view.query.get('measure') ?? NONE]}
          testid="reports-measure"
          options={[{ value: NONE, label: t('rep.col.rows'), icon: 'rows' }, ...sums]}
          onPick={([next = NONE]) => {
            view.set({ measure: next })
          }}
        />
      )}
    </>
  )
}
