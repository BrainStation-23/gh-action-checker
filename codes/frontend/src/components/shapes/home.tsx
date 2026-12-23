import { Bars, Named, Title } from '@/components/shapes/parts'
import { Bone, Ink, Pill, Say, type Size } from '@/components/ui/bones'

/** The open middle of the floor the blocks of the ring stand on (lib/blocks.ts). */
const RING_HOLE = 0.685

/** How high the picture of a tile is, by the width of the tile. */
const ART: Readonly<Record<string, number>> = { w5: 101, w4: 82, w3: 82 }
/** The names under the ring, one for each block. */
const NAMES: readonly Size[] = [
  [13, 14],
  [18, 24],
  [34, 28],
  [7, 6],
  [30, 26],
  [16, 13],
  [7, 8],
  [13, 16],
  [9, 7],
  [13, 13],
]

/** `alone`: the page around it is there already. */
export const TileShape = ({ width, alone = false }: { width: string; alone?: boolean }) => (
  <li className={`tile ${width} ${alone ? 'bones' : ''}`} inert={alone}>
    <a>
      <span className="tile-name">
        <Bone className="hue" />
        <Say as="b" size={[8, 6]} />
      </span>
      <span className="tile-figure">
        <Say as="b" className="figure" size={3} />
        <Say as="small" size={[11, 9]} />
      </span>
      <span className="tile-art">
        <Bars count={12} height={ART[width] ?? 62} />
      </span>
      <Say className="tile-says" size={[37, 32]} />
    </a>
    {alone && <Ink />}
  </li>
)

const Ring = () => (
  <div className="hero-ring">
    <div className="block-ring">
      <Bone className="ring-floor" hole={RING_HOLE} />
      <div className="ring-says">
        <Say as="b" className="figure" size={2} />
        <Say size={[13, 15]} />
      </div>
    </div>
    <ul className="ring-names">
      {NAMES.map((size, at) => (
        <li key={at}>
          <a>
            <Named size={size} />
          </a>
        </li>
      ))}
    </ul>
    <Say as="p" className="ring-says-how" size={[72, 56]} />
  </div>
)

export const Home = () => (
  <main className="wrap home">
    <section className="hero">
      <div className="hero-says">
        <Say as="h1" size={[30, 38]} />
        <Say as="p" size={[128, 122]} />
        <div className="hero-find glass">
          <i className="rim" />
          <Bone className="i" style={{ flex: 'none' }} />
          <Say size={[29, 27]} />
          <Bone width={42} height={30} style={{ flex: 'none' }} />
        </div>
        <div className="hero-goes">
          <Pill className="btn solid" size={[15, 11]} />
          <Pill className="btn plain" size={[13, 11]} />
        </div>
        <a className="orb-line">
          <Bone width={76} height={76} style={{ flex: 'none', borderRadius: '50%' }} />
          <span className="orb-says">
            <Say as="b" size={[21, 18]} />
            <Say as="small" size={[18, 21]} />
          </span>
        </a>
      </div>
      <Ring />
    </section>
    <section className="places">
      <Title size={[19, 13]} />
      <ul>
        {['w5', 'w4', 'w3', 'w4', 'w4', 'w4'].map((width, at) => (
          <TileShape key={at} width={width} />
        ))}
      </ul>
    </section>
  </main>
)
