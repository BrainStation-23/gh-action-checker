// Everything the repos are built with, by what it does. A technology filters the table to the people who use it.
import { AvatarStack } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Safe, With } from '@/components/ui/safe'
import { Panel } from '@/components/charts/panel'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
import { builtKeys, techGroups } from '@/lib/tech'
import { useWords } from '@/lib/words'
import type { ChartProps } from '@/modules/results/components/ChartPart'

/** no more columns than there are kinds: an empty one would be a hole in the card */
const COLUMNS = 4

function Kinds({ module, onFilter }: ChartProps) {
  const { translate, digits, site } = useWords()
  const { learners } = module
  const groups = techGroups(site, learners.flatMap(builtKeys))
  if (!groups.length) return null
  return (
    <Panel id="built" icon="cube" wide title={translate('chart.built')} note={translate('tech.text')}>
      <div className="built" {...measured({ columns: Math.min(COLUMNS, groups.length) })}>
        {groups.map(({ kind, list }) => (
          <section key={kind}>
            <h3>
              <Icon name={site.icons.kinds[kind]} />
              {translate(`tech.${kind}`)}
            </h3>
            <ul>
              {list
                .map(look => ({ look, users: learners.filter(learner => builtKeys(learner).includes(look.key)) }))
                .sort((one, two) => two.users.length - one.users.length)
                .map(({ look, users }) => (
                  <li key={look.key}>
                    <button
                      type="button"
                      aria-label={`${look.name}: ${translate('learners.n', { n: users.length })}`}
                      data-testid={`built-${look.key}`}
                      data-term={look.key}
                      {...callout({ title: look.name, icon: look.icon, value: translate('learners.n', { n: users.length }) })}
                      onClick={() => {
                        onFilter({ stack: look.key })
                      }}
                    >
                      <Icon name={look.icon} />
                      <b>{look.name}</b>
                      <AvatarStack people={users} title={look.name} most={3} />
                      <small>
                        <Rolling text={digits(users.length)} />
                      </small>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  )
}

/** The page does without the files' answer; this card is where its absence is said. */
export function BuiltWith(props: ChartProps) {
  const { translate } = useWords()
  return (
    <Safe id="built" icon="cube" title={translate('chart.built')} wide>
      <With answer="tech">
        <Kinds {...props} />
      </With>
    </Safe>
  )
}
