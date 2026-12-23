// Things that stand between two places on one line, laid in lanes so that none covers another.
type Span = readonly [from: number, to: number]

/** The lowest lane where each thing touches no other, in the order they are given. */
export function lanesOf(spans: readonly Span[], gap: number): number[] {
  const lanes: Span[][] = []
  return spans.map(span => {
    const isFree = (taken: readonly Span[]) => taken.every(([from, to]) => span[0] > to + gap || span[1] + gap < from)
    const free = lanes.findIndex(isFree)
    const lane = free < 0 ? lanes.length : free
    lanes[lane] = [...(lanes[lane] ?? []), span]
    return lane
  })
}
