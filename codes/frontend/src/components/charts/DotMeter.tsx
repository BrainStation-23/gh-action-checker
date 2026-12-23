// A share as a row of small squares, the filled ones in the colour of what they count.
import type { CSSProperties } from 'react'

const SQUARES = 20

export function DotMeter({ share, hue }: { share: number; hue: string }) {
  const filled = share > 0 ? Math.max(1, Math.round(Math.min(1, share) * SQUARES)) : 0
  const style: CSSProperties = { '--b': hue }
  return (
    <span className="dot-meter" style={style} aria-hidden="true">
      {Array.from({ length: SQUARES }, (_, at) => (
        <i key={at} data-on={at < filled || undefined} style={{ '--i': at }} />
      ))}
    </span>
  )
}
