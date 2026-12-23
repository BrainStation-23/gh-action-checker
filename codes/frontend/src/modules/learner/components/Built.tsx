// What one repo is built with; each logo names the files that show it.
import { Icon } from '@/components/ui/icon'
import { Safe, With } from '@/components/ui/safe'
import { callout } from '@/lib/callout'
import type { Learner } from '@/lib/dto'
import { builtKeys, proofOf, techGroups } from '@/lib/tech'
import { useWords } from '@/lib/words'

function Kinds({ learner }: { learner: Learner }) {
  const { translate, site } = useWords()
  const groups = techGroups(site, builtKeys(learner))
  if (!groups.length) return null
  return (
    <section className="built-line" aria-label={translate('tech.title')}>
      {groups.map(({ kind, list }) => (
        <div key={kind}>
          <h2>
            <Icon name={site.icons.kinds[kind]} />
            {translate(`tech.${kind}`)}
          </h2>
          <ul>
            {list.map(look => {
              const proof = proofOf(learner, look.key)
              const folders = learner.stacks.filter(part => part.stack === look.key).map(part => part.path)
              const where = proof?.files ?? folders
              return (
                <li
                  key={look.key}
                  tabIndex={0}
                  data-term={look.key}
                  {...callout({
                    title: look.name,
                    icon: look.icon,
                    ...(proof ? { value: translate('tech.files', { n: proof.count }) } : {}),
                    note: where.join('\n'),
                  })}
                >
                  <Icon name={look.icon} />
                  {look.name}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}

/** The page does without the files' answer; this row is where its absence is said. */
export function Built(props: { learner: Learner }) {
  const { translate } = useWords()
  return (
    <Safe id="built" icon="cube" title={translate('tech.title')} look="line" shape={null}>
      <With answer="tech">
        <Kinds {...props} />
      </With>
    </Safe>
  )
}
