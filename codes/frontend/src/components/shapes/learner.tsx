import { ITEMS } from '@/components/shapes/marks'
import { Named } from '@/components/shapes/parts'
import { TabShape } from '@/components/shapes/tabs'
import { Bone, Ink, Pill, Say, type Size } from '@/components/ui/bones'
import { measured } from '@/lib/measured'

/** The tabs in their order, and how long the name of each is. */
const TABS: readonly (readonly [tab: string, name: Size])[] = [
  ['marks', [5, 5]],
  ['activity', [8, 11]],
  ['ai', [2, 3]],
  ['code', [4, 3]],
  ['commits', [7, 5]],
  ['branches', [8, 6]],
  ['runs', [4, 3]],
  ['pulls', [13, 14]],
]
/** The tab the address asks for. */
function tabHere(): string {
  const wanted = new URLSearchParams(location.search).get('tab')
  return TABS.some(([tab]) => tab === wanted) && wanted ? wanted : 'marks'
}
const BUILT: readonly (readonly Size[])[] = [
  [[23, 19], 6, 8],
  [[9, 9], 9],
  [[17, 14], 13, 10],
  [[18, 17], 9, 5],
  [[5, 5], 7],
  [[12, 9], 10, 5],
]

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
      <Bone className="ring-face" hole={0.8} />
      <Say size={[21, 22]} />
    </div>
    <nav className="mark-strip slides" data-cut>
      {ITEMS.map(([worth, name]) => (
        <a key={`${worth}${String(name)}`} className="grows" {...measured({ grow: worth })}>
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
            {names.map((size, index) => (
              <li key={index}>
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
        {TABS.map(([tab, size]) => (
          <a key={tab} aria-current={tab === tabHere() ? 'page' : undefined}>
            <Named size={size} />
          </a>
        ))}
      </nav>
      <div className="select end">
        <Pill className="btn quiet" size={[7, 6]} />
      </div>
      <Ink name="tabs" />
    </div>
    <div className="tab-body">
      <TabShape tab={tabHere()} />
    </div>
  </main>
)
