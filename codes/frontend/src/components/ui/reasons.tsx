// A check's detail as a list.
import { useState, type ReactNode } from 'react'
import { reasonsOf } from '@/lib/results'
import { useWords } from '@/lib/words'

const LABEL = /^([A-Za-z][\w ./()-]{1,48}?): (.+)$/s

const LISTS = /\b(missing|does not cover|errors in|found by|clean|not passed|did not run)\b(\s*\(\d+\))?[: ]*/i

const FEW = 6

function Tokens({ list, draw }: { list: string[]; draw: (text: string) => ReactNode }) {
  const [all, setAll] = useState(list.length < FEW + 3)
  const { t } = useWords()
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
          {t('more', { count: list.length - FEW })}
        </button>
      )}
    </span>
  )
}

function Reason({ text, draw }: { text: string; draw: (text: string) => ReactNode }) {
  const found = LABEL.exec(text)
  const [label, rest] = found ? [found[1] ?? '', found[2] ?? ''] : ['', text]
  const lead = LISTS.exec(rest)
  const cut = lead ? lead.index + lead[0].length : 0
  const tokens = rest
    .slice(cut)
    .split(',')
    .map(token => token.trim())
    .filter(Boolean)
  const names =
    (tokens.length >= 3 && (Boolean(lead) || LISTS.test(label))) ||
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
    <ul className="why" lang="en">
      {list.map((text, index) => (
        <Reason key={index} text={text} draw={draw} />
      ))}
    </ul>
  )
}
