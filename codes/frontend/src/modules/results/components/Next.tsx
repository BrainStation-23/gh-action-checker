// Where to help first: the items that stop the most people, and the people who are nearest to passing.
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import type { Learner, Module } from '@/lib/dto'
import { itemIcon, nameParts } from '@/lib/results'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'

const MOST = 3

interface NextProps {
  module: Module
  /** the marks somebody still has to earn to pass */
  leftOf: (learner: Learner) => number
  onOpen: (id: string) => void
  onFilter: (changes: Record<string, string | null>) => void
}

function Stops({ module, onFilter }: NextProps) {
  const { t, digits, site } = useWords()
  const stops = module.scoring.items
    .map(item => ({ item, people: module.learners.filter(learner => learner.needs.includes(item.title)) }))
    .filter(({ people }) => people.length)
    .sort((one, two) => two.people.length - one.people.length)
    .slice(0, MOST)
  const box = useShuffle<HTMLOListElement>(stops.map(({ item }) => item.key).join())
  if (!stops.length) return null
  return (
    <section>
      <h2>
        <Icon name="flag" />
        {t('next.stops')}
      </h2>
      <ol ref={box}>
        {stops.map(({ item, people }) => (
          <li key={item.key} data-row={item.key}>
            <button
              type="button"
              data-testid={`next-stop-${item.key}`}
              onClick={() => {
                onFilter({ needs: item.key })
              }}
            >
              <span className="well">
                <Icon name={itemIcon(site, item.key)} />
              </span>
              <b>{item.title}</b>
              <AvatarStack people={people} title={item.title} most={4} />
              <small>
                <Rolling text={`${digits(people.length)}/${digits(module.learners.length)}`} />
              </small>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Nearest({ module, leftOf, onOpen }: NextProps) {
  const { t, num, list } = useWords()
  const near = module.learners
    .filter(learner => !learner.passed)
    .map(learner => ({ learner, left: leftOf(learner) }))
    .sort((one, two) => one.left - two.left)
    .slice(0, MOST)
  const box = useShuffle<HTMLOListElement>(near.map(({ learner }) => learner.id).join())
  if (!near.length) return null
  return (
    <section>
      <h2>
        <Icon name="target" />
        {t('next.near')}
      </h2>
      <ol ref={box}>
        {near.map(({ learner, left }) => {
          const { name } = nameParts(learner.name)
          return (
            <li key={learner.id} data-row={learner.id}>
              <button
                type="button"
                data-testid={`next-near-${learner.id}`}
                {...callout({
                  title: name,
                  value: `${num(learner.percent)}%`,
                  share: learner.percent / 100,
                  note: t('needs', { list: list(learner.needs) }),
                })}
                onClick={() => {
                  onOpen(learner.id)
                }}
              >
                <Avatar name={learner.name} repo={learner.repo} />
                <b>{name}</b>
                <span className="chip">
                  <Icon name="flag" />
                  <Rolling text={t('next.left', { n: left })} />
                </span>
                <small>
                  <Rolling text={`${num(learner.percent)}%`} />
                </small>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export const Next = (props: NextProps) => (
  <div className="next">
    <Stops {...props} />
    <Nearest {...props} />
  </div>
)
