// Every part of a drawn report under its title and the line that says what it shows; the picture is a chart of the app.
import type { ReactNode } from 'react'
import { Dial } from '@/components/charts/Dial'
import { Fact } from '@/components/charts/Fact'
import { HeatGrid } from '@/components/charts/HeatGrid'
import { Panel } from '@/components/charts/panel'
import { SegmentRings } from '@/components/charts/SegmentRings'
import { Legend } from '@/components/charts/StackBar'
import { StackColumns } from '@/components/charts/StackColumns'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import type { Digest, DigestMark, DigestPart } from '@/lib/dto'
import type { Picture } from '@/lib/enums.generated'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { PaperRing } from '@/modules/reports/components/digest/PaperRing'
import { Fixes } from '@/modules/reports/components/digest/Fixes'
import { Scale } from '@/modules/reports/components/digest/Scale'
import { Stairs } from '@/modules/reports/components/digest/Stairs'
import { Steps } from '@/modules/reports/components/digest/Steps'
import { Tiles } from '@/modules/reports/components/digest/Tiles'
import { markHue } from '@/modules/reports/lib/digest'

interface PartProps {
  part: DigestPart
  digest: Digest
}

export const Facts = ({ part }: { part: DigestPart }) => (
  <ul className="facts" aria-label={part.title}>
    {part.marks.map(mark => (
      <Fact
        key={mark.key}
        icon={mark.icon ?? 'tag'}
        label={mark.name}
        value={mark.text ?? ''}
        note={mark.note ?? ''}
        hue={markHue(mark)}
        {...(mark.value !== undefined && { share: mark.value })}
        {...(mark.counts && { counts: mark.counts })}
      />
    ))}
  </ul>
)

const facesOf = (mark: DigestMark) => (mark.parts ?? []).map(({ name, repo = '' }) => ({ name, repo }))

const Dials = ({ part }: PartProps) => (
  <div className="ring-dials">
    {part.marks.map(mark => (
      <div key={mark.key}>
        <Dial
          share={mark.value ?? 0}
          figure={mark.text ?? ''}
          label={mark.name}
          note={mark.note ?? ''}
          hue={markHue(mark)}
          card={{ title: mark.name, value: mark.text ?? '', note: mark.note ?? '' }}
        />
        <PaperRing share={mark.value ?? 0} hue={markHue(mark)} />
        {mark.parts && <AvatarStack people={facesOf(mark)} title={mark.name} />}
      </div>
    ))}
  </div>
)

function Columns({ part }: PartProps) {
  const columns = part.marks.map(day => ({
    key: day.key,
    label: day.name,
    total: day.text ?? '',
    parts: (day.parts ?? []).map(one => ({ key: one.key, label: one.name, value: one.value ?? 0, hue: markHue(one) })),
    says: [`${day.name}: ${day.text ?? ''}`, ...(day.parts ?? []).map(one => `${one.name} ${one.text ?? ''}`)].join(', '),
    card: {
      title: day.name,
      value: day.text ?? '',
      rows: (day.parts ?? []).map(one => ({ label: one.name, value: one.text ?? '', hue: markHue(one) })),
    },
  }))
  return (
    <>
      <Legend parts={(part.axes ?? []).map(axis => ({ key: axis.key, label: axis.name, hue: markHue(axis) }))} />
      <StackColumns columns={columns} label={part.title} />
    </>
  )
}

function Holders({ part }: PartProps) {
  const { list } = useWords()
  const rings = part.marks.map(ring => ({
    key: ring.key,
    label: ring.name,
    icon: ring.icon ?? 'tag',
    text: ring.text ?? '',
    hue: markHue(ring),
    parts: [...(ring.parts ?? [])]
      .sort((one, two) => (two.value ?? 0) - (one.value ?? 0))
      .map(one => [one.name, Boolean(one.value)] as const),
  }))
  return <SegmentRings rings={rings} label={part.says} names={list} />
}

function Grid({ part }: PartProps) {
  const { num } = useWords()
  const cells = new Map(part.marks.map(row => [row.key, new Map((row.parts ?? []).map(cell => [cell.key, cell]))]))
  const totals = new Map(part.marks.map(row => [row.key, row.text ?? '']))
  return (
    <HeatGrid
      className="help-grid"
      label={part.title}
      rows={part.marks.map(row => ({
        key: row.key,
        says: row.name,
        label: (
          <Link href={row.href ?? ''} className="with-face">
            <Avatar name={row.name} repo={row.repo ?? ''} size="sm" />
            <span>{row.name}</span>
          </Link>
        ),
      }))}
      columns={(part.axes ?? []).map(axis => ({ key: axis.key, label: <span>{axis.name}</span>, says: axis.name }))}
      value={(row, column) => cells.get(row)?.get(column)?.value ?? 0}
      says={num}
      mark={num}
      end={row => <b>{totals.get(row)}</b>}
    />
  )
}

/** The pictures that take half a row where there is room for two; columns do too while they are few. */
const HALF: ReadonlySet<Picture> = new Set(['dials', 'holders', 'tiles'])
const FEW = 14
const isWide = ({ picture, marks }: DigestPart) => (picture === 'columns' ? marks.length > FEW : !HALF.has(picture))
const DRAWN: Readonly<Partial<Record<Picture, (props: PartProps) => ReactNode>>> = {
  scale: ({ part, digest }) => <Scale part={part} mean={digest.score} />,
  stairs: ({ part, digest }) => <Stairs part={part} score={digest.score} />,
  grid: Grid,
  dials: Dials,
  columns: Columns,
  holders: Holders,
  fixes: Fixes,
  tiles: Tiles,
  facts: Facts,
  steps: Steps,
}

export function Part({ part, digest }: PartProps) {
  const Drawn = DRAWN[part.picture]
  if (!Drawn) return null
  return (
    <Panel
      id={`part-${part.key}`}
      icon={part.icon}
      title={part.title}
      note={part.says}
      wide={isWide(part)}
      {...(part.counts && { counts: part.counts })}
    >
      <Drawn part={part} digest={digest} />
    </Panel>
  )
}
