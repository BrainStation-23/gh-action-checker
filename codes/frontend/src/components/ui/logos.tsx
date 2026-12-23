// Everything one repo is built with, as a line of logos; what does not fit is counted and named in the callout.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { Learner } from '@/lib/dto'
import { builtKeys, proofOf, techGroups } from '@/lib/tech'
import { useWords } from '@/lib/words'

export function Logos({ learner, most }: { learner: Learner; most: number }) {
  const { translate, digits, site } = useWords()
  const looks = techGroups(site, builtKeys(learner)).flatMap(group => group.list)
  const shown = looks.length > most + 1 ? looks.slice(0, most) : looks
  const rest = looks.slice(shown.length)
  if (!looks.length) return null
  return (
    <span className="stacks">
      {shown.map(look => {
        const folders = learner.stacks.filter(part => part.stack === look.key).map(part => part.path)
        const where = (proofOf(learner, look.key)?.files ?? folders).filter(path => path !== '.')
        return (
          <span
            key={look.key}
            role="img"
            aria-label={look.name}
            data-term={look.key}
            {...callout({ title: look.name, icon: look.icon, note: where.join('\n') })}
          >
            <Icon name={look.icon} />
          </span>
        )
      })}
      {rest.length > 0 && (
        <small {...callout({ title: translate('tech.title'), icon: 'cube', note: rest.map(look => look.name).join(', ') })}>
          +{digits(rest.length)}
        </small>
      )}
    </span>
  )
}
