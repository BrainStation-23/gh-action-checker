// Filters kept under a name (src/lib/kept.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countIn, keepAs, linkOf, MOST, pageIn, plainQuery, removeKept, shelfIn } from '@/lib/kept'

const shelf = (page: string) => shelfIn(localStorage.getItem('gac-filters') ?? '')[page]

test('each page has its own shelf, and each report', () => {
  assert.equal(pageIn('/results'), 'results')
  assert.equal(pageIn('/reports'), 'reports/learners')
  assert.equal(pageIn('/reports/checks'), 'reports/checks')
  assert.equal(pageIn('/learner/hr--one'), '')
  assert.equal(pageIn('/'), '')
})
test('the order of the filters and the page of the rows make no other filter', () => {
  const one = plainQuery(new URLSearchParams('module=hr&band=green&page=3'))
  assert.equal(one, plainQuery(new URLSearchParams('band=green&module=hr&sort=')))
  assert.equal(countIn(one), 1)
})
test('what a browser holds is taken only where it makes sense', () => {
  assert.deepEqual(shelfIn(''), {})
  assert.deepEqual(shelfIn('{"results":[{"na'), {})
  assert.deepEqual(shelfIn('null'), {})
  assert.deepEqual(shelfIn('{"results":[{"name":"Low","query":"band=red"},{"name":4},null],"runs":7}'), {
    results: [{ name: 'Low', query: 'band=red' }],
    runs: [],
  })
})
test('a name used again gets the new filters', () => {
  assert.ok(keepAs('runs', 'Mine', 'by=me'))
  assert.ok(keepAs('runs', 'Mine', 'by=you'))
  assert.deepEqual(shelf('runs'), [{ name: 'Mine', query: 'by=you' }])
})
test('one that is taken away comes back to its own place', () => {
  for (const name of ['One', 'Two', 'Three']) keepAs('growth', name, `q=${name}`)
  const back = removeKept('growth', 'Two')
  assert.deepEqual(shelf('growth')?.map(one => one.name), ['One', 'Three'])
  back()
  back()
  assert.deepEqual(shelf('growth')?.map(one => one.name), ['One', 'Two', 'Three'])
})
test('a full shelf takes no more, but still changes what it has', () => {
  for (let count = 0; count < MOST; count += 1) assert.ok(keepAs('activity', `Set ${count}`, 'q=x'))
  assert.equal(keepAs('activity', 'One more', 'q=y'), false)
  assert.ok(keepAs('activity', 'Set 0', 'q=y'))
})
test('opening one leaves nothing of the filters before it', () => {
  assert.equal(linkOf('/results', { name: 'Low', query: 'band=red&module=hr' }), '/results?band=red&module=hr')
})
