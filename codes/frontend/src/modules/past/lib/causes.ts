// What each known cause looks like, and how far a total moved.
import type { ShiftCause } from '@/lib/enums.generated'

/** A check that is not in the saved history yet has no cause. */
export type Known = ShiftCause | 'none'
export const CAUSE_ICON: Readonly<Record<Known, string>> = {
  first: 'flag',
  push: 'commit',
  place: 'branch',
  marking: 'rule',
  checker: 'setting',
  again: 'repeat',
  none: 'help',
}
export const CAUSE_HUE: Readonly<Record<Known, string>> = {
  first: 'tone-grey',
  push: 'tone-blue',
  place: 'tone-blue',
  marking: 'tone-amber',
  checker: 'tone-amber',
  again: 'tone-grey',
  none: 'tone-grey',
}
const NONE: readonly Known[] = ['none']
export const knownOf = (causes: readonly ShiftCause[]): readonly Known[] => (causes.length ? causes : NONE)

export type Way = 'up' | 'down' | 'same' | 'new'
interface Moved {
  before: number | null
  after: number
}
const TENTHS = 10
/** How far the total moved, in tenths of a percent, as the page writes it. */
export const stepOf = ({ before, after }: Moved): number => (before === null ? 0 : Math.round((after - before) * TENTHS) / TENTHS)
export const wayOfStep = (step: number): Way => (step ? (step > 0 ? 'up' : 'down') : 'same')
export const wayOf = (moved: Moved): Way => (moved.before === null ? 'new' : wayOfStep(stepOf(moved)))
