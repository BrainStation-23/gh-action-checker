// What a list can be narrowed by, however it is drawn: a choice among values, or a scale with its own knobs. A value that is
// to be left out stands in the address with a minus before it, so one list holds both what is wanted and what is not.
import type { ReactNode } from 'react'
import type { Option } from '@/components/ui/option'

interface Named {
  key: string
  label: string
  icon: string
}
export interface ChoiceField extends Named {
  options: readonly Option[]
  /** the values that are asked for, and with a minus the ones that are not wanted */
  picked: readonly string[]
}
export interface ScaleField extends Named {
  /** what is asked for in words; empty while every number will do */
  said: string
  pane: ReactNode
  onClear: () => void
}
export type Field = ChoiceField | ScaleField
export const isScale = (field: Field): field is ScaleField => 'pane' in field
export const isSet = (field: Field) => (isScale(field) ? field.said !== '' : field.picked.length > 0)

const MINUS = '-'
const isOut = (value: string) => value.startsWith(MINUS)
export const plainOf = (value: string) => (isOut(value) ? value.slice(MINUS.length) : value)
export const outOf = (value: string) => MINUS + value

/** One press asks for a value, or lets go of it again. */
const toggled = (picked: readonly string[], value: string, other: string) =>
  picked.includes(value) ? picked.filter(one => one !== value) : [...picked.filter(one => one !== other), value]
export const wanting = (picked: readonly string[], value: string) => toggled(picked, value, outOf(value))
export const leaving = (picked: readonly string[], value: string) => toggled(picked, outOf(value), value)
/** The wanted ones are left out instead, or the other way round. */
export const turned = (picked: readonly string[], out: boolean) =>
  picked.map(value => (isOut(value) === out ? (out ? plainOf(value) : outOf(value)) : value))
export const sided = (picked: readonly string[], out: boolean) => picked.filter(value => isOut(value) === out).map(plainOf)
/** A filter with one value to pick narrows nothing. */
export const offered = (fields: readonly ChoiceField[]) => fields.filter(({ options, picked }) => options.length > 1 || picked.length > 0)
