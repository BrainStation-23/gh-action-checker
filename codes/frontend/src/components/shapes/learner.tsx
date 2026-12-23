import { Named } from '@/components/shapes/parts'
import { Bone, Ink, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'

/** The items of the marks: how wide each stands in the strip, and how long its name is. */
const ITEMS: readonly (readonly [grow: number, name: Size])[] = [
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
const TABS: readonly Size[] = [
  [5, 5],
  [8, 11],
  [2, 3],
  [4, 3],
  [7, 5],
  [8, 6],
  [4, 3],
  [13, 14],
]
const BUILT: readonly (readonly Size[])[] = [
  [[23, 19], 6, 8],
  [[9, 9], 9],
  [[17, 14], 13, 10],
  [[18, 17], 9, 5],
  [[5, 5], 7],
  [[12, 9], 10, 5],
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
      {[1, 2, 3].map(at => (
        <li key={at}>
          <Bone className="i" />
          <div>
            <b className="part-name">
              <Named size={9} />
            </b>
            <Say as="p" size={28 + at * 6} />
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
        <li key={count} style={{ '--n': count }}>
          <p>
            <Named size={[7, 6]} />
            <Say as="b" size={1} />
          </p>
          <ul>
            {times(count, at => (
              <li key={at}>
                <a>
                  <Named sign="ava sm" size={uneven(at + count, 8, 16)} />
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

const Head = () => (
  <header className="learner-head lit-tone-rest">
    <Bone className="ava xl" />
    <div className="says">
      <Say as="h1" size={14} />
      <Say as="p" size={[72, 84]} />
      <p className="seals">
        <Pill className="chip" size={[7, 8]} />
        <Pill className="chip" size={4} />
        <Say size={[8, 7]} />
      </p>
    </div>
    <div className="total">
      <Bone className="ring-face" hole={0.8} style={{ flex: 'none' }} />
      <Say size={[21, 22]} />
    </div>
    <nav className="mark-strip slides" data-cut>
      {ITEMS.map(([worth, name]) => (
        <a key={`${worth}${String(name)}`} style={{ flexGrow: worth }}>
          <span className="cells">
            <Bone width="100%" height={11} />
          </span>
          <span className="tag">
            <Bone className="i" />
            <Say as="b" size={name} />
            <Say as="small" size={5} />
          </span>
        </a>
      ))}
    </nav>
  </header>
)

export const Learner = () => (
  <main className="wrap learner">
    <Head />
    <section className="built-line">
      {BUILT.map(([head = 0, ...names], group) => (
        <div key={group}>
          <h2>
            <Named size={head} />
          </h2>
          <ul>
            {names.map((size, at) => (
              <li key={at}>
                <Named size={size} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
    <div className="tab-row glass bones" inert>
      <i className="rim" />
      <nav className="seg tabs">
        {TABS.map((size, at) => (
          <a key={at} aria-current={at ? undefined : 'page'}>
            <Named size={size} />
          </a>
        ))}
      </nav>
      <div className="select end">
        <Pill className="btn quiet" size={[7, 6]} />
      </div>
      <Ink of="tabs" />
    </div>
    <div className="tab-body">
      <MarksShape />
    </div>
  </main>
)
