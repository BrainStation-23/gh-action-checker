// Whether a text says when something happened, in any language of the site. The months and the words for "ago" come from the
// browser, as the dates themselves do (lib/words.tsx).
import { LANGS } from '@/lib/enums'

const YEAR = 2026
const UNITS = ['minute', 'hour', 'day', 'week', 'month', 'year'] as const

function monthsIn(lang: string): string[] {
  const moments = Array.from({ length: 12 }, (_, month) => new Date(Date.UTC(YEAR, month, 1)))
  return (['short', 'long'] as const).flatMap(month => {
    const write = new Intl.DateTimeFormat(lang, { month, timeZone: 'UTC' })
    return moments.map(moment => write.format(moment))
  })
}
/** "ago", and what stands for it when it is near, such as "yesterday". */
function agoIn(lang: string): string[] {
  const near = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  return UNITS.flatMap(unit =>
    [-1, -2].map(count => {
      const parts = near.formatToParts(count, unit)
      const last = parts.at(-1)?.value.trim() ?? ''
      return parts.length > 1 ? (last.split(' ').at(-1) ?? '') : last
    }),
  )
}
const wordsOf = (words: readonly string[]) =>
  [...new Set(words)]
    .filter(Boolean)
    .sort((one, two) => two.length - one.length)
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')

let pattern: RegExp | undefined
function patternOf(): RegExp {
  const months = wordsOf(LANGS.values.flatMap(monthsIn))
  const ago = wordsOf(LANGS.values.flatMap(agoIn))
  return new RegExp(
    `\\p{Nd}\\s*(?:${months})(?![a-z])|(?:${months})\\s+\\p{Nd}|(?<!\\p{L})(?:${ago})(?![\\p{L}\\p{M}])|(?<!\\p{Nd})\\p{Nd}{2}:\\p{Nd}{2}(?!\\p{Nd})|\\p{Nd}{4}-\\p{Nd}{2}-\\p{Nd}{2}`,
    'iu',
  )
}
export function isDated(text: string): boolean {
  pattern ??= patternOf()
  return pattern.test(text)
}
