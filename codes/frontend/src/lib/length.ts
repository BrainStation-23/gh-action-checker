// A length of time in whole words: "45 seconds", "1.6 minutes", "2 hours".
import { useWords } from '@/lib/words'

const MINUTE = 60
const HOUR = 3600
const DAY = 86_400
/** As it will be read, so that 1.04 minutes are "1 minute". */
const tenths = (value: number) => Math.round(value * 10) / 10
/** A length of time as a word key and its number: 95 → minutes, 1.6. */
function lengthOf(seconds: number): { key: string; n: number } {
  if (seconds < MINUTE) return { key: 'news.seconds', n: tenths(seconds) }
  if (seconds < HOUR) return { key: 'news.minutes', n: tenths(seconds / MINUTE) }
  if (seconds < DAY) return { key: 'news.hours', n: tenths(seconds / HOUR) }
  return { key: 'news.day', n: tenths(seconds / DAY) }
}

export function useLength(): (seconds: number | null) => string {
  const { t } = useWords()
  return seconds => {
    if (seconds === null || !Number.isFinite(seconds)) return '–'
    const { key, n } = lengthOf(seconds)
    return t(key, { n })
  }
}
