// What tells who a person is, learnt from every answer as it arrives: the words the server names, and the branches and
// the titles of commits and pull requests, which the search of the code host would lead back to a repo.
import type { Veil } from '@/lib/enums.generated'

const LEAST = 3
const WORDS = /[\p{L}\p{M}\p{N}]+(?:[-_][\p{L}\p{M}\p{N}]+)*/gu
const JOINT = /[-_]/
/** A commit's own number, whole or cut short. */
const COMMIT = /^(?=.*\d)(?=.*[a-f])[0-9a-f]{7,40}$/
/** One plain word, like `main` or `docs`, tells nobody. */
const OWN = /[\s/_.:-]/
const PULL_NUMBER = /^#\d+ /

const people = new Set<string>()
const phrases = new Map<string, Veil>()
/** One plain word: it tells only on a part of a page that is about one person. */
const alone = new Map<string, Veil>()
const spoken = new Set<string>()

const plain = (text: string) => text.trim().toLowerCase()
function keep(kind: Veil, text: unknown): void {
  if (typeof text !== 'string') return
  const first = plain(text.split('\n', 1)[0] ?? '')
  if (first.length > LEAST && OWN.test(first)) phrases.set(first, kind)
  else if (first.length >= LEAST && kind !== 'person') alone.set(first, kind)
}
function keepBranch(name: unknown): void {
  if (typeof name !== 'string' || /\s/.test(name)) return
  keep('branch', name)
  keep('branch', name.slice(name.lastIndexOf('/') + 1))
}

/** Digits alone, or letters alone, are a commit's number only when one is known by it. */
function keepNumber(sha: unknown): void {
  if (typeof sha !== 'string' || !/^[0-9a-f]{7,40}$/.test(sha)) return
  for (const length of [7, 8, sha.length]) phrases.set(sha.slice(0, length), 'commit')
}

type Fields = Readonly<Record<string, unknown>>
const isCommit = (one: Fields) => typeof one.sha === 'string' || (typeof one.title === 'string' && typeof one.at === 'number')
const isPull = (one: Fields) => typeof one.number === 'number' && typeof one.head === 'string'
/** The site lists single words that tell; a repo lists its authors, and one of them may be called `admin`. */
function learnPeople({ people: names, host }: Fields): void {
  if (!Array.isArray(names)) return
  if (host) for (const word of names) people.add(String(word))
  else for (const name of names) keep('person', name)
}
function learnFields(one: Fields): void {
  for (const branch of [one.branch, one.checked, one.head, one.base]) keepBranch(branch)
  for (const sha of [one.sha, one.commit]) keepNumber(sha)
  if (Array.isArray(one.refs)) for (const ref of one.refs) keepBranch(String(ref).replace(/^tag: ?/, ''))
  if (Array.isArray(one.branches)) for (const branch of one.branches as Fields[]) keepBranch(branch.name)
  learnPeople(one)
  /* a name made of short or common words only is known as a whole, without the code behind it */
  if (typeof one.repo === 'string' && typeof one.name === 'string') keep('person', one.name.replace(/\s*\(.*/, ''))
  if (!isCommit(one) && !isPull(one)) return
  for (const said of [one.title, one.message]) keep('commit', said)
  for (const who of [one.by, one.login]) keep('person', who)
  /* a run has the name of its workflow */
  if (!('result' in one)) keep('person', one.name)
}

export function learn(answer: unknown): void {
  if (typeof answer !== 'object' || answer === null) return
  if (Array.isArray(answer)) {
    if (typeof answer[0] === 'object') for (const one of answer) learn(one)
    return
  }
  learnFields(answer as Fields)
  for (const one of Object.values(answer)) learn(one)
}
/** How many commits there are, as the site says it: each form of `names.counted` with a number in it.
    Between the number and its word stands a space that does not break. */
let counted: RegExp | null = null
export function learnCounted(forms: string): void {
  const said = forms.split('|').map(form => form.replace('{n}', '\\p{Nd}[\\p{Nd},.]*').replaceAll(' ', '\\s'))
  counted = new RegExp(`(?<!\\p{Nd})(?:${said.join('|')})`, 'iu')
}
/** The words of the site itself: a commit may have one of them for its title. */
export function learnSpoken(texts: Iterable<string>): void {
  for (const text of texts) spoken.add(plain(text))
}

/** Fewer words of the site, such as "last week", may stand for a date all the same. */
const SENTENCE = 5
export const isSentence = (text: string): boolean => plain(text).split(/\s+/).length >= SENTENCE && spoken.has(plain(text))

const isPerson = (word: string) => people.has(word) || (JOINT.test(word) && word.split(JOINT).some(part => people.has(part)))
/** What a text tells: a commit's title can hold a name too. */
export function toldBy(text: string): Veil[] {
  if (text.length < LEAST) return []
  const whole = plain(text)
  if (spoken.has(whole)) return []
  const phrase = phrases.get(whole) ?? phrases.get(whole.replace(PULL_NUMBER, ''))
  const words = whole.match(WORDS) ?? []
  const told: Veil[] = phrase ? [phrase] : []
  if (words.some(isPerson)) told.push('person')
  if (words.some(word => COMMIT.test(word)) || counted?.test(whole)) told.push('commit')
  return told
}
export function toldAlone(text: string): Veil[] {
  const whole = plain(text)
  const kind = spoken.has(whole) ? undefined : alone.get(whole)
  return kind ? [kind] : []
}
/** An address outside the site that leads to a person's repo. */
export function leadsTo(address: string): boolean {
  try {
    return toldBy(decodeURIComponent(address)).length > 0
  } catch {
    return true
  }
}
