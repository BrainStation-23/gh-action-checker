// What a mark says when it is pointed at: the same in the table and in the comparison.
import type { Item, Mark, Module } from '@/lib/dto'
import { isWeighed, statusWord } from '@/lib/results'
import type { Words } from '@/lib/words'

export const cardOf = (module: Module, item: Item, mark: Mark, { translate }: Words, who?: string) => ({
  title: item.title,
  note: [who, statusWord(module, mark.status)].filter(Boolean).join(', '),
  icon: `s-${mark.status}`,
  tone: mark.status,
  ...(isWeighed(mark) && { value: translate('of', { a: mark.earned, b: mark.marks }), share: mark.earned / mark.marks }),
})
