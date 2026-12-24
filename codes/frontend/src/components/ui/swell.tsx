// A headline whose letters grow heavier near the pointer, the way the Allo typeface shows its own axes. Each letter is told
// only its share, from 0 to 1; styles/home.css says what that does to it: Allo has every weight in between, the Bangla face
// has two, so its letters get a fuller outline. A phone or a calm reader has plain text.
import { useEffect, useRef } from 'react'
import { calm } from '@/lib/dom'
import { isScrolling } from '@/lib/scrolled'

/** how far from the pointer a letter still feels it, in px */
const REACH = 190
/** A letter wears one of this many cuts: few enough that the browser draws each once and keeps it. */
const CUTS = 9
/** the share of the way that is gone in one frame, and what is near enough to be there */
const [EASE, THERE] = [0.2, 0.02]

const cutOf = (near: number) => Math.round(near * (CUTS - 1))
/* For Firefox before 125, which cannot cut letters itself: a letter with its signs, and what a hasanta joins to it. */
const LETTER = /\P{M}(?:[\p{M}\u200c\u200d]|(?<=\u09cd\u200d?)\p{L})*/gu
/** What a reader calls a letter: a Bangla one with its vowel signs is one. */
const lettersOf = (text: string, lang: string) =>
  'Segmenter' in Intl ? Array.from(new Intl.Segmenter(lang).segment(text), ({ segment }) => segment) : (text.match(LETTER) ?? [])

interface Letter {
  node: HTMLElement
  x: number
  y: number
  near: number
  cut: number
}

function wear(letter: Letter) {
  const cut = cutOf(letter.near)
  if (cut === letter.cut) return
  letter.cut = cut
  if (cut) letter.node.style.setProperty('--share', String(cut / (CUTS - 1)))
  else letter.node.style.removeProperty('--share')
}

function follow(line: HTMLElement): () => void {
  let letters: Letter[] = []
  let [frame, pointerX, pointerY] = [0, 0, 0]
  let isNear = false
  /* where the letters stand at rest: read as the pointer comes near, never between two frames */
  const measure = () => {
    const box = line.getBoundingClientRect()
    letters = Array.from(line.querySelectorAll<HTMLElement>('i'), (node, index) => {
      const own = node.getBoundingClientRect()
      const known = letters[index]
      return {
        node,
        x: own.left - box.left + own.width / 2,
        y: own.top - box.top + own.height / 2,
        near: known?.near ?? 0,
        cut: known?.cut ?? 0,
      }
    })
  }
  const step = () => {
    frame = 0
    let isMoving = false
    for (const letter of letters) {
      const aim = isNear ? Math.max(0, 1 - Math.hypot(letter.x - pointerX, letter.y - pointerY) / REACH) : 0
      const way = aim - letter.near
      letter.near = Math.abs(way) < THERE ? aim : letter.near + way * EASE
      isMoving ||= letter.near !== aim
      wear(letter)
    }
    if (isMoving) frame = requestAnimationFrame(step)
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(step)
  }
  /* The first and the last letter feel a pointer beside the line as well as one on it, so the whole window is watched. */
  const move = (event: PointerEvent) => {
    if (isScrolling(performance.now())) return
    const box = line.getBoundingClientRect()
    pointerX = event.clientX - box.left
    pointerY = event.clientY - box.top
    const wasNear = isNear
    isNear = pointerX > -REACH && pointerY > -REACH && pointerX < box.width + REACH && pointerY < box.height + REACH
    if (isNear && !wasNear && letters.every(letter => letter.cut === 0)) measure()
    if (isNear || wasNear) wake()
  }
  const leave = () => {
    isNear = false
    wake()
  }
  const root = document.documentElement
  window.addEventListener('pointermove', move, { passive: true })
  root.addEventListener('pointerleave', leave)
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('pointermove', move)
    root.removeEventListener('pointerleave', leave)
  }
}

/** Letters stand in elements of their own, so a reader of screens is given the whole line instead. */
export function Swell({ text, lang }: { text: string; lang: string }) {
  const line = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!line.current || calm() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined
    return follow(line.current)
  }, [text])
  return (
    <h1 className="swell" ref={line} aria-label={text.replaceAll('\n', ' ')}>
      {lettersOf(text, lang).map((letter, index) => (letter.trim() ? <i key={`${index}${letter}`}>{letter}</i> : letter))}
    </h1>
  )
}
