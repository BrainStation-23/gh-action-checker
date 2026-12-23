// The first screen of a drawn report: who it is about, the marks as one ring and one sentence, where that stands, and
// what comes next for a group or what went well for a person.
import type { CSSProperties, ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { PageSign } from '@/components/ui/page-head'
import { callout } from '@/lib/callout'
import type { Digest, DigestPart } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { PaperRing } from '@/modules/reports/components/digest/PaperRing'
import { Facts } from '@/modules/reports/components/digest/Parts'
import { Scale } from '@/modules/reports/components/digest/Scale'
import { Steps } from '@/modules/reports/components/digest/Steps'
import { Tiles } from '@/modules/reports/components/digest/Tiles'

/** The parts the lead shows itself. */
const OWN = new Set(['people', 'place', 'next', 'well', 'facts'])
export const restOf = (digest: Digest): DigestPart[] => (digest.parts ?? []).filter(part => !OWN.has(part.key))

function Ring({ score }: { score: NonNullable<Digest['score']> }) {
  const { t, digits } = useWords()
  const hue = `var(--${score.hue ?? 'grey'})`
  const style: CSSProperties = { '--b': hue, '--v': score.value ?? 0 }
  return (
    <div
      className={`lead-ring tone-${score.hue ?? 'grey'}`}
      style={style}
      {...callout({ title: score.name, value: score.text ?? '', note: score.note ?? '', hue, share: score.value ?? 0 })}
    >
      <div className="ring-face">
        <i className="ring-arc" />
        <i className="ring-end" />
        <PaperRing share={score.value ?? 0} hue={hue} />
        <p>
          <b className="figure">{score.text}</b>
          <small>{t('dig.out', { n: digits(100) })}</small>
        </p>
      </div>
      <span className="lead-band">{score.note}</span>
    </div>
  )
}

const Side = ({ part, children }: { part: DigestPart; children: ReactNode }) => (
  <section className="lead-side">
    <header>
      <h2>{part.title}</h2>
      <p>{part.says}</p>
    </header>
    {children}
  </section>
)

export function Lead({ digest }: { digest: Digest }) {
  const part = (key: string) => digest.parts?.find(one => one.key === key)
  const [scale, next, well, facts] = [part('people') ?? part('place'), part('next'), part('well'), part('facts')]
  return (
    <section id="digest-lead" className={`stage digest-lead lit-tone-${digest.score?.hue ?? 'rest'}`}>
      <header>
        <div className="lead-who">
          {digest.repo === undefined ? <PageSign icon="report" /> : <Avatar name={digest.title} repo={digest.repo} size="lg" />}
          <div>
            <h1>{digest.title}</h1>
            <p>{digest.about}</p>
          </div>
        </div>
        <p className="lead-says">{digest.says}</p>
        <p className="lead-more">
          {digest.more} <span>{digest.checked}</span>
        </p>
      </header>
      {digest.score && <Ring score={digest.score} />}
      {next && (
        <Side part={next}>
          <Steps part={next} />
        </Side>
      )}
      {well && (
        <Side part={well}>
          <Tiles part={well} />
        </Side>
      )}
      {scale && <Scale part={scale} mean={digest.score} />}
      {facts && <Facts part={facts} />}
    </section>
  )
}
