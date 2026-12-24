// What something is built with, as logos alone. The one under the pointer grows and its neighbours lean in; its callout says
// its name. Those with no room are counted, and shown with their names in the callout of the count.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { Look } from '@/lib/dto'
import { useWords } from '@/lib/words'

export interface TechMark extends Look {
  key: string
  /** the files that show it */
  note?: string | undefined
}
interface TechIconsProps {
  marks: readonly TechMark[]
  /** how many places there are, the one of the count with them; without it all of them are shown */
  most?: number
}
export function TechIcons({ marks, most = marks.length }: TechIconsProps) {
  const { translate, digits } = useWords()
  if (!marks.length) return null
  const shown = marks.length > most ? marks.slice(0, most - 1) : marks
  const rest = marks.slice(shown.length)
  return (
    <span className="tech-icons">
      {shown.map(({ key, name, icon, note }) => (
        <span key={key} role="img" aria-label={name} data-term={key} {...callout({ title: name, icon, ...(note && { note }) })}>
          <Icon name={icon} />
        </span>
      ))}
      {rest.length > 0 && (
        <small {...callout({ title: translate('tech.title'), icon: 'cube', marks: rest.map(({ name, icon }) => ({ name, icon })) })}>
          <span aria-hidden="true">+{digits(rest.length)}</span>
          <span className="sr">{rest.map(({ name }) => name).join(', ')}</span>
        </small>
      )}
    </span>
  )
}
