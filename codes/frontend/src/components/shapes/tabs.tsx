// The loading shapes of what opens inside a page: a tab of a learner, a file, an opened run.
import type { ReactNode } from 'react'
import { MarksShape } from '@/components/shapes/marks'
import { Bars, Choose, Facts, Lines, Named, Title, Track } from '@/components/shapes/parts'
import { RunRowsShape } from '@/components/shapes/work'
import { Bone, Ink, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'
import { measured } from '@/lib/measured'

/** Shapes that stand by themselves, with what is loading said to a screen reader. */
export const Waits = ({ says, className = '', children }: { says: string; className?: string; children: ReactNode }) => (
  <div role="status" aria-label={says}>
    <div className={`bones ${className}`} inert>
      {children}
      <Ink />
    </div>
  </div>
)

const PanelShape = ({ title, note, height, wide = false }: { title: Size; note: Size; height: number; wide?: boolean }) => (
  <section className={wide ? 'panel wide' : 'panel'}>
    <header>
      <Title size={title} />
      <Say as="p" size={note} />
    </header>
    <Bars count={wide ? 26 : 12} height={height} />
  </section>
)
const factsOf = (count: number) => Array.from({ length: count }, (_, index) => [uneven(index, 7, 13), uneven(index, 14, 24)] as const)
/** The numbers and graphs of the activity. */
const GraphsShape = ({ facts, first, pair }: { facts: number; first: number; pair: number }) => (
  <div className="activity">
    <Facts facts={factsOf(facts)} />
    <div className="act-grid">
      <PanelShape title={[12, 10]} note={84} height={first} wide />
      <PanelShape title={[21, 18]} note={60} height={pair} />
      <PanelShape title={[16, 14]} note={66} height={pair} />
    </div>
  </div>
)

/** The ways a repo shows AI, in three groups by how much each proves. */
const WaysShape = () => (
  <div className="activity">
    <Facts facts={factsOf(5)} />
    <div className="act-grid">
      <section className="panel wide">
        <header>
          <Title size={[21, 21]} />
          <Say as="p" size={[62, 60]} />
        </header>
        <p className="verdict">
          {times(4, index => (
            <Named key={index} size={uneven(index, 5, 11)} />
          ))}
        </p>
        <div className="way-groups">
          {(['sure', 'likely', 'hint'] as const).map((strength, group) => (
            <section key={strength} data-strength={strength}>
              <h3>
                <Say size={5} />
                <small>
                  <Say size={uneven(group, 32, 60)} />
                </small>
              </h3>
              <div>
                {times([6, 10, 4][group] ?? 0, index => (
                  <p key={index} className="way-row">
                    <Named sign="mark" size={uneven(index, 6, 19)} />
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  </div>
)

/** What the repo is and what it is written in. `alone`: the files under it are there already. */
export const AboutShape = ({ alone = false }: { alone?: boolean }) => (
  <div className={`about ${alone ? 'bones' : ''}`} inert={alone}>
    <Say as="p" size={53} />
    <Bone className="langs" width="100%" />
    <ul>
      {times(4, index => (
        <li key={index}>
          <Named size={13} />
        </li>
      ))}
    </ul>
    <Say as="p" size={44} />
    {alone && <Ink />}
  </div>
)

const DeskShape = () => (
  <div className="desk">
    <header>
      <div className="select">
        <Choose size={23} />
      </div>
      <nav className="crumbs">
        <Say as="b" size={13} />
      </nav>
      <Pill className="btn quiet" size={6} signs={2} />
    </header>
    <aside>
      <div className="field">
        <Named size={14} />
      </div>
      <div className="tree">
        <ul>
          {times(14, index => (
            <li key={index}>
              <a>
                <Named size={uneven(index, 5, 19)} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </aside>
    <div className="desk-main">
      <AboutShape />
      <div className="listing" data-told="">
        <p className="listing-head">
          <Say size={4} />
          <Say size={11} />
          <Say size={7} />
          <Say size={4} />
        </p>
        {times(10, index => (
          <div key={index} className="entry">
            <a>
              <Named size={uneven(index, 5, 18)} />
            </a>
            <span className="last">
              <Say size={uneven(index, 20, 46)} />
            </span>
            <Say as="small" size={11} />
            <Say as="small" size={6} />
          </div>
        ))}
      </div>
    </div>
  </div>
)

/** Commits, branches or pull requests, one a row, with what stands at the end of each. */
const RowsShape = ({ count, face, children }: { count: number; face: string; children: ReactNode }) => (
  <ul className="rows">
    {times(count, index => (
      <li key={index}>
        <Bone className={face} />
        <div>
          <Say as="b" size={uneven(index, 18, 52)} />
          <Say as="small" size={uneven(index, 16, 30)} />
        </div>
        {children}
      </li>
    ))}
  </ul>
)
export const CommitsShape = () => (
  <div className="history">
    <div className="gh-bar">
      <div className="select">
        <Choose size={4} />
      </div>
    </div>
    <section>
      <Say as="h3" size={25} />
      <RowsShape count={9} face="ava sm">
        <Say as="code" size={7} />
        {times(2, index => (
          <span key={index} className="btn quiet square">
            <Bone className="i" />
          </span>
        ))}
      </RowsShape>
    </section>
  </div>
)
export const CommitShape = () => (
  <div className="history">
    <header className="commit-head">
      <h2>
        <Named size={40} />
      </h2>
      <p>
        <Named sign="ava sm" size={16} />
        <Say size={11} />
        <Say as="code" size={7} />
      </p>
      <Say as="p" size={42} />
    </header>
    <CodeShape count={14} />
  </div>
)
const ListShape = ({ count }: { count: number }) => (
  <div className="history">
    <Say as="p" className="says" size={56} />
    <RowsShape count={count} face="i">
      <Say as="small" size={14} />
      <Pill className="btn plain" size={7} />
    </RowsShape>
  </div>
)
const RunsShape = () => (
  <section className="panel">
    <div className="filters">
      <h2>
        <Named size={16} />
      </h2>
      <Pill className="live-mark" size={10} />
    </div>
    <RunRowsShape count={6} />
  </section>
)

/** The shape of a learner's tab, by its name in the address. */
export function TabShape({ tab }: { tab: string }) {
  if (tab === 'marks') return <MarksShape />
  if (tab === 'activity') return <GraphsShape facts={6} first={74} pair={298} />
  if (tab === 'ai') return <WaysShape />
  if (tab === 'code') return <DeskShape />
  if (tab === 'runs') return <RunsShape />
  if (tab === 'commits')
    return (
      <div className="walk">
        <Track sizes={[4, 5]} />
        <CommitsShape />
      </div>
    )
  return <ListShape count={3} />
}

/** Lines of a file, set in as code is. */
export const CodeShape = ({ count }: { count: number }) => (
  <div className="bit-code">
    {times(count, index => (
      <p key={index} {...measured({ deep: uneven(index, 0, 3) * 2 })}>
        <Say size={uneven(index, 9, 58)} />
      </p>
    ))}
  </div>
)

/** The newest pushes on the home page. */
export const PushesShape = () => (
  <section className="panel bones" inert>
    <header>
      <Title size={[13, 9]} />
      <Lines sizes={[[44, 40]]} />
    </header>
    <ol className="pushes">
      {times(6, index => (
        <li key={index}>
          <a>
            <Bone className="ava" />
            <span>
              <Say as="b" size={uneven(index, 10, 20)} />
              <small>
                <Pill className="chip" size={7} />
                <Say size={8} />
              </small>
            </span>
            <span className="lines">
              <Say as="b" size={10} />
              <Say as="time" size={11} />
            </span>
          </a>
        </li>
      ))}
    </ol>
    <Ink />
  </section>
)
