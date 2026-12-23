import { save, type Format, type Paper } from '@/lib/files/save'
import { useWords } from '@/lib/words'
import { Select } from '@/components/ui/select'
import { say } from '@/components/ui/toast'

export const FORMATS = [
  { value: 'pdf', icon: 'print' },
  { value: 'xlsx', icon: 'sheet' },
  { value: 'md', icon: 'md' },
  { value: 'txt', icon: 'txt' },
] as const
/** A menu of file formats; `paper` is asked at the moment of the click. */
export function ExportMenu({ paper, label, testid }: { paper: () => Paper | null; label: string; testid: string }) {
  const words = useWords()
  const { t } = words
  const pick = (format: Format) => {
    const made = paper()
    if (!made) {
      say(t('export.none'))
      return
    }
    save(made, format, words).then(
      name => {
        say(t('export.saved', { name }))
      },
      () => {
        say(t('export.failed'))
      },
    )
  }
  return (
    <Select
      label={label}
      text={t('export')}
      icon="export"
      value={[]}
      testid={testid}
      options={FORMATS.map(format => ({ ...format, label: t(`format.${format.value}`) }))}
      onPick={([format]) => {
        pick(format as Format)
      }}
    />
  )
}
