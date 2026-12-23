import { Bars, Choose, Named, PageHead, Title } from '@/components/shapes/parts'
import { Bone, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'

const KINDS: readonly Size[] = [[4, 7], [5, 4], [8, 5], [4, 3], 5]
const FACTS: readonly Size[] = [11, 13, [6, 7], [5, 7], [7, 7], [15, 14]]
const FIRSTS: readonly Size[] = [6, 6, [4, 3], [5, 4], [8, 9], [6, 6], [6, 5], [2, 4]]
/** the name of each check, and the sentence under it */
const CHECKS: readonly (readonly [name: Size, text: Size])[] = [
  [
    [14, 14],
    [54, 50],
  ],
  [
    [13, 10],
    [54, 38],
  ],
  [
    [14, 9],
    [62, 50],
  ],
  [
    [15, 11],
    [60, 52],
  ],
  [
    [19, 14],
    [46, 40],
  ],
  [
    [17, 13],
    [50, 44],
  ],
]

/** The repo on screen, also while another part of the page is already here. */
export const GrowthStage = () => (
  <section className="stage grow-stage">
    <header>
      <Bone className="ava lg" />
      <div>
        <Say as="h2" size={16} />
        <Say as="p" size={[30, 30]} />
      </div>
      <div className="grow-tools">
        <Pill className="btn plain" size={[14, 11]} />
      </div>
    </header>
    <div className="now-lines">
      <p>
        <Say as="b" className="figure" size={6} />
        <Say as="small" size={5} />
      </p>
      <ul>
        {KINDS.map((size, index) => (
          <li key={index}>
            <button type="button">
              <Bone className="dot" />
              <Say size={size} />
              <Say as="b" size={5} />
              <Bone className="now-share" />
            </button>
          </li>
        ))}
      </ul>
    </div>
    <div className="grow-picture">
      <div className="tank">
        <div className="bit-bars bit-rise">
          {times(18, index => (
            <Bone key={index} height={`${14 + index * 3.2 + uneven(index, 0, 9)}%`} />
          ))}
        </div>
      </div>
      <div className="tank-days" />
      <div className="player glass">
        <i className="rim" />
        <Bone className="btn quiet square" />
        <Bone className="btn solid square" />
        <Bone className="btn quiet square" />
        <span className="tube">
          <Bone className="tube-water" />
        </span>
        <Say className="player-at" size={9} />
      </div>
    </div>
    <article className="now-commit">
      <header>
        <Bone className="hue" />
        <h2>
          <Say size={46} />
        </h2>
        <p className="now-updown">
          <Say as="b" size={4} />
          <Say as="b" size={3} />
        </p>
      </header>
      <ul className="now-facts">
        {FACTS.map((size, index) => (
          <li key={index}>
            <Named sign={index ? 'i' : 'ava sm'} size={size} />
          </li>
        ))}
      </ul>
      <ul className="now-files">
        {times(3, index => (
          <li key={index}>
            <Bone height={8} />
            <Say size={uneven(index, 14, 34)} />
            <Say as="small" size={3} />
          </li>
        ))}
      </ul>
    </article>
    <ul className="now-firsts">
      {FIRSTS.map((size, index) => (
        <li key={index}>
          <button type="button">
            <Bone className="hue" />
            <Say size={size} />
            <Say as="small" size={[6, 7]} />
          </button>
        </li>
      ))}
    </ul>
  </section>
)

export const Growth = () => (
  <main className="wrap growth">
    <PageHead title={[7, 6]} lede={[60, 54]} />
    <GrowthStage />
    <section className="grow-checks">
      <header>
        <Title size={[12, 16]} />
        <Say as="p" size={[62, 60]} />
      </header>
      <ul>
        {CHECKS.map(([name, text], index) => (
          <li key={index}>
            <section className="panel">
              <header>
                <Title size={name} />
                <Say as="p" size={text} />
              </header>
              <Say as="b" className="figure check-figure" size={3} />
              <Bars count={12} height={104} />
            </section>
          </li>
        ))}
      </ul>
    </section>
    <section className="panel grow-everyone">
      <header>
        <Title size={[8, 4]} />
        <Say as="p" size={[70, 66]} />
        <div className="select">
          <Choose size={[12, 13]} />
        </div>
      </header>
      <ul>
        {times(10, index => (
          <li key={index}>
            <span className="small-card">
              <span className="small-who">
                <Named sign="ava sm" size={uneven(index, 10, 20)} />
              </span>
              <Bone className="small-picture" />
              <span className="small-says">
                <Say size={12} />
                <Say size={10} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  </main>
)
