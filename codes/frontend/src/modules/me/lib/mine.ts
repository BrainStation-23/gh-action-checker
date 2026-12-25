// Whose page "My page" is. A reader names their own repo in full; what is typed never leads to a list of others.
import { recall, remember } from '@/lib/dom'
import type { Learner, Module } from '@/lib/dto'
import { personOf } from '@/lib/joined'
import { nameParts } from '@/lib/results'
import { storeOf } from '@/lib/store'

const KEY = 'gac-me'
const kept = storeOf(recall(KEY))
/** The id of whoever this browser remembers; empty while it is nobody. */
export const useMine = kept.useValue
export function keepMine(id: string): void {
  remember(KEY, id)
  kept.write(id)
}

/** With a host in front, as a browser or git writes it: https://github.com/, git@github.com: */
const HOST = /^(?:[a-z+]+:\/\/)?(?:[^@/\s]+@)?[a-z0-9-]+(?:\.[a-z0-9-]+)+[/:]/
const END = /(?:\.git)?\/*$/
const plain = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

/** `owner/name` of an address, however much stands around it. */
export function repoIn(text: string): string {
  const said = plain(text)
  if (!HOST.test(said)) return said.replace(END, '')
  const [path = ''] = said.replace(HOST, '').split(/[?#]/)
  return path.replace(END, '').split('/').slice(0, 2).join('/').replace(END, '')
}

const ownerOf = ({ repo }: Learner) => repo.split('/')[0] ?? ''
/** What names somebody, the surest first. */
const WAYS: readonly ((learner: Learner) => string)[] = [
  learner => learner.repo,
  learner => learner.name,
  learner => nameParts(learner.name).name,
  ownerOf,
]
/** The one person a text names in full, or nobody. Two people with one name are nobody either: only a repo tells them apart. */
export function mineIn(modules: readonly Module[], text: string): Learner | undefined {
  const asked = new Set([repoIn(text), plain(text), plain(text).replace(/^@/, '')].filter(Boolean))
  const learners = modules.flatMap(module => module.learners)
  for (const way of WAYS) {
    const found = learners.filter(learner => asked.has(plain(way(learner))))
    if (new Set(found.map(personOf)).size === 1) return found.at(-1)
    if (found.length) return undefined
  }
  return undefined
}
export const byId = (modules: readonly Module[], id: string): Learner | undefined =>
  modules.flatMap(module => module.learners).find(learner => learner.id === id)
