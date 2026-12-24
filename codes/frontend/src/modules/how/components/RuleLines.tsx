// The rules of one part: which result follows from what, and what is good to know.
import { Icon, StatusIcon } from '@/components/ui/icon'
import type { Rules, StopPart } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { valuesOf } from '@/modules/how/parts'

export function RuleLines({ part, statuses }: { part: StopPart; statuses: Rules['statuses'] }) {
  const words = useWords()
  const { translate, say } = words
  if (!part.rules.length) return null
  return (
    <ul className="rule-lines">
      {part.rules.map(({ key, text }) => {
        const title = key === 'note' ? translate('how.note') : statuses[key].title
        return (
          <li key={text}>
            <span data-tip={title}>
              {key === 'note' ? <Icon name="bulb" /> : <StatusIcon status={key} />}
              <span className="sr">{title}: </span>
            </span>
            {say(text, valuesOf(part, words))}
          </li>
        )
      })}
    </ul>
  )
}
