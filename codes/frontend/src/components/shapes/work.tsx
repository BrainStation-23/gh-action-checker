import { Bars, Choose, Facts, Named, PageHead, Sign, Title, Track } from '@/components/shapes/parts'
import { Bone, Pill, Say, times, uneven } from '@/components/ui/bones'

/** The cards of the Activity page, also shown while the repos are read for the first time. */
export const ActivityCards = () => (
  <>
    <section className="stage lead">
      <header>
        <Sign />
        <Say as="h1" size={[10, 11]} />
        <Say as="p" size={[50, 64]} />
        <Say as="p" size={[40, 44]} />
      </header>
      <div className="day-wave">
        <Bars count={18} height={176} />
      </div>
      <Facts
        facts={[
          [
            [7, 4],
            [13, 11],
          ],
          [
            [11, 9],
            [29, 28],
          ],
          [11, 18],
          [12, 16],
          [9, 20],
          [14, 22],
        ]}
      />
    </section>
    <div className="act-grid">
      <section className="panel wide">
        <header>
          <Title size={[15, 17]} />
          <Say as="p" size={[78, 72]} />
        </header>
        <Track
          sizes={[
            [7, 4],
            [13, 11],
            [12, 9],
          ]}
        />
        <div className="bit-rows">
          {times(10, index => (
            <p key={index}>
              <Named sign="ava sm" size={uneven(index, 10, 20)} />
              <Bone height={36} />
            </p>
          ))}
        </div>
      </section>
    </div>
  </>
)

export const Activity = () => (
  <main className="wrap activity">
    <div className="filters page-filters">
      <Choose size={[6, 7]} />
      <Choose size={[12, 12]} />
    </div>
    <ActivityCards />
  </main>
)

export const RunRowsShape = ({ count }: { count: number }) => (
  <ul className="run-rows">
    {times(count, index => (
      <li key={index}>
        <a>
          <Bone className="run-mark" />
          <span className="run-what">
            <Say as="b" size={uneven(index, 9, 22)} />
            <Say as="small" size={22} />
          </span>
          <span className="run-who">
            <Named sign="ava sm" size={uneven(index, 10, 18)} />
          </span>
          <Say className="run-cause" size={7} />
          <span className="run-took">
            <Say size={8} />
          </span>
          <Say as="time" size={11} />
          <Bone className="i" />
        </a>
      </li>
    ))}
  </ul>
)

/** One run: what it is, its jobs, the steps of one of them and what it printed. */
export const RunShape = () => (
  <>
    <section className="run-head stage">
      <Bone className="run-mark large" />
      <div>
        <Say as="h2" size={13} />
        <Say as="p" size={[6, 7]} />
      </div>
      <div className="right">
        <Pill className="live-mark" size={[10, 11]} />
        <Pill className="btn plain" size={[14, 13]} />
      </div>
      <dl>
        {times(5, index => (
          <div key={index}>
            <dt>
              <Named size={uneven(index, 5, 9)} />
            </dt>
            <dd>
              <Say size={uneven(index, 6, 14)} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
    <div className="run-grid">
      <section className="panel">
        <h3>
          <Named size={6} />
        </h3>
        <ol className="jobs">
          {times(6, index => (
            <li key={index}>
              <a>
                <Bone className="run-mark" />
                <Say as="b" size={uneven(index, 5, 22)} />
                <Bone className="lane" />
                <Say className="took" size={9} />
              </a>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel">
        <h3>
          <Named size={16} />
        </h3>
        <ol className="steps">
          {times(12, index => (
            <li key={index}>
              <Bone className="i" />
              <Say size={uneven(index, 10, 32)} />
              <Bone className="thin" />
              <Say as="small" size={9} />
            </li>
          ))}
        </ol>
      </section>
      <section className="panel wide">
        <h3>
          <Named size={[3, 2]} />
        </h3>
        <Bone className="log-wait" width="100%" />
      </section>
    </div>
  </>
)

/** The page of one run, opened by its address. */
export const Run = () => (
  <main className="wrap runs">
    <div className="run-view">
      <RunShape />
    </div>
  </main>
)

export const Runs = () => (
  <main className="wrap runs">
    <PageHead title={[4, 3]} lede={[52, 39]}>
      <Pill className="live-mark" size={10} />
    </PageHead>
    <Facts
      facts={[
        [
          [12, 8],
          [22, 24],
        ],
        [
          [6, 3],
          [22, 26],
        ],
        [
          [6, 7],
          [8, 12],
        ],
        [
          [13, 9],
          [22, 20],
        ],
      ]}
    />
    <section className="panel">
      <header>
        <Title size={[11, 16]} />
        <Say as="p" size={[68, 65]} />
      </header>
      <div className="line-chart">
        <div className="line-tools">
          <ul className="switches">
            {([[6, 3], 6, 6, 5] as const).map((size, index) => (
              <li key={index}>
                <button type="button" data-bone>
                  <i />
                  <Say size={size} />
                </button>
              </li>
            ))}
          </ul>
          <Track className="bare" sizes={[0, 0, 0, 0]} />
        </div>
        <Bars count={14} height={262} />
        <div className="bit-lines">
          {times(4, index => (
            <p key={index}>
              <Say size={6} />
              <Say size={4} />
              <Say size={5} />
            </p>
          ))}
        </div>
      </div>
    </section>
    <section className="panel">
      <div className="filters">
        <Track sizes={[[3, 2], [6, 3], 6]} />
        <Choose size={[4, 4]} />
        <Choose size={[8, 11]} />
        <Choose size={8} />
      </div>
      <RunRowsShape count={6} />
    </section>
  </main>
)
