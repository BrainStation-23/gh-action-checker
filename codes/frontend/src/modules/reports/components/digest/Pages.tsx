// The whole of a drawn report under its bar: the lead card, then every part it has.
import { useMemo, type ReactNode } from 'react'
import { Safe } from '@/components/ui/safe'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
import type { DigestPart, Digest as Drawn } from '@/lib/dto'
import { useHidden } from '@/lib/veil'
import { useWords } from '@/lib/words'
import { Lead, restOf } from '@/modules/reports/components/digest/Lead'
import { Part } from '@/modules/reports/components/digest/Parts'
import { onPaper } from '@/modules/reports/lib/paper'

const LEAD: PagePart = ['digest-lead', 'report']
/** The parts of both reports; a report shows those it has. */
const PARTS: readonly PagePart[] = [
  ['part-items', 'trend'],
  ['part-help', 'help'],
  ['part-projects', 'folders'],
  ['part-climb', 'trend'],
  ['part-fix', 'rule'],
  ['part-days', 'calendar'],
  ['part-tested', 'it-test'],
  ['part-ai', 'spark'],
  ['part-tools', 'chip'],
]

interface PagesProps {
  digest: Drawn
  /** a part drawn another way, by its key */
  instead?: Readonly<Record<string, (part: DigestPart) => ReactNode>>
}
export function Pages({ digest, instead = {} }: PagesProps) {
  const { translate, lang } = useWords()
  /* the margins of a page cannot be blurred */
  const title = useHidden() && digest.name === 'student' ? '' : digest.title
  const parts = useMemo(() => {
    const ids = new Set(restOf(digest).map(part => `part-${part.key}`))
    const found = PARTS.filter(([id]) => ids.has(id))
    return found.length ? [LEAD, ...found] : NO_PARTS
  }, [digest])
  usePageParts(digest.name, parts)
  return (
    <>
      <style>{onPaper({ title, checked: digest.checked }, translate(`dig.${digest.name}`), translate('app'), lang)}</style>
      <Safe id="digest-lead" icon="report" title={digest.title} wide>
        <Lead digest={digest} />
      </Safe>
      <div className="digest-parts">
        {restOf(digest).map(part => (
          <Safe key={part.key} id={`part-${part.key}`} icon={part.icon} title={part.title} wide>
            {instead[part.key]?.(part) ?? <Part part={part} digest={digest} />}
          </Safe>
        ))}
      </div>
      {digest.left?.map(text => (
        <p key={text} className="reading">
          {text}
        </p>
      ))}
    </>
  )
}
