// How everyone did on one item: a tile for each result, as wide as the people in it. A face opens the same item of that learner.
import { Avatar } from '@/components/ui/avatar'
import { Icon, StatusIcon } from '@/components/ui/icon'
import { guarded } from '@/components/ui/safe'
import type { Item, Learner, Module, Status } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { markOf, nameParts, statusWord } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Hint } from '@/modules/learner/components/kit'

const ORDER: readonly Status[] = ['pass', 'partial', 'fail', 'missing', 'na']
/** more people than this in one tile are counted, not drawn */
const MOST = 24

interface Props {
  module: Module
  learner: Learner
  item: Item
  linkTo: (learner: string) => string
}
function EveryoneCard({ module, learner, item, linkTo }: Props) {
  const { translate, num, digits } = useWords()
  const people = module.learners
    .map(one => ({ one, mark: markOf(module, one, item.key) }))
    .sort((first, second) => second.mark.earned - first.mark.earned)
  const tiles = ORDER.map(status => ({ status, found: people.filter(({ mark }) => mark.status === status) })).filter(
    tile => tile.found.length,
  )
  if (people.length < 2) return null
  return (
    <section className="panel everyone" aria-labelledby="everyone">
      <header>
        <h2 id="everyone" className="with-icon">
          <Icon name="people" />
          <Hint title={translate('item.everyone')} note={translate('hint.everyone')}>
            {translate('item.everyone')}
          </Hint>
        </h2>
        <p>{translate('item.everyone.text')}</p>
      </header>
      <ul className="by-result">
        {tiles.map(({ status, found }) => (
          <li key={status} className={status} {...measured({ n: found.length })}>
            <p>
              <StatusIcon status={status} />
              {statusWord(module, status)}
              <b>{digits(found.length)}</b>
            </p>
            <ul>
              {found.slice(0, MOST).map(({ one, mark }) => (
                <li key={one.id}>
                  <Link href={linkTo(one.id)} aria-current={one.id === learner.id ? 'true' : undefined} data-testid="learner-everyone">
                    <Avatar name={one.name} repo={one.repo} size="sm" />
                    <span>{nameParts(one.name).name}</span>
                    {status !== 'na' && <em>{num(mark.earned)}</em>}
                  </Link>
                </li>
              ))}
              {found.length > MOST && <li className="more">{translate('item.everyone.more', { n: found.length - MOST })}</li>}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
export const Everyone = guarded({ id: 'everyone', icon: 'people', title: 'item.everyone' }, EveryoneCard)
