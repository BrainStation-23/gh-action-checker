// The loading shape of a learner's marks: the list of the items, one of them, and everyone else on it.
import { Named } from '@/components/shapes/parts'
import { Bone, Say, times, uneven, type Size } from '@/components/ui/bones'
import { measured } from '@/lib/measured'

/** The items of the marks: how wide each stands in the strip, and how long its name is. */
export const ITEMS: readonly (readonly [grow: number, name: Size])[] = [
  [15, [15, 21]],
  [5, [4, 7]],
  [10, [4, 5]],
  [15, [31, 24]],
  [20, [10, 11]],
  [5, [10, 16]],
  [10, [27, 25]],
  [10, [12, 9]],
  [5, [6, 4]],
  [5, [10, 11]],
]

const ItemShape = () => (
  <section className="item">
    <header>
      <Bone className="item-sign" />
      <div>
        <Say as="h2" size={[10, 14]} />
        <Say as="p" size={[44, 36]} />
      </div>
      <p className="of">
        <Say as="b" size={2} />
      </p>
    </header>
    <Bone className="scale" width="100%" />
    <Say as="p" className="says" size={[42, 30]} />
    <Say as="p" className="note" size={[58, 55]} />
    <ol className="points">
      {[1, 2, 3].map(index => (
        <li key={index}>
          <Bone className="i" />
          <div>
            <b className="part-name">
              <Named size={9} />
            </b>
            <Say as="p" size={28 + index * 6} />
          </div>
          <Say size={3} />
        </li>
      ))}
    </ol>
  </section>
)

/** How many people each result has. */
const RESULTS = [6, 3, 2] as const
const EveryoneShape = () => (
  <section className="panel everyone">
    <header>
      <h2 className="with-icon">
        <Named size={[8, 5]} />
      </h2>
      <Say as="p" size={[60, 54]} />
    </header>
    <ul className="by-result">
      {RESULTS.map(count => (
        <li key={count} {...measured({ n: count })}>
          <p>
            <Named size={[7, 6]} />
            <Say as="b" size={1} />
          </p>
          <ul>
            {times(count, index => (
              <li key={index}>
                <a>
                  <Named sign="ava sm" size={uneven(index + count, 8, 16)} />
                  <em>
                    <Say size={2} />
                  </em>
                </a>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  </section>
)

const Group = ({ items }: { items: typeof ITEMS }) => (
  <div>
    <h3>
      <Named size={[9, 7]} />
      <Say as="small" size={7} />
    </h3>
    {items.map(([worth, name]) => (
      <a key={`${worth}${String(name)}`}>
        <Bone className="sign-ring" hole={0.86} />
        <Say size={name} />
        <em>
          <Say size={4} />
        </em>
      </a>
    ))}
  </div>
)

export const MarksShape = () => (
  <div className="marks-grid">
    <nav className="item-list">
      <div className="item-track slides strip" data-cut>
        <Group items={ITEMS.slice(0, 6)} />
        <Group items={ITEMS.slice(6)} />
      </div>
    </nav>
    <div className="items">
      <ItemShape />
      <EveryoneShape />
    </div>
  </div>
)
