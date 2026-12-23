// A length of time in whole words: "45 seconds", "1.6 minutes", "2 hours".
import { useWords } from '@/lib/words'

const MINUTE = 60
const HOUR = 3600
const DAY = 86_400
/** As it will be read, so that 1.04 minutes are "1 minute". */
const tenths = (value: number) => Math.round(value * 10) / 10
/** A length of time as a word key and its number: 95 → minutes, 1.6. */
function lengthOf(seconds: number): { key: string; count: number } {
  if (seconds < MINUTE) return { key: 'news.seconds', count: tenths(seconds) }
  if (seconds < HOUR) return { key: 'news.minutes', count: tenths(seconds / MINUTE) }
  if (seconds < DAY) return { key: 'news.hours', count: tenths(seconds / HOUR) }
  return { key: 'news.day', count: tenths(seconds / DAY) }
}

export function useLength(): (seconds: number | null) => string {
  const { translate } = useWords()
  return seconds => {
    if (seconds === null || !Number.isFinite(seconds)) return '–'
    const { key, count } = lengthOf(seconds)
    return translate(key, { n: count })
  }
}
