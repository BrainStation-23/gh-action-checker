import { Lines, Named, PageHead, Sign, Title, Track } from '@/components/shapes/parts'
import { Bone, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'
import { SITE_PART } from '@/lib/enums.generated'

/** An address without a page. */
export const Missing = () => (
  <main className="wrap">
    <div className="empty">
      <Bone className="i" />
      <Say as="b" size={[12, 19]} />
      <Say as="p" size={[42, 40]} />
      <div className="places">
        {times(5, index => (
          <Pill key={index} className="btn plain" size={uneven(index, 5, 8)} />
        ))}
      </div>
    </div>
  </main>
)

const PICKS: readonly (readonly [name: Size, who: Size])[] = [
  [
    [16, 15],
    [28, 24],
  ],
  [
    [11, 6],
    [40, 38],
  ],
  [
    [20, 17],
    [40, 41],
  ],
]
const STEPS: readonly Size[] = [[29, 24], [31, 30], 36, [35, 43], 11, 30]
export const Guide = () => (
  <main className="wrap guide">
    <section className="slide cover">
      <div>
        <Sign />
        <Say as="h1" size={[26, 34]} />
        <Say as="p" className="lede" size={[196, 156]} />
        <Say as="p" className="note" size={[50, 47]} />
      </div>
      <nav className="picks">
        {PICKS.map(([name, who], index) => (
          <a key={index}>
            <b className="with-icon">
              <Named size={name} />
            </b>
            <Say size={who} />
            <Bone className="i" />
          </a>
        ))}
      </nav>
    </section>
    <section className="slide">
      <h2>
        <Named size={[26, 17]} />
      </h2>
      <Say as="p" className="lede" size={[93, 71]} />
      <ol className="path">
        {STEPS.map((size, index) => (
          <li key={index}>
            <Bone className="disc" />
            <Say as="b" size={14} />
            <Say as="p" size={size} />
          </li>
        ))}
      </ol>
    </section>
  </main>
)

const QUESTIONS: readonly (readonly Size[])[] = [
  [86, 94, 70, 88, 64],
  [[162, 133], 215, 257, 141],
  [96, 140, 170],
]
const Downloads = ({ title, note }: { title: Size; note?: Size }) => (
  <>
    <h3>
      <Named size={title} />
    </h3>
    {note && <Say as="p" className="note" size={note} />}
    <div className="downloads">
      {times(4, index => (
        <Pill key={index} className="btn plain" size={5} />
      ))}
    </div>
  </>
)
export const Paper = () => (
  <main className="wrap">
    <PageHead title={[22, 21]} lede={[172, 138]} />
    <div className="paper-grid">
      <div className="sheet">
        <section>
          <Say as="h2" size={[12, 9]} />
          {QUESTIONS.map((group, index) => (
            <div key={index}>
              <Say as="h3" size={[16, 14]} />
              <ol className="lines">
                {group.map((size, line) => (
                  <li key={line} className={line % 2 === 0 && line === group.length - 1 ? 'wide' : ''}>
                    <Say as="p" size={size} />
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </div>
      <aside className="maker">
        <h2>
          <Named size={[14, 16]} />
        </h2>
        <fieldset className="choices">
          <legend>
            <Named size={8} />
          </legend>
          {([18, [13, 8], 14] as const).map((size, index) => (
            <label key={index}>
              <Bone width={20} height={20} />
              <Bone className="i" />
              <Say size={size} />
            </label>
          ))}
        </fieldset>
        <div className="until">
          <h3>
            <Named size={8} />
          </h3>
          <div className="select">
            <Pill className="btn plain" size={19} />
          </div>
        </div>
        <Downloads title={[14, 19]} />
        <Downloads title={[17, 14]} note={[66, 64]} />
        <Say as="p" className="note" size={[62, 60]} />
      </aside>
    </div>
  </main>
)

/** What asks before it opens: a sign, a title, a line and a field. */
const Asks = () => (
  <section className="stage asks">
    <Sign />
    <Say as="h1" size={[24, 22]} />
    <Say as="p" size={[76, 66]} />
    <form>
      <Pill className="field" size={30} />
      <Pill className="btn solid" size={[12, 14]} />
    </form>
  </section>
)
export const MyPage = () => (
  <main className="wrap digest me">
    <Asks />
  </main>
)
export const Trainer = () => (
  <main className="wrap trainer">
    <PageHead title={[12, 16]} lede={[34, 34]} />
    <section className="panel wide">
      <header>
        <Title size={[12, 12]} />
        <Say as="p" size={[88, 78]} />
      </header>
      <div className="alike-says">
        <Bone className="disc" />
        <p>
          <Say as="b" size={[38, 36]} />
          <Say size={[66, 70]} />
        </p>
      </div>
      <Lines sizes={[60, 72, 54]} />
    </section>
  </main>
)

/** The parts of the server on the API's page. */
export const PartShapes = () =>
  SITE_PART.map((part, index) => (
    <li key={part}>
      <Bone className="disc" />
      <Say as="b" size={uneven(index, 6, 12)} />
      <Say as="small" size={uneven(index, 5, 9)} />
      <Bone className="i state" />
      <Say className="ms" size={6} />
      <Bone className="pace" />
    </li>
  ))

/** When an answer comes and what to do with it: the name of each, and its text. */
const WHY: readonly (readonly [name: Size, text: Size])[] = [
  [
    [4, 3],
    [48, 44],
  ],
  [
    [10, 9],
    [56, 50],
  ],
]
/** The heads of an answer: how long each name is, and its value. */
const HEADS = [
  [12, 31],
  [13, 24],
  [4, 20],
  [14, 6],
] as const
const EdgeShapes = () => (
  <section className="edge-cases">
    <h3>
      <Named size={[10, 9]} />
    </h3>
    <ul className="edges">
      {times(5, index => (
        <li key={index}>
          <button type="button">
            <Bone className="disc" />
            <Say as="b" size={uneven(index, 10, 22)} />
            <Say as="small" size={uneven(index, 30, 58)} />
            <Pill className="chip" size={3} signs={0} />
          </button>
        </li>
      ))}
    </ul>
  </section>
)

/** How many addresses each part of the API has. */
const PARTS = [3, 3, 3, 5, 10] as const
export const Endpoints = () => (
  <main className="wrap api" data-open={new URLSearchParams(location.search).has('at') ? '' : undefined}>
    <PageHead title={[3, 5]} lede={[108, 96]}>
      <Pill className="btn plain" size={[17, 16]} signs={2} />
    </PageHead>
    <section className="now">
      <header>
        <Bone className="beat" />
        <Say as="h2" size={[18, 18]} />
        <Pill className="btn quiet" size={[10, 9]} />
      </header>
      <ul>
        <PartShapes />
      </ul>
    </section>
    <div className="api-grid">
      <aside className="addresses">
        <Bone className="field" width="100%" height={38} />
        <nav className="slides" data-cut>
          {PARTS.map((count, part) => (
            <section key={part}>
              <h2>
                <Named size={8} />
              </h2>
              {times(count, index => (
                <a key={index}>
                  <Bone className="method" width={44} height={23} />
                  <Say as="code" className="address-path" size={uneven(index + part, 11, 26)} />
                  <Say as="small" size={uneven(index + part, 16, 30)} />
                </a>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <article className="one-address">
        <Pill className="btn plain to-all" size={[13, 11]} />
        <header>
          <p>
            <Bone className="method" width={44} height={23} />
            <Say as="code" className="address-path" size={16} />
            <Bone className="btn" width={34} />
          </p>
          <Say as="h2" size={[25, 18]} />
          <Say as="p" size={[118, 104]} />
        </header>
        <div className="try-out">
          <div className="with-icon">
            <Bone className="field" width="82%" height={38} />
            <Pill className="btn solid" size={[3, 6]} />
          </div>
        </div>
        <div className="exchange">
          <div className="answers-bar">
            <Track sizes={[3, 3, 3, 3, 3]} />
            <div className="which">
              <Pill className="btn plain" size={[8, 9]} />
              <Pill className="btn plain" size={[9, 6]} />
            </div>
          </div>
          <div className="sides" data-tall="">
            <section>
              <header>
                <Say as="h3" size={[7, 5]} />
                <Track sizes={[4, 10, 6]} />
              </header>
              <div className="painted">
                <pre>
                  <Say as="p" size={40} />
                </pre>
                <Bone className="btn" width={34} />
              </div>
              <dl className="why-so">
                {WHY.map(([name, text], index) => (
                  <div key={index}>
                    <dt>
                      <Named size={name} />
                    </dt>
                    <dd>
                      <Say size={text} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="answered">
              <header>
                <Say as="h3" size={[6, 5]} />
                <Pill className="chip" size={3} signs={0} />
                <Say as="p" size={[24, 22]} />
              </header>
              <dl className="heads">
                {HEADS.map(([name, value], index) => (
                  <div key={index}>
                    <dt>
                      <Say size={name} />
                    </dt>
                    <dd>
                      <Say size={value} />
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="painted">
                <pre>
                  <Lines sizes={[2, 18, 26, 22, 30, 16, 24, 28, 12, 20, 25, 17, 29, 14, 21]} />
                </pre>
                <Bone className="btn" width={34} />
              </div>
            </section>
            <EdgeShapes />
          </div>
        </div>
      </article>
    </div>
  </main>
)

export const Docs = () => (
  <main className="wrap">
    <div className="read-bar">
      <Pill className="btn plain" size={[15, 14]} />
      <span className="with-icon">
        <Named size={9} />
      </span>
    </div>
    <div className="read-grid">
      <article>
        <div className="md">
          <h1 className="titled">
            <Bone className="well" />
            <Say size={21} />
          </h1>
          <Lines sizes={[90, 250, 260, 130]} />
          <Title size={12} />
          <Lines sizes={[240, 160, 300, 220]} />
          <Title size={16} />
          <Lines sizes={[280, 190]} />
        </div>
      </article>
      <nav className="toc" data-cut>
        <h2>
          <Named size={[12, 11]} />
        </h2>
        {times(16, index => (
          <a key={index}>
            <Named size={uneven(index, 8, 24)} />
          </a>
        ))}
      </nav>
    </div>
  </main>
)
