// Code in the colours of its language, with a button that copies it.
import { useMemo } from 'react'
import { CopyButton } from '@/components/ui/button'
import { paintText } from '@/lib/highlight'

export function Painted({ text, grammar, label }: { text: string; grammar: string; label: string }) {
  const lines = useMemo(() => paintText(text, grammar), [text, grammar])
  return (
    <div className="painted">
      <pre tabIndex={0}>
        <code>
          {lines.map((line, index) => (
            <span key={index} className="row">
              {line.map(([kind, piece], part) => (
                <span key={part} className={kind && `x-${kind}`}>
                  {piece}
                </span>
              ))}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
      <CopyButton text={text} label={label} />
    </div>
  )
}
