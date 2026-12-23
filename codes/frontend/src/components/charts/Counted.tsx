// A number that counts to its new value as plain text, for the text of an svg, where digits cannot roll.
import { useGliding } from '@/lib/glide'

export function Counted({ value, format }: { value: number; format: (value: number) => string }) {
  const now = useGliding(value)
  return format(Number.isInteger(value) ? Math.round(now) : now)
}
