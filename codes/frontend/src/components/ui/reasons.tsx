// A check's detail as a list.
import { useState, type ReactNode } from 'react'
import { reasonsOf } from '@/lib/results'
import { useWords } from '@/lib/words'

const LABEL = /^(\p{L}[\p{L}\p{M}\p{N}_ ,./()-]{1,48}?): (.+)$/su
/** What stands before a run of names: words that end in a colon, or the two the checker writes without one. */
const LEAD = /^(?:[^,]*?: |errors in |found by )/s
/** A name has no space in it, but for a linter's language and tool, and a count in brackets. */
const NAME = /^(?:\S+|[\w .#+]+ · [\w ]+)(?: \(\d+\))?$/

const FEW = 6

function Tokens({ list, draw }: { list: string[]; draw: (text: string) => ReactNode }) {
  const [all, setAll] = useState(list.length < FEW + 3)
  const { translate } = useWords()
  return (
    <span className="toks">
      {(all ? list : list.slice(0, FEW)).map((token, index) => (
        <code key={index}>{draw(token)}</code>
      ))}
      {!all && (
        <button
          type="button"
          onClick={() => {
            setAll(true)
          }}
        >
          {translate('more', { count: list.length - FEW })}
        </button>
      )}
    </span>
  )
}

function Reason({ text, draw }: { text: string; draw: (text: string) => ReactNode }) {
  const found = LABEL.exec(text)
  const [label, rest] = found ? [found[1] ?? '', found[2] ?? ''] : ['', text]
  const cut = LEAD.exec(rest)?.[0].length ?? 0
  const tokens = rest
    .slice(cut)
    .split(',')
    .map(token => token.trim())
    .filter(Boolean)
  const names =
    (tokens.length >= 3 && tokens.every(token => NAME.test(token))) ||
    (tokens.length >= 2 && tokens.every(token => !token.includes(' ') && /[/.]/.test(token)))
  return (
    <li>
      {label && <b>{label}: </b>}
      {names ? (
        <>
          {draw(rest.slice(0, cut).replace(/[: ]+$/, ''))}
          <Tokens list={tokens} draw={draw} />
        </>
      ) : (
        draw(rest)
      )}
    </li>
  )
}

/** A check's detail as a list, with long runs of names as small chips. */
export function Reasons({ detail, draw = text => text }: { detail: string | undefined; draw?: (text: string) => ReactNode }) {
  const list = reasonsOf(detail)
  if (!list.length) return null
  return (
    <ul className="why">
      {list.map((text, index) => (
        <Reason key={index} text={text} draw={draw} />
      ))}
    </ul>
  )
}
