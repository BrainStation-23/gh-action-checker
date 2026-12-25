// Small sums and addresses that many pages share (src/lib).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, addMonths, daysBetween, weeksOf } from '@/lib/calendar'
import { cover, uncover } from '@/lib/cover'
import { isDated } from '@/lib/dated'
import { isSet, leaving, sided, turned, wanting } from '@/lib/filters'
import { flipped, numberIn, sumOf, within } from '@/lib/numbers'
import { withQuery } from '@/lib/router'
import { isSentence, learnSpoken } from '@/lib/secrets'

test('numbers', () => {
  assert.equal(within(12, 0, 10), 10)
  assert.equal(numberIn('7.5'), 7.5)
  assert.equal(numberIn('seven'), null)
  assert.equal(numberIn(''), null)
  assert.equal(sumOf([{ size: 2 }, { size: 3 }], one => one.size), 5)
  const chosen = new Set(['a'])
  assert.deepEqual([...flipped(chosen, 'b')], ['a', 'b'])
  assert.deepEqual([...flipped(chosen, 'a')], [])
  assert.deepEqual([...chosen], ['a'])
})
test('days', () => {
  assert.equal(addDays('2026-02-28', 1), '2026-03-01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addMonths('2026-12', 1), '2027-01')
  assert.deepEqual(daysBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  assert.ok(weeksOf('2026-02').every(week => week.length === 7))
})
test('a value is wanted, left out, or neither', () => {
  const wanted = wanting([], 'green')
  assert.deepEqual(sided(wanted, false), ['green'])
  const left = leaving(wanted, 'green')
  assert.deepEqual(sided(left, false), [])
  assert.deepEqual(sided(left, true), ['green'])
  assert.deepEqual(leaving(left, 'green'), [])
  assert.deepEqual(sided(turned(wanted, false), true), ['green'])
  assert.deepEqual(sided(turned(left, true), false), ['green'])
  assert.equal(isSet({ picked: [] } as unknown as Parameters<typeof isSet>[0]), false)
})
test('an address takes changes and drops what is empty', () => {
  const query = new URLSearchParams('module=hr&page=2')
  assert.equal(withQuery('/results', query, { page: null, band: 'green' }), '/results?module=hr&band=green')
  assert.equal(withQuery('/results', new URLSearchParams(), { band: '' }), '/results')
})
test('a covered address holds no name and can be read back', () => {
  for (const address of [
    '/learner/hr--some-body?tab=code',
    '/trainer?module=hr&one=hr--some-body&two=hr--other-one',
    '/me?learner=crm--some-body',
    '/activity?q=some body&ref=feature/some-body',
  ]) {
    const covered = cover(address)
    assert.doesNotMatch(covered, /body|other/, address)
    assert.equal(uncover(covered), address)
  }
  assert.equal(cover('/api/growth/hr--some-body'), '/api/growth/hr--some-body')
})
test('five marks are no day in March', () => {
  assert.equal(isDated('give the scan its own 5 marks'), false)
  for (const text of ['5 Mar', '5 March 2026', '২৪ ডিসেম্বরের কাজ']) assert.ok(isDated(text), text)
})
test('a sentence of the site is no date, whatever word it holds', () => {
  learnSpoken(['যা ঠিক করবেন, বেশি নম্বর আগে', 'Last week'])
  assert.ok(isDated('যা ঠিক করবেন, বেশি নম্বর আগে'))
  assert.ok(isSentence('যা ঠিক করবেন, বেশি নম্বর আগে'))
  assert.equal(isSentence('last week'), false)
  assert.equal(isSentence('He made five of them 3 days ago'), false)
})
