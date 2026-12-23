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
/** A thing to find with its texts made ready once, so a key pressed only has to look. */
interface Ready<Item> {
  item: Item
  title: string
  rest: string
}
export type Search<Item> = (query: string) => Item[]

const plain = (text: string) => text.normalize('NFC').toLowerCase()
const wordsOf = (text: string) => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
export const askedFor = (query: string) => plain(query).split(/\s+/).filter(Boolean)

const TITLE = { all: 16, first: 12, start: 8, inside: 4 }
const REST = { all: 6, first: 6, start: 3, inside: 1 }
const NEAR = { title: 2, rest: 1 }
/** What a longer title loses, so the shorter of two equals comes first. */
const LENGTH_COST = 1 / 200
const IN_WORD = /[\p{L}\p{M}\p{N}]/u

function weigh(word: string, text: string, worth: typeof TITLE): number {
  let place = text.indexOf(word)
  if (place < 0) return 0
  if (place === 0) return text.length === word.length ? worth.all : worth.first
  while (place >= 0) {
    if (!IN_WORD.test(text.charAt(place - 1))) return worth.start
    place = text.indexOf(word, place + 1)
  }
  return worth.inside
}

/** Whether so few edits lie between two words; a swap of neighbours is one. Stops as soon as there are more. */
function isNear(first: string, second: string, most: number): boolean {
  if (Math.abs(first.length - second.length) > most) return false
  let older: number[] = []
  let before = Array.from({ length: second.length + 1 }, (_, index) => index)
  for (let row = 1; row <= first.length; row++) {
    const now = [row]
    let fewest = row
    for (let column = 1; column <= second.length; column++) {
      const same = first[row - 1] === second[column - 1] ? 0 : 1
      const swapped = row > 1 && column > 1 && first[row - 1] === second[column - 2] && first[row - 2] === second[column - 1]
      const least = Math.min((before[column] ?? 0) + 1, (now[column - 1] ?? 0) + 1, (before[column - 1] ?? 0) + same)
      const edits = swapped ? Math.min(least, (older[column - 2] ?? 0) + 1) : least
      now.push(edits)
      fewest = Math.min(fewest, edits)
    }
    if (fewest > most) return false
    older = before
    before = now
  }
  return (before[second.length] ?? first.length) <= most
}
const slipsIn = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2)

/** Every word of all entries once, with the entries that have it: a slip is looked for among these. */
type Vocabulary = Map<string, Map<number, number>>
function vocabularyOf(shelf: readonly Ready<unknown>[]): Vocabulary {
  const found: Vocabulary = new Map()
  const add = (text: string, index: number, worth: number) => {
    for (const word of wordsOf(text)) {
      const places = found.get(word) ?? new Map<number, number>()
      places.set(index, Math.max(places.get(index) ?? 0, worth))
      found.set(word, places)
    }
  }
  shelf.forEach(({ title, rest }, index) => {
    add(title, index, NEAR.title)
    add(rest, index, NEAR.rest)
  })
  return found
}

/** What each entry is worth for a word written with a slip. */
function nearly(word: string, vocabulary: Vocabulary): Map<number, number> {
  const worth = new Map<number, number>()
  const most = slipsIn(word)
  if (!most) return worth
  for (const [known, places] of vocabulary) {
    if (known.length < word.length - most) continue
    /* a word that goes on after what was typed counts too */
    if (!isNear(word, known, most) && !isNear(word, known.slice(0, word.length), most)) continue
    for (const [index, value] of places) worth.set(index, Math.max(worth.get(index) ?? 0, value))
  }
  return worth
}

export function searchOf<Item extends Findable>(items: readonly Item[]): Search<Item> {
  const shelf: Ready<Item>[] = items.map(item => ({ item, title: plain(item.title), rest: plain(item.rest) }))
  let vocabulary: Vocabulary | undefined

  const look = (words: readonly string[], near: readonly Map<number, number>[]) => {
    const found: { item: Item; score: number }[] = []
    shelf.forEach(({ item, title, rest }, index) => {
      let score = -title.length * LENGTH_COST
      for (const [place, word] of words.entries()) {
        const worth = weigh(word, title, TITLE) || weigh(word, rest, REST) || (near[place]?.get(index) ?? 0)
        if (!worth) return
        score += worth
      }
      found.push({ item, score })
    })
    return found.toSorted((one, two) => two.score - one.score).map(({ item }) => item)
  }
  return query => {
    const words = askedFor(query)
    if (!words.length) return []
    const asWritten = look(words, [])
    if (asWritten.length) return asWritten
    const known = (vocabulary ??= vocabularyOf(shelf))
    return look(
      words,
      words.map(word => nearly(word, known)),
    )
  }
}

/** A title cut where the asked words stand in it. */
export function piecesOf(title: string, words: RegExp | null): Piece[] {
  if (!words) return [{ text: title, hit: false }]
  return title
    .normalize('NFC')
    .split(words)
    .map((text, index) => ({ text, hit: index % 2 === 1 }))
    .filter(piece => piece.text)
}

/** The asked words as one pattern, the longest first, made once for all rows. */
export function patternOf(query: string): RegExp | null {
  const words = askedFor(query).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return words.length ? new RegExp(`(${words.toSorted((one, two) => two.length - one.length).join('|')})`, 'giu') : null
}
