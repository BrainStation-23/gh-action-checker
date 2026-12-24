// How the rows are shown and what they are saved as.
import { ClosedWhileHidden } from '@/components/ui/closed'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { Select } from '@/components/ui/select'
import { say } from '@/components/ui/toast'
import type { ReportColumn, ReportPage } from '@/lib/dto'
import { EXPORT_FORMAT } from '@/lib/enums.generated'
import { FORMAT_ICON } from '@/lib/documents'
import { useWords } from '@/lib/words'
import { Adding } from '@/modules/reports/components/Adding'
import { columnIcon, SPLITS } from '@/modules/reports/lib/looks'
import { forFile } from '@/modules/reports/lib/query'
import { useSave } from '@/lib/save'
import type { View } from '@/modules/reports/lib/view'

function Save({ data, view }: { data: ReportPage; view: View }) {
  const { translate, lang } = useWords()
  const { busy, save } = useSave()
  return (
    <div className={`save ${busy ? 'busy' : ''}`}>
      <Select
        label={translate('rep.save')}
        text={translate('export')}
        icon={busy ? 'sync' : 'download'}
        value={[]}
        testid="reports-export"
        options={EXPORT_FORMAT.map(format => ({ value: format, label: translate(`format.${format}`), icon: FORMAT_ICON[format] }))}
        onPick={([format]) => {
          if (!format) return
          if (data.total) save(`/api/reports/${view.name}/file.${format}?${forFile(view.query, lang)}`)
          else say(translate('export.none'))
        }}
      />
    </div>
  )
}

export function Bar({ data, columns, view }: { data: ReportPage; columns: readonly ReportColumn[]; view: View }) {
  const { translate } = useWords()
  const board = view.query.get('board')
  const choices = data.columns.filter(column => data.facets[column.key])
  return (
    <div className="asked-bar">
      <h2 className="titled">
        <span className="well">
          <Icon name={board ? 'board' : 'table'} />
        </span>
        {translate(`rep.${view.name}`)}
      </h2>
      <Segments
        label={translate('rep.view')}
        testid="reports-view"
        value={board ? 'board' : 'table'}
        options={[
          { value: 'table', label: translate('rep.table'), icon: 'table' },
          { value: 'board', label: translate('rep.board'), icon: 'board' },
        ]}
        onPick={next => {
          view.set({ board: next === 'board' ? (SPLITS[view.name][0] ?? null) : null, group: null, split: null, measure: null })
        }}
      />
      {board && (
        <Select
          label={translate('rep.lanes')}
          icon="group"
          value={[board]}
          testid="reports-board"
          options={choices.map(column => ({ value: column.key, label: translate(`rep.col.${column.key}`), icon: columnIcon(column.key) }))}
          onPick={([next]) => {
            view.set({ board: next ?? null })
          }}
        />
      )}
      {!board && <Adding data={data} view={view} />}
      {!data.grouped && (
        <Select
          multiple
          label={translate('rep.columns')}
          text={translate('rep.columns')}
          icon="columns"
          value={columns.map(column => column.key)}
          testid="reports-columns"
          options={data.columns.map(column => ({
            value: column.key,
            label: translate(`rep.col.${column.key}`),
            icon: columnIcon(column.key),
          }))}
          onPick={keys => {
            view.set({ cols: keys.join(','), page: view.query.get('page') })
          }}
        />
      )}
      <ClosedWhileHidden label={translate('export')} testid="reports-export">
        <Save data={data} view={view} />
      </ClosedWhileHidden>
    </div>
  )
}
