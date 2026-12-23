// Finding: every word asked for must be in an entry, in any order. A start of a word counts more than its middle, a title
// more than the rest; a word with a slip in it is forgiven only when nothing matches as written.
export interface Findable {
  title: string
  /** what else finds it: its note and words that are never shown */
  rest: string
}
export interface Piece {
  text: string
  hit: boolean
}

const plain = (text: string) => text.normalize('NFC').toLowerCase()
const wordsOf = (text: string) => plain(text).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
export const askedFor = (query: string) => plain(query).split(/\s+/).filter(Boolean)

const TITLE = { whole: 12, start: 8, inside: 4 }
const REST = { whole: 3, start: 3, inside: 1 }
function weigh(word: string, text: string, worth: typeof TITLE): number {
  const at = text.indexOf(word)
  if (at < 0) return 0
  if (at === 0) return worth.whole
  return wordsOf(text).some(one => one.startsWith(word)) ? worth.start : worth.inside
}

/** The edits between two words; a swap of neighbours is one. */
function distance(first: string, second: string): number {
  let older: number[] = []
  let before = Array.from({ length: second.length + 1 }, (_, at) => at)
  for (let row = 1; row <= first.length; row++) {
    const now = [row]
    for (let column = 1; column <= second.length; column++) {
      const same = first[row - 1] === second[column - 1] ? 0 : 1
      const swapped = row > 1 && column > 1 && first[row - 1] === second[column - 2] && first[row - 2] === second[column - 1]
      const least = Math.min((before[column] ?? 0) + 1, (now[column - 1] ?? 0) + 1, (before[column - 1] ?? 0) + same)
      now.push(swapped ? Math.min(least, (older[column - 2] ?? 0) + 1) : least)
    }
    older = before
    before = now
  }
  return before[second.length] ?? first.length
}
const slipsIn = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2)
const nearly = (word: string, text: string): number =>
  slipsIn(word) > 0 && wordsOf(text).some(one => distance(word, one.slice(0, word.length + 1)) <= slipsIn(word)) ? 1 : 0

function score(words: readonly string[], entry: Findable, forgive: boolean): number {
  const [title, rest] = [plain(entry.title), plain(entry.rest)]
  let sum = 0
  for (const word of words) {
    const found = Math.max(weigh(word, title, TITLE), weigh(word, rest, REST), forgive ? nearly(word, `${title} ${rest}`) : 0)
    if (!found) return 0
    sum += found
  }
  return sum - title.length / 200
}

export function find<Entry extends Findable>(entries: readonly Entry[], query: string): { entry: Entry; score: number }[] {
  const words = askedFor(query)
  const look = (forgive: boolean) => entries.map(entry => ({ entry, score: score(words, entry, forgive) })).filter(found => found.score > 0)
  const asWritten = look(false)
  return (asWritten.length ? asWritten : look(true)).sort((one, two) => two.score - one.score)
}

/** A title cut where the asked words stand in it. */
export function piecesOf(title: string, query: string): Piece[] {
  const words = askedFor(query).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length) return [{ text: title, hit: false }]
  return title
    .normalize('NFC')
    .split(new RegExp(`(${words.join('|')})`, 'giu'))
    .map((text, at) => ({ text, hit: at % 2 === 1 }))
    .filter(piece => piece.text)
}
