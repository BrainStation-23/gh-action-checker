// A name at the end of a spoke, in as many short lines as it needs, and its number under it: SVG text does not wrap on its own.
const LONG = 16
const LEADING = 1.15

function linesOf(text: string): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last === undefined || last.length + word.length >= LONG) lines.push(word)
    else lines[lines.length - 1] = `${last} ${word}`
  }
  return lines
}

interface AxisNameProps {
  text: string
  /** empty for none */
  value?: string
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  /** where the lines stand to the point: a name over a spoke grows up, one under it grows down */
  side?: 'above' | 'beside' | 'below'
}
/** The first line's way from the point, in em. */
const FIRST = {
  above: (lines: number) => -(lines - 1) * LEADING,
  beside: (lines: number) => 0.35 - ((lines - 1) * LEADING) / 2,
  below: () => 0.75,
}
export function AxisName({ text, value = '', x, y, anchor, side = 'beside' }: AxisNameProps) {
  const name = linesOf(text)
  const lines = value ? [...name, value] : name
  return (
    <text x={x} y={y} textAnchor={anchor} data-point>
      {lines.map((line, index) => (
        <tspan
          key={index}
          className={index === name.length ? 'amount' : undefined}
          x={x}
          dy={`${index ? LEADING : FIRST[side](lines.length)}em`}
        >
          {line}
        </tspan>
      ))}
    </text>
  )
}
