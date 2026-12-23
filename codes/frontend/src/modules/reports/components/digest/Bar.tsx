// The bar over a drawn report: which of the two, whose it is, and what to do with it. It stays while the page passes.
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Select, type Option } from '@/components/ui/select'
import { Turn, turnTo } from '@/components/ui/turn'
import { useStuck } from '@/lib/dom'
import { DIGEST_NAME, EXPORT_FORMAT, type DigestName, type ExportFormat } from '@/lib/enums.generated'
import { closed } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { DIGEST_ICON, digestFile, digestLink } from '@/modules/reports/lib/digest'
import { FORMAT_ICON } from '@/modules/reports/lib/looks'
import { useSave } from '@/modules/reports/lib/save'

const FORMATS = closed(EXPORT_FORMAT)
/** The formats that hold the pictures come first, then the ones that hold tables. */
const DRAWN: readonly ExportFormat[] = ['pdf', 'docx', 'html']
const ORDER = [...DRAWN, ...EXPORT_FORMAT.filter(form => !DRAWN.includes(form))]

interface BarProps {
  name: DigestName
  /** the group's key or the person's id; empty while nobody was picked */
  of: string
  /** every group, or everyone in it */
  places: readonly Option[]
}

export function DigestBar({ name, of, places }: BarProps) {
  const { t, lang } = useWords()
  const { busy, save } = useSave()
  const bar = useStuck<HTMLDivElement>()
  const here = digestLink(name, of)
  const isKnown = places.some(place => place.value === here)
  return (
    <div className="digest-bar glass" ref={bar}>
      <i className="rim" aria-hidden="true" />
      <nav className="seg" aria-label={t('dig.kind')}>
        {DIGEST_NAME.map(one => (
          <Link
            key={one}
            href={digestLink(one)}
            aria-current={one === name ? 'page' : undefined}
            aria-label={t(`dig.${one}`)}
            data-testid={`digest-${one}`}
          >
            <Icon name={DIGEST_ICON[one]} />
            <span>{t(`dig.${one}`)}</span>
          </Link>
        ))}
      </nav>
      {of && places.length > 0 && (
        <div className="digest-who">
          <Select
            look="here"
            label={t(name === 'group' ? 'modules' : 'dig.pick')}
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
        <div className={`digest-do save ${busy ? 'busy' : ''}`}>
          <Select
            label={t('dig.save')}
            text={t('dig.save')}
            icon={busy ? 'sync' : 'download'}
            options={ORDER.map(form => ({ value: form, label: t(`format.${form}`), icon: FORMAT_ICON[form] }))}
            value={[]}
            testid="digest-save"
            onPick={([form]) => {
              if (FORMATS.is(form)) save(digestFile(name, of, form, lang))
            }}
          />
          <Button
            icon="printer"
            data-testid="digest-print"
            onClick={() => {
              window.print()
            }}
          >
            {t('dig.print')}
          </Button>
        </div>
      )}
    </div>
  )
}
