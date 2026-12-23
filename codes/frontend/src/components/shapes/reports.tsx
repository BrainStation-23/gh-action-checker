// The loading shape of the reports: the two drawn ones, the names of the tables, and one table under its glance.
import type { ReactNode } from 'react'
import { Bars, Choose, Facts, Named, PageHead, Title, Track } from '@/components/shapes/parts'
import { Bone, Ink, Say, times, uneven, type Size } from '@/components/ui/bones'

const FEW = 4
const Split = ({ count }: { count: number }) => (
  <section className="split" data-few={count <= FEW || undefined}>
    <h2 className="with-icon">
      <Named size={5} />
    </h2>
    <ul>
      {times(count, at => (
        <li key={at}>
          <button type="button">
            <span className="split-name">
              <Named size={uneven(at, 4, 11)} />
            </span>
            <i data-bone style={{ '--v': uneven(at, 2, 9) / 10 }} />
            <Say as="b" size={2} />
          </button>
        </li>
      ))}
    </ul>
  </section>
)
/** How long the names of the reports are. */
const SETS: readonly Size[] = [
  [8, 10],
  [6, 5],
  [7, 4],
  [4, 3],
  [9, 4],
  [8, 7],
  [12, 8],
  [15, 14],
  [13, 15],
  [6, 11],
  [9, 8],
  [28, 20],
  [24, 15],
]

/** Where the bands of the marks begin, and how wide they are, in percent. */
const BANDS = [
  [0, 50],
  [50, 20],
  [70, 15],
  [85, 15],
] as const
const GroupSheet = () => (
  <div className="sheet-scale">
    {BANDS.map(([from, wide]) => (
      <Bone key={from} style={{ inset: `0 auto 0 ${from}%`, width: `calc(${wide}% - 3px)`, margin: 0, borderRadius: '14px 14px 0 0' }} />
    ))}
  </div>
)
const StudentSheet = () => (
  <ol className="sheet-stairs">
    {times(10, at => (
      <li key={at}>
        <Bone style={{ position: 'absolute', inset: `0 auto 0 ${at * 10}%`, width: '10%', borderRadius: 99 }} />
      </li>
    ))}
  </ol>
)

/** One of the two drawn reports, by its name and a sheet of it. */
const Choice = ({ name, says, children }: { name: Size; says: Size; children: ReactNode }) => (
  <div className="stage digest-choice">
    <div className="choice-says">
      <Bone className="hue" />
      <Say as="h2" size={name} />
      <Say as="p" size={says} />
    </div>
    <div className="choice-sheet">{children}</div>
  </div>
)

const COLUMNS = 8
const Table = () => (
  <div className="scroll report-scroll">
    <table className="report-table">
      <thead>
        <tr>
          {times(COLUMNS, at => (
            <th key={at}>
              <button type="button">
                <Named size={uneven(at, 5, 10)} />
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {times(8, row => (
          <tr key={row}>
            {times(COLUMNS, at => (
              <td key={at}>
                <Say size={at ? uneven(row + at, 3, 11) : uneven(row, 12, 20)} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

const Asked = () => (
  <div className="asked">
    <Facts
      facts={[
        [4, [4, 10]],
        [5, [10, 4]],
        [7, 9],
        [8, 12],
        [6, 11],
      ]}
    />
    <div className="glance" style={{ '--n': 3 }}>
      <section className="split over-days">
        <h2 className="with-icon">
          <Named size={[35, 29]} />
        </h2>
        <Bars count={10} height={128} />
      </section>
      {[3, 7, 5].map(count => (
        <Split key={count} count={count} />
      ))}
    </div>
    <section className="panel report-panel">
      <div className="asked-bar">
        <Title size={[8, 10]} />
        <Track sizes={[5, 5]} />
        <Choose size={[9, 10]} />
        <Choose size={[7, 4]} />
        <Choose size={[6, 9]} />
      </div>
      <div className="report-filters">
        <Bone className="field report-find" height={38} />
        {times(5, at => (
          <Choose key={at} size={uneven(at, 5, 10)} />
        ))}
      </div>
      <Table />
    </section>
  </div>
)
/** One report, while the page around it is already here. */
export const ReportShape = () => (
  <div className="bones" inert>
    <Asked />
    <Ink />
  </div>
)

export const Reports = () => (
  <main className="wrap reports">
    <PageHead title={7} lede={[62, 65]}>
      <Choose size={[19, 15]} />
    </PageHead>
    <div className="digest-choices">
      <Choice name={[17, 16]} says={[27, 24]}>
        <GroupSheet />
      </Choice>
      <Choice name={[14, 15]} says={[33, 30]}>
        <StudentSheet />
      </Choice>
    </div>
    <h2 className="titled tables-title">
      <Bone className="well" />
      <Say size={[17, 15]} />
    </h2>
    <Track className="report-sets" sizes={SETS} />
    <Asked />
  </main>
)
