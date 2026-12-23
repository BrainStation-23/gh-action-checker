// People along the marks, each with a name and a number, over the bands they fall in.
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import type { DigestMark, DigestPart } from '@/lib/dto'
import type { Lang } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'
import { percentOf, markHue } from '@/modules/reports/lib/digest'
import { lanesOf } from '@/modules/reports/lib/lanes'

/** What a pill takes besides its name, what a letter of the name takes, the most it is wide, and half a face: the pill
    hangs on the middle of it. */
interface Sizes {
  plain: number
  letter: number
  most: number
  face: number
}
const SCREEN: Sizes = { plain: 96, letter: 7.2, most: 236, face: 16 }
const PAPER: Sizes = { plain: 74, letter: 5.4, most: 190, face: 12 }
/** Bangla is written a little larger, and the names with it. */
const LARGER: Readonly<Record<Lang, number>> = { en: 1, bn: 1.08 }
/** The width of a printed page: nothing can be measured there. */
const SHEET = 688
const GAP = 8
/** In a group larger than this a pill holds the face and the number. */
const NAMED = 40

interface Placed {
  mark: DigestMark
  row: number
  wide: number
  /** the pill lies to the left of its place: there is no room on the right */
  back: boolean
}

function placed(marks: readonly DigestMark[], width: number, { plain, letter, most, face }: Sizes, larger: number): Placed[] {
  const named = marks.length <= NAMED
  const pills = [...marks]
    .sort((one, two) => (one.value ?? 0) - (two.value ?? 0))
    .map(mark => {
      const place = (mark.value ?? 0) * width
      const room = Math.max(place, width - place) + face
      const wide = Math.min(most * larger, room, plain + (named ? mark.name.length * letter * larger : 0))
      const back = place + wide - face > width
      const from = back ? place + face - wide : place - face
      return { mark, wide, back, span: [from, from + wide] as const }
    })
  const lanes = lanesOf(
    pills.map(pill => pill.span),
    GAP,
  )
  return pills.map(({ mark, wide, back }, place) => ({ mark, wide, back, row: lanes[place] ?? 0 }))
}
const rowsOf = (people: readonly Placed[]) => Math.max(0, ...people.map(one => one.row)) + 1

function Person({ one: { mark, row, wide, back }, named }: { one: Placed; named: boolean }) {
  const card = callout({ title: mark.name, value: mark.text ?? '', note: mark.note ?? '', hue: markHue(mark), share: mark.value ?? 0 })
  const inside = (
    <>
      <Avatar name={mark.name} repo={mark.repo ?? ''} size="sm" />
      {named && <span>{mark.name}</span>}
      <b>
        <Rolling text={mark.text ?? ''} />
      </b>
      {mark.icon && <Icon name={mark.icon} />}
    </>
  )
  const shared = {
    className: `stands pc-left px-wide ${markHue(mark)}`,
    ...measured({ left: percentOf(mark.value), breadth: wide, row }),
    'data-back': back || undefined,
    ...card,
  }
  return mark.href ? (
    <Link href={mark.href} data-testid="digest-person" {...shared}>
      {inside}
    </Link>
  ) : (
    <span {...shared}>{inside}</span>
  )
}

function Bands({ bands }: { bands: readonly DigestMark[] }) {
  return bands.map((band, place) => (
    <span
      key={band.key}
      className={`stand-zone tone-${band.hue ?? 'grey'} pc-left pc-wide`}
      {...measured({ left: percentOf(band.value), breadth: percentOf((bands[place + 1]?.value ?? 1) - (band.value ?? 0)) })}
    >
      <small>
        <b>{band.name}</b>
        {band.text}
      </small>
    </span>
  ))
}

export function Scale({ part, mean }: { part: DigestPart; mean?: DigestMark | undefined }) {
  const { digits, lang } = useWords()
  const [field, width] = useWidth<HTMLDivElement>()
  const bands = [...(part.axes ?? [])].reverse()
  const named = part.marks.length <= NAMED
  const people = placed(part.marks, Math.max(280, width), SCREEN, LARGER[lang])
  const printed = placed(part.marks, SHEET, PAPER, LARGER[lang])
  const only = part.marks.length === 1 ? part.marks[0] : undefined
  const next = only && bands.find(band => (band.value ?? 0) > (only.value ?? 0))
  return (
    <div className="stand-scale">
      <p className="key stand-names">
        {bands.map(band => (
          <span key={band.key} className={`hue-${band.hue ?? 'grey'}`}>
            <i />
            <b>{band.name}</b> {band.text}
          </span>
        ))}
      </p>
      <div className="stand-field" ref={field} {...measured({ rows: rowsOf(people), 'rows-printed': rowsOf(printed) })}>
        <Bands bands={bands} />
        {mean && !only && (
          <span className="stand-mean pc-left" {...measured({ left: percentOf(mean.value), at: mean.value ?? 0 })}>
            <small>
              {mean.name}{' '}
              <b>
                <Rolling text={mean.text ?? ''} />
              </b>
            </small>
          </span>
        )}
        {next && (
          <span
            className={`stand-way pc-left pc-wide hue-${next.hue ?? 'grey'}`}
            {...measured({ left: percentOf(only.value), breadth: percentOf((next.value ?? 0) - (only.value ?? 0)) })}
          />
        )}
        <div className="on-screen">{width > 0 && people.map(one => <Person key={one.mark.key} one={one} named={named} />)}</div>
        <div className="on-paper">
          {printed.map(one => (
            <Person key={one.mark.key} one={one} named={named} />
          ))}
        </div>
      </div>
      <p className="stand-axis" aria-hidden="true">
        {[0, 25, 50, 75, 100].map(value => (
          <span key={value}>{digits(value)}</span>
        ))}
      </p>
    </div>
  )
}
