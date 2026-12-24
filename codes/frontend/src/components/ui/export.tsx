import { useEffect, useState } from 'react'
import { FORMAT_ICON } from '@/lib/documents'
import { closed } from '@/lib/enums'
import { DOCUMENT_FORMAT, type DocumentFormat } from '@/lib/enums.generated'
import { useSave } from '@/lib/save'
import { useWords } from '@/lib/words'
import { ClosedWhileHidden } from '@/components/ui/closed'
import { Select } from '@/components/ui/select'
import { say } from '@/components/ui/toast'

const FORMATS = closed(DOCUMENT_FORMAT)
/** how long the tick stays */
const DONE_MS = 1600

interface ExportProps {
  /** The address of the file, or nothing when there is nobody to save. */
  file: (format: DocumentFormat) => string | null
  label: string
  testid: string
}

function Formats({ file, label, testid }: ExportProps) {
  const { translate } = useWords()
  const { busy, save } = useSave()
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => {
      setDone(false)
    }, DONE_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [done])
  return (
    <div className="export" data-phase={busy ? 'busy' : done ? 'done' : 'idle'}>
      <Select
        label={label}
        text={translate('export')}
        icon={done ? 's-pass' : 'export'}
        value={[]}
        testid={testid}
        options={DOCUMENT_FORMAT.map(format => ({ value: format, label: translate(`format.${format}`), icon: FORMAT_ICON[format] }))}
        onPick={([format]) => {
          const url = FORMATS.isValue(format) && file(format)
          if (url)
            save(url, () => {
              setDone(true)
            })
          else say(translate('export.none'))
        }}
      />
    </div>
  )
}

/** A menu of file formats. The server makes the file in the language of the page, and none while people are hidden. */
export function ExportMenu(props: ExportProps) {
  const { translate } = useWords()
  return (
    <ClosedWhileHidden label={translate('export')} testid={props.testid}>
      <Formats {...props} />
    </ClosedWhileHidden>
  )
}
