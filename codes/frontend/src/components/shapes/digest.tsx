import { Facts, Named, PageHead, Sign, Title } from '@/components/shapes/parts'
import { Bone, Ink, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'
import { measured } from '@/lib/measured'

const FACTS: readonly (readonly [Size, Size])[] = [
  [
    [6, 3],
    [20, 16],
  ],
  [
    [20, 16],
    [14, 13],
  ],
  [
    [7, 4],
    [10, 7],
  ],
  [
    [19, 19],
    [24, 21],
  ],
]

/** Where the bands of the marks usually begin, and how wide they are. */
const BANDS = [
  [0, 50],
  [50, 20],
  [70, 15],
  [85, 15],
] as const

/** The report of one person has a face, what went well and one place on the scale. */
const isStudent = () => location.pathname.startsWith('/reports/student')

const Well = () => (
  <ul className="digest-tiles">
    {times(4, index => (
      <li key={index}>
        <Bone className="hue" />
        <p>
          <Say size={uneven(index, 9, 20)} />
          <Say as="small" size={[10, 9]} />
        </p>
        <Say as="b" size={2} />
      </li>
    ))}
  </ul>
)
const Next = () => (
  <ol className="next-steps">
    {times(3, index => (
      <li key={index}>
        <Bone className="hue" />
        <p>
          <Say size={uneven(index, 10, 24)} />
          <Say as="small" size={[15, 12]} />
        </p>
        <Bone className="next-track" />
        <Say as="b" className="figure" size={4} />
      </li>
    ))}
  </ol>
)

/** What stands beside the marks: three things to do, or what went well. */
const Side = () => (
  <section className="lead-side">
    <header>
      <Say as="h2" size={[15, 13]} />
      <Say as="p" size={[52, 40]} />
    </header>
    {isStudent() ? <Well /> : <Next />}
  </section>
)

const Lead = () => (
  <section className="stage digest-lead">
    <header>
      <div className="lead-who">
        {isStudent() ? <Bone className="ava lg" /> : <Sign />}
        <div>
          <Say as="h1" size={[17, 15]} />
          <Say as="p" size={[26, 22]} />
        </div>
      </div>
      <Say as="p" className="lead-says" size={[54, 46]} />
      <Say as="p" className="lead-more" size={[58, 50]} />
    </header>
    <div className="lead-ring">
      <Bone className="ring-face" hole={0.76} />
      <Pill className="lead-band" size={9} signs={0} />
    </div>
    <Side />
    <div className="stand-scale">
      <p className="key stand-names">
        {BANDS.map(([from]) => (
          <Say key={from} size={[15, 14]} />
        ))}
      </p>
      <div className="stand-field" {...measured({ rows: isStudent() ? 1 : 3 })}>
        {BANDS.map(([from, wide]) => (
          <Bone key={from} className="band-bone" sizes={{ left: from, breadth: wide }} />
        ))}
      </div>
      <p className="stand-axis">
        {times(5, index => (
          <Say key={index} size={index ? 2 : 1} />
        ))}
      </p>
    </div>
    {!isStudent() && <Facts facts={FACTS} />}
  </section>
)

const Steps = () => (
  <section className="panel wide">
    <header>
      <Title size={[19, 21]} />
      <Say as="p" size={[70, 62]} />
    </header>
    <div className="stairs">
      <ol>
        {times(9, index => (
          <li key={index}>
            <p>
              <Named sign="hue" size={uneven(index, 9, 26)} />
            </p>
            <span className="stair-track">
              <Bone className="stair-bone pc-left" width={`${uneven(index, 8, 18)}%`} sizes={{ left: 70 - index * 8 }} />
            </span>
            <Say as="b" size={4} />
          </li>
        ))}
      </ol>
    </div>
  </section>
)

/** A drawn report under its bar. */
export const DigestShape = () => (
  <div className="digest-wait bones" inert>
    <Lead />
    <div className="digest-parts">
      <Steps />
    </div>
    <Ink name="digest" />
  </div>
)

const Bar = () => (
  <div className="digest-bar glass">
    <i className="rim" />
    <div className="digest-who">
      <Pill className="btn quiet" size={[15, 14]} signs={2} />
    </div>
    <div className="digest-do">
      <Pill className="btn plain" size={[4, 9]} signs={2} />
      <Pill className="btn plain" size={5} />
    </div>
  </div>
)

/** Everyone a report can be opened for. */
const People = () => (
  <>
    <PageHead title={[13, 16]} lede={[60, 58]} />
    <section className="panel">
      <h2 className="titled">
        <Say size={14} />
      </h2>
      <ul className="digest-people">
        {times(12, index => (
          <li key={index}>
            <a>
              <Bone className="ava" />
              <span>
                <Say size={uneven(index, 9, 18)} />
                <Say as="small" size={uneven(index, 8, 14)} />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  </>
)

export const Digest = () => {
  const picked = !isStudent() || new URLSearchParams(location.search).has('learner')
  return (
    <main className="wrap digest">
      {picked && <Bar />}
      {picked ? (
        <>
          <Lead />
          <div className="digest-parts">
            <Steps />
          </div>
        </>
      ) : (
        <People />
      )}
    </main>
  )
}
