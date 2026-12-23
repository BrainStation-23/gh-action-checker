import type { ReactNode } from 'react'
import { Named, Sign, Title } from '@/components/shapes/parts'
import { Bone, Pill, Say, times, uneven, type Size } from '@/components/ui/bones'

const Summary = () => (
  <header className="summary">
    <div>
      <Sign />
      <Say as="h1" size={[47, 58]} />
      <Say as="p" size={[57, 66]} />
      <Pill className="btn plain" size={[17, 18]} />
    </div>
    <figure>
      <figcaption>
        <Say as="b" size={4} />
        <Say size={[27, 16]} />
      </figcaption>
      <div className="ruler">
        <Bone width="100%" height={12} />
      </div>
      <ul className="averages">
        {times(2, index => (
          <li key={index}>
            <p>
              <Named size={uneven(index, 6, 8)} />
            </p>
          </li>
        ))}
      </ul>
    </figure>
  </header>
)

const Part = ({ title, face, names, end }: { title: Size; face: string; names: readonly Size[]; end: ReactNode }) => (
  <section>
    <h2>
      <Named size={title} />
    </h2>
    <ol>
      {names.map((size, index) => (
        <li key={index}>
          <button type="button">
            <Bone className={face} />
            <Say as="b" size={size} />
            {end}
            <Say as="small" size={4} />
          </button>
        </li>
      ))}
    </ol>
  </section>
)

/** Who, what and where to, as the ribbons will join them. */
const Flow = () => (
  <section className="flow">
    <header>
      <div>
        <Title size={[21, 20]} />
        <Say as="p" size={[104, 123]} />
      </div>
      <Bone className="btn square" />
    </header>
    <div className="mark-flow bit-flow">
      <div>
        {times(9, index => (
          <p key={index}>
            <Named sign="ava" size={uneven(index, 10, 18)} />
          </p>
        ))}
      </div>
      <Bone />
      <div>
        {times(9, index => (
          <Pill key={index} className="chip" size={uneven(index, 5, 20)} />
        ))}
      </div>
      <Bone />
    </div>
  </section>
)

export const Results = () => (
  <main className="wrap results">
    <section className="stage">
      <Summary />
      <div className="next">
        <Part
          title={[26, 29]}
          face="well"
          names={[
            [15, 21],
            [31, 24],
            [10, 11],
          ]}
          end={<Bone className="bit-faces" />}
        />
        <Part title={[18, 21]} face="ava" names={[14, 20, 15]} end={<Pill className="chip" size={9} />} />
      </div>
      <Flow />
    </section>
  </main>
)
