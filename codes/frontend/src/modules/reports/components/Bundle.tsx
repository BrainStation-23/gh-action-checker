// Several reports in one file: pick them, pick the kind of file, save.
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Popover } from '@/components/ui/popover'
import { REPORT_ICON } from '@/lib/enums'
import { EXPORT_FORMAT, type ExportFormat, type ReportName } from '@/lib/enums.generated'
import { useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'
import { FORMAT_ICON } from '@/modules/reports/lib/looks'
import { forBundle } from '@/modules/reports/lib/query'
import { useSave } from '@/modules/reports/lib/save'

export function Bundle({ names, now }: { names: readonly ReportName[]; now: ReportName }) {
  const { t, lang } = useWords()
  const { query } = useRoute()
  const { busy, save } = useSave()
  const [picked, setPicked] = useState<readonly ReportName[]>([now])
  const [format, setFormat] = useState<ExportFormat>(EXPORT_FORMAT[0])
  const wanted = names.filter(name => picked.includes(name))
  const all = wanted.length === names.length
  return (
    <Popover label={t('rep.bundle')} icon="files" testid="reports-bundle" set={false} className="bundle-box">
      {close => (
        <>
          <p className="bundle-says">{t('rep.bundle.text')}</p>
          <ul className="bundle-names">
            {names.map(name => (
              <li key={name}>
                <label className="chk">
                  <input
                    type="checkbox"
                    checked={picked.includes(name)}
                    data-testid={`reports-bundle-${name}`}
                    onChange={() => {
                      setPicked(picked.includes(name) ? picked.filter(one => one !== name) : [...picked, name])
                    }}
                  />
                  <Icon name={REPORT_ICON[name]} />
                  <span>{t(`rep.${name}`)}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="bundle-forms" role="radiogroup" aria-label={t('rep.format')}>
            {EXPORT_FORMAT.map(one => (
              <button
                key={one}
                type="button"
                role="radio"
                aria-checked={one === format}
                data-testid={`reports-bundle-as-${one}`}
                onClick={() => {
                  setFormat(one)
                }}
              >
                <Icon name={FORMAT_ICON[one]} />
                {t(`format.${one}`)}
              </button>
            ))}
          </div>
          <div className="bundle-end">
            <Button
              look="quiet"
              icon={all ? 'undo' : 'all'}
              data-testid="reports-bundle-all"
              onClick={() => {
                setPicked(all ? [now] : names)
              }}
            >
              {t(all ? 'clear' : 'rep.bundle.all')}
            </Button>
            <Button
              look="solid"
              icon={busy ? 'sync' : 'download'}
              disabled={!wanted.length || busy}
              data-testid="reports-bundle-save"
              onClick={() => {
                save(`/api/bundle/file.${format}?${forBundle(query, wanted, lang)}`)
                close()
              }}
            >
              {t('rep.bundle.save', { n: wanted.length })}
            </Button>
          </div>
        </>
      )}
    </Popover>
  )
}
