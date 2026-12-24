// Text in the colours of its language, line by line.
import { useMemo } from 'react'
import { paintText } from '@/lib/highlight'

export function CodeLines({ text, grammar }: { text: string; grammar: string }) {
  const lines = useMemo(() => paintText(text, grammar), [text, grammar])
  return (
    <code>
      {lines.map((line, index) => (
        <span key={index} className="code-line">
          {line.map(([kind, piece], part) => (
            <span key={part} className={kind && `x-${kind}`}>
              {piece}
            </span>
          ))}
          {'\n'}
        </span>
      ))}
    </code>
  )
}
