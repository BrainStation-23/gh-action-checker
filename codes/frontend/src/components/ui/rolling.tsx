// A figure whose digits roll to their new value. Only a digit that changed moves: it comes in the colour of its card and
// cools down. At rest the figure is plain text, so a page may hold hundreds of them.
import { useEffect, useState } from 'react'
import { measured } from '@/lib/measured'

const LATIN = '0123456789'
const BANGLA = '০১২৩৪৫৬৭৮৯'
/** Each digit by itself; what stands between them whole, or a Bangla word would lose its joined letters. */
const PIECES = /[0-9০-৯]|[^0-9০-৯]+/g
/** the roll and the cooling after it (styles/liquid.css) */
const ROLL_MS = 420

const valueOf = (char: string) => Math.max(LATIN.indexOf(char), BANGLA.indexOf(char))
/** The digits of a figure, the last one first. */
const digitsOf = (text: string) =>
  [...text]
    .map(valueOf)
    .filter(value => value >= 0)
    .toReversed()

/** All ten digits on a strip behind a window that shows one: the strip slides, and turns wherever it is. */
function Digit({ char, from }: { char: string; from: number }) {
  const to = valueOf(char)
  if (from === to) return <span className="digit">{char}</span>
  return (
    <span className="digit" data-new>
      <i {...measured({ from, to })}>{[...(char > '9' ? BANGLA : LATIN)].join('\n')}</i>
    </span>
  )
}

function Strips({ text, was }: { text: string; was: string }) {
  const old = digitsOf(was)
  let left = digitsOf(text).length
  return text.split(' ').map((word, index) => (
    <span key={index}>
      {index > 0 && ' '}
      <span className="rolling-word">
        {word.match(PIECES)?.map((piece, place) => {
          if (valueOf(piece) < 0 || piece.length > 1) return piece
          left -= 1
          return <Digit key={`${place}:${left}`} char={piece} from={old[left] ?? 0} />
        })}
      </span>
    </span>
  ))
}

/** `counts`: the digits roll up from zero when the figure first appears. */
export function Rolling({ text, counts = false }: { text: string; counts?: boolean }) {
  const [turn, setTurn] = useState({ text, was: counts ? '' : text, rolls: counts })
  if (turn.text !== text) setTurn({ text, was: turn.rolls ? turn.was : turn.text, rolls: true })
  useEffect(() => {
    if (!turn.rolls) return undefined
    const timer = window.setTimeout(() => {
      setTurn(now => ({ ...now, rolls: false }))
    }, ROLL_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [turn])
  if (!turn.rolls) return <span className="rolling">{text}</span>
  return (
    <span className="rolling" data-whole="">
      <span className="sr">{text}</span>
      <span aria-hidden="true">
        <Strips text={turn.text} was={turn.was} />
      </span>
    </span>
  )
}
