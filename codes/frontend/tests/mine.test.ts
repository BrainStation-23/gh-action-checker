// Whose page "My page" is (src/modules/me/lib/mine.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Module } from '@/lib/dto'
import { mineIn, repoIn } from '@/modules/me/lib/mine'

const learner = (id: string, name: string, repo: string) => ({ id, name, repo })
const modules = [
  { key: 'hr', learners: [learner('hr--one-person', 'One Person', 'one-dev/leave'), learner('hr--twin-a', 'Twin Name', 'twin-a/leave')] },
  { key: 'crm', learners: [learner('crm--one-person', 'One Person', 'one-dev/deals'), learner('crm--twin-b', 'Twin Name', 'twin-b/deals')] },
] as unknown as readonly Module[]
const idOf = (text: string) => mineIn(modules, text)?.id

test('an address gives owner and name, whatever stands around it', () => {
  for (const text of [
    'https://github.com/One-Dev/leave',
    'https://github.com/one-dev/leave.git',
    'github.com/one-dev/leave/',
    'git@github.com:one-dev/leave.git',
    'https://github.com/one-dev/leave/tree/main?tab=readme#top',
    '  one-dev/leave  ',
  ])
    assert.equal(repoIn(text), 'one-dev/leave', text)
})
test('a repo, an account and a full name lead to their person', () => {
  assert.equal(idOf('https://github.com/one-dev/leave'), 'hr--one-person')
  assert.equal(idOf('one-dev/deals'), 'crm--one-person')
  assert.equal(idOf('@one-dev'), 'crm--one-person')
  assert.equal(idOf('one  person'), 'crm--one-person')
})
test('a part of a name finds nobody, and never says who else there is', () => {
  for (const text of ['one', 'Person', 'leave', 'dev', '', '   ', 'nobody/leave']) assert.equal(idOf(text), undefined, text)
})
test('two people of one name are told apart by their repo only', () => {
  assert.equal(idOf('Twin Name'), undefined)
  assert.equal(idOf('twin-b/deals'), 'crm--twin-b')
})
