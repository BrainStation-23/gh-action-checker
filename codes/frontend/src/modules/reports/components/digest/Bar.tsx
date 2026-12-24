// The bar over a drawn report: which of the two, whose it is, and what to do with it. It stays while the page passes.
import { Joined } from '@/components/ui/joined'
import { Button } from '@/components/ui/button'
import { ClosedWhileHidden } from '@/components/ui/closed'
import type { Option } from '@/components/ui/option'
import { Select } from '@/components/ui/select'
import { Strip } from '@/components/ui/strip'
import { Turn, turnTo } from '@/components/ui/turn'
import { useStuck } from '@/lib/dom'
import { DIGEST_NAME, EXPORT_FORMAT, type DigestName, type ExportFormat } from '@/lib/enums.generated'
import { closed } from '@/lib/enums'
import { FORMAT_ICON } from '@/lib/documents'
import { useWords } from '@/lib/words'
import { DIGEST_ICON, digestFile, digestLink } from '@/modules/reports/lib/digest'
import { useSave } from '@/lib/save'

const FORMATS = closed(EXPORT_FORMAT)
/** The formats that hold the pictures come first, then the ones that hold tables. */
const DRAWN: readonly ExportFormat[] = ['pdf', 'docx', 'html']
const ORDER = [...DRAWN, ...EXPORT_FORMAT.filter(form => !DRAWN.includes(form))]

interface BarProps {
  name: DigestName
  /** the group's key or the person's id; empty while nobody was picked */
  subject: string
  /** every group, or everyone in it */
  places: readonly Option[]
}

export function DigestBar({ name, subject, places }: BarProps) {
  const { translate, lang } = useWords()
  const { busy, save } = useSave()
  const bar = useStuck<HTMLDivElement>()
  const here = digestLink(name, subject)
  const isKnown = places.some(place => place.value === here)
  return (
    <>
      <Joined instead>
        <Strip
          label={translate('dig.kind')}
          here={name}
          stops={DIGEST_NAME.map(one => ({
            key: one,
            href: digestLink(one),
            icon: DIGEST_ICON[one],
            name: translate(`dig.${one}`),
            text: <span>{translate(`dig.${one}`)}</span>,
            testid: `digest-${one}`,
          }))}
        />
      </Joined>
      {subject && (
        <div className="digest-bar glass" ref={bar}>
          <i className="rim" aria-hidden="true" />
          {places.length > 0 && (
            <div className="digest-who">
              <Select
                look="here"
                label={translate(name === 'group' ? 'modules' : 'dig.pick')}
                icon={DIGEST_ICON[name]}
                options={[...places]}
                value={[here]}
                testid="digest-who"
                onPick={([next]) => {
                  turnTo(next, { places, here, keepScroll: true })
                }}
              />
              <Turn places={places} here={here} testid="digest-turn" keepScroll />
            </div>
          )}
          {isKnown && (
            <ClosedWhileHidden label={translate('dig.save')} testid="digest-save">
              <div className={`digest-do save ${busy ? 'busy' : ''}`}>
                <Select
                  label={translate('dig.save')}
                  text={translate('dig.save')}
                  icon={busy ? 'sync' : 'download'}
                  options={ORDER.map(form => ({ value: form, label: translate(`format.${form}`), icon: FORMAT_ICON[form] }))}
                  value={[]}
                  testid="digest-save"
                  onPick={([form]) => {
                    if (FORMATS.isValue(form)) save(digestFile(name, subject, form, lang))
                  }}
                />
                <Button
                  icon="printer"
                  data-testid="digest-print"
                  onClick={() => {
                    window.print()
                  }}
                >
                  {translate('dig.print')}
                </Button>
              </div>
            </ClosedWhileHidden>
          )}
        </div>
      )}
    </>
  )
}
