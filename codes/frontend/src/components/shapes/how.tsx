// The loading shape of the page on how it works: the city and its names, the player, the card of the first stop, and the
// pictures under it.
import type { ReactNode } from 'react'
import { Named, PageHead, Title, Track } from '@/components/shapes/parts'
import { Bone, Pill, Say, times, type Size } from '@/components/ui/bones'
import { measured } from '@/lib/measured'

const GROUND = { wide: 983, high: 486 }
/** Where the names stand over the city, in percent of its ground, and how long each of them is. */
const NAMES: readonly (readonly [left: number, top: number, size: Size, under?: boolean])[] = [
  [7.5, 8.4, [14, 15]],
  [17.5, 18.5, [7, 7]],
  [27.5, 28.6, [4, 9]],
  [54.4, 15.3, [14, 14]],
  [62.6, 23.6, [20, 18]],
  [70.7, 31.8, [16, 17]],
  [78.8, 40, [19, 19]],
  [92.9, 35.9, [10, 10]],
  [72.3, 93.7, [12, 13], true],
  [48.3, 88, [9, 9], true],
]
/** The middle of every place a stop stands on. */
const PADS: readonly (readonly [number, number])[] = [
  [74, 104],
  [172, 153],
  [270, 202],
  [913, 315],
  [475, 418],
  [711, 446],
]
const pad = ([x, y]: readonly [number, number]) => `M${x - 38} ${y}L${x} ${y - 19}L${x + 38} ${y}L${x} ${y + 19}Z`

const City = () => (
  <div className="window" {...measured({ fx: 0.08 })}>
    <div className="ground" {...measured(GROUND)}>
      <svg className="bit-city" viewBox={`0 0 ${GROUND.wide} ${GROUND.high}`}>
        <path d="M372 223L500 159L795 306L666 370Z" />
        {PADS.map(place => (
          <path key={place[0]} d={pad(place)} />
        ))}
      </svg>
      <div className="tags">
        {NAMES.map(([left, top, size, under]) => (
          <span key={left} className={`${under ? 'tag below' : 'tag'} pc-left pc-top`} {...measured({ left, top })}>
            <Named size={size} />
          </span>
        ))}
      </div>
    </div>
  </div>
)

const Player = () => (
  <div className="player glass">
    <Pill className="btn solid" size={[4, 5]} />
    <Pill className="btn quiet" size={0} />
    <ol className="track-line">
      {times(10, index => (
        <li key={index}>
          <Bone width="100%" height={5} />
        </li>
      ))}
    </ol>
    <Pill className="btn quiet" size={0} />
    <Pill className="btn quiet speed" size={2} signs={0} />
  </div>
)

const HANDS: readonly (readonly [Size, Size])[] = [
  [
    [8, 6],
    [9, 13],
  ],
  [
    [7, 5],
    [11, 10],
  ],
  [
    [8, 9],
    [11, 10],
  ],
]
const TOLD: readonly (readonly [name: Size, text: Size])[] = [
  [
    [16, 16],
    [55, 49],
  ],
  [
    [15, 12],
    [51, 43],
  ],
]
const Card = () => (
  <section className="step-card" data-parts={TOLD.length}>
    <header>
      <Bone className="hue" />
      <Say as="h2" size={[14, 15]} />
      <Say as="small" size={[7, 11]} />
    </header>
    <dl className="handover">
      {HANDS.flatMap(([what, name], index) => [
        index > 0 && <i key={`next${index}`} className="i" />,
        <div key={index}>
          <Say as="small" size={what} />
          <dd>
            <Say size={name} />
          </dd>
        </div>,
      ])}
    </dl>
    <ol className="tells few">
      {TOLD.map(([name, text], index) => (
        <li key={index} className="tell">
          <button type="button">
            <Bone className="well" />
            <Say size={name} />
          </button>
          <div className="fold">
            <div>
              <Say as="p" size={text} />
              <Say as="p" className="with" size={[24, 22]} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  </section>
)

const Panel = ({ title, note, wide = false, children }: { title: Size; note: Size; wide?: boolean; children: ReactNode }) => (
  <section className={wide ? 'panel wide' : 'panel'}>
    <header>
      <Title size={title} />
      <Say as="p" size={note} />
    </header>
    {children}
  </section>
)
const Chips = ({ sizes }: { sizes: readonly Size[] }) => (
  <p className="chips">
    {sizes.map((size, index) => (
      <Pill key={index} className="chip" size={size} />
    ))}
  </p>
)

export const How = () => (
  <main className="wrap how">
    <PageHead title={[12, 14]} lede={[80, 76]} />
    <section className="scene-card">
      <City />
      <Player />
      <Card />
    </section>
    <div className="how-grid">
      <Panel title={[21, 16]} note={[38, 37]} wide>
        <div className="try-out">
          <div>
            <p className="kinds">
              <Say size={[18, 16]} />
              <Say size={[22, 20]} />
            </p>
            <ul className="tries">
              {times(10, index => (
                <li key={index}>
                  <Bone className="try" />
                </li>
              ))}
            </ul>
          </div>
          <div className="verdict">
            <span className="bit-gauge">
              <Bone width={270} height={270} hole={0.8} />
            </span>
            <Say as="p" className="ruling" size={[41, 42]} />
            <Pill className="btn quiet" size={[11, 12]} />
          </div>
        </div>
      </Panel>
      <Panel title={[9, 9]} note={[60, 58]}>
        <Track
          sizes={[
            [11, 5],
            [7, 7],
          ]}
        />
        <div className="lock-line">
          <Bone className="made" />
          <Say as="p" className="dates" size={6} />
        </div>
        <p className="lock-code">
          <Pill className="snippet" size={18} signs={2} />
          <Say size={[46, 52]} />
        </p>
      </Panel>
      <Panel title={[18, 14]} note={[69, 60]}>
        <ol className="sheets">
          {times(4, index => (
            <li key={index}>
              <button type="button">
                <Bone width="76%" height={44} className="in-middle" />
                <span className="says">
                  <Say as="b" size={[16, 14]} />
                  <Say as="small" size={[16, 15]} />
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="outcome">
          <Pill className="snippet" size={19} signs={0} />
          <Pill className="chip" size={[27, 23]} />
        </p>
      </Panel>
      <Panel title={[19, 20]} note={[28, 22]}>
        <p className="pair-of">
          <Say as="b" size={2} />
          <Say size={[29, 29]} />
        </p>
        <ol className="spans">
          {times(6, index => (
            <li key={index}>
              <span className="who">
                <Named size={[9, 9]} />
              </span>
              <Bone className="track" />
            </li>
          ))}
        </ol>
        <Chips
          sizes={[
            [17, 13],
            [27, 15],
            [13, 16],
          ]}
        />
      </Panel>
      <Panel title={[18, 17]} note={[36, 41]}>
        <ol className="rooms">
          {times(3, index => (
            <li key={index}>
              <Bone className="door" />
              <Say as="b" size={[17, 14]} />
              <Say as="small" size={[23, 21]} />
              <ul>
                {times(index ? 1 : 3, job => (
                  <li key={job}>
                    <Named size={[9, 9]} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <Chips
          sizes={[
            [20, 17],
            [17, 21],
            [14, 15],
          ]}
        />
      </Panel>
    </div>
  </main>
)
