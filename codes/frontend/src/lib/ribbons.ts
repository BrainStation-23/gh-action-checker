// Where the two sides of a flow stand and how the ribbons between them run.
import { sumOf } from '@/lib/numbers'
export interface Move<From extends string, To extends string> {
  from: From
  to: To
  amount: number
}
export interface Stand<Key extends string> {
  key: Key
  amount: number
  top: number
  size: number
}
export interface Ribbon<From extends string, To extends string> extends Move<From, To> {
  startTop: number
  endTop: number
  size: number
}

const sum = (list: readonly { amount: number }[]) => sumOf(list, one => one.amount)

function standsOf<Key extends string>(amounts: readonly { key: Key; amount: number }[], scale: number, gap: number): Stand<Key>[] {
  let top = 0
  return amounts.map(one => {
    const stand = { ...one, top, size: one.amount * scale }
    top += stand.size + gap
    return stand
  })
}

/** Both sides keep the order they are given in; an end with nothing is left out. */
export function flowOf<From extends string, To extends string>(
  moves: readonly Move<From, To>[],
  order: { from: readonly From[]; to: readonly To[] },
  box: { height: number; gap: number },
) {
  const total = Math.max(1, sum(moves))
  const from = order.from.map(key => ({ key, amount: sum(moves.filter(move => move.from === key)) })).filter(one => one.amount > 0)
  const to = order.to.map(key => ({ key, amount: sum(moves.filter(move => move.to === key)) })).filter(one => one.amount > 0)
  const scale = (box.height - box.gap * (Math.max(from.length, to.length) - 1)) / total
  const [starts, ends] = [standsOf(from, scale, box.gap), standsOf(to, scale, box.gap)]
  const used = new Map<string, number>()
  const take = (side: string, stand: { key: string; top: number }, size: number) => {
    const place = `${side}/${stand.key}`
    const before = used.get(place) ?? 0
    used.set(place, before + size)
    return stand.top + before
  }
  const ribbons: Ribbon<From, To>[] = starts.flatMap(start =>
    ends.flatMap(end => {
      const amount = sum(moves.filter(move => move.from === start.key && move.to === end.key))
      if (!amount) return []
      const size = amount * scale
      return [{ from: start.key, to: end.key, amount, size, startTop: take('from', start, size), endTop: take('to', end, size) }]
    }),
  )
  return { starts, ends, ribbons, total }
}

export function ribbonPath(ribbon: { startTop: number; endTop: number; size: number }, left: number, right: number): string {
  const [middle, size] = [(left + right) / 2, Math.max(1, ribbon.size)]
  const [start, end] = [ribbon.startTop, ribbon.endTop]
  return `M${left} ${start}C${middle} ${start} ${middle} ${end} ${right} ${end}V${end + size}C${middle} ${end + size} ${middle} ${start + size} ${left} ${start + size}Z`
}
