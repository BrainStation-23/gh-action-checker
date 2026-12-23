// The growth check: six measured signs, each with its number, its picture and how it is counted. No mark hangs on them.
import type { ReactNode } from 'react'
import { Hint } from '@/components/charts/Hint'
import { Panel } from '@/components/charts/panel'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { Grown, GrowthStep, Tally } from '@/lib/dto'
import { GROWTH_LOOK } from '@/lib/enums'
import { GROWTH_SIGN, type GrowthSign } from '@/lib/enums.generated'
import { useWords } from '@/lib/words'
import { DaysArt, KeptArt, PapersArt, SizesArt, StepsArt, TestsArt } from '@/modules/growth/components/CheckArt'
import { countedOf, shareOf } from '@/modules/growth/lib/checks'

interface ArtProps {
  steps: readonly GrowthStep[]
  tally: Tally
}
const ARTS: Readonly<Record<GrowthSign, (props: ArtProps) => ReactNode>> = {
  steps: StepsArt,
  small: SizesArt,
  days: DaysArt,
  docs: PapersArt,
  tests: TestsArt,
  kept: KeptArt,
}

interface CheckProps {
  sign: GrowthSign
  steps: readonly GrowthStep[]
  tally: Tally | null
  few: number
}
function Check({ sign, steps, tally, few }: CheckProps) {
  const { t, full, num } = useWords()
  const [icon, hue] = GROWTH_LOOK[sign]
  const Art = ARTS[sign]
  const [part, whole] = tally ?? [0, 0]
  return (
    <li style={{ '--b': hue }}>
      <Panel
        hint={`sign-${sign}`}
        icon={icon}
        title={t(`grow.sign.${sign}`)}
        note={tally ? t(`grow.sign.${sign}.text`, { a: full(part), b: full(whole), n: whole, few }) : t('grow.nocode')}
      >
        {tally ? (
          <>
            <b className="figure check-figure" data-testid={`grow-check-${sign}`}>
              <Rolling text={sign === 'days' ? t('turn', { a: part, b: whole }) : `${num(Math.round(shareOf(tally) * 100))}%`} />
            </b>
            <Art steps={steps} tally={tally} />
          </>
        ) : (
          <p className="check-none">
            <Icon name="code" />
          </p>
        )}
      </Panel>
    </li>
  )
}

export function Checks({ grown }: { grown: Grown }) {
  const { t, full, day } = useWords()
  const steps = countedOf(grown)
  const large = grown.off > Math.max(20, (steps.at(-1)?.sizes.reduce((sum, lines) => sum + lines, 0) ?? 0) * 0.01)
  return (
    <section className="grow-checks" id="checks">
      <header>
        <h2 className="titled">
          <span className="well">
            <Icon name="passed" />
          </span>
          {t('grow.checks')}
          <Hint name="checks" title={t('grow.checks')} />
        </h2>
        <p>
          {t('grow.checks.text')}
          {grown.until && ` ${t(grown.locked === null ? 'grow.until.open' : 'grow.until', { when: day(grown.until, 'medium') })}`}
        </p>
      </header>
      {steps.length > 0 && (
        <ul>
          {GROWTH_SIGN.map(sign => (
            <Check key={sign} sign={sign} steps={steps} tally={grown.signs[sign]} few={grown.few} />
          ))}
        </ul>
      )}
      {!steps.length && (
        <p className="reading">
          <Icon name="f-lock" />
          {t('grow.alllate')}
        </p>
      )}
      {large && <p className="note">{t('grow.off', { count: full(grown.off) })}</p>}
    </section>
  )
}
