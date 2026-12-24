// A person: the picture of the repo's owner over initials that stay when there is none.
import { useState } from 'react'
import { callout } from '@/lib/callout'
import { pictureOf } from '@/lib/host'
import { measured } from '@/lib/measured'
import { nameParts } from '@/lib/results'
import { useWords } from '@/lib/words'

export interface Face {
  name: string
  repo: string
}

function initialsOf(name: string): string {
  const words = nameParts(name)
    .name.split(/\s+/)
    .filter(word => word && !word.endsWith('.'))
  const first = firstOf(words[0] ?? name) || '?'
  const last = words.length > 1 ? (words[words.length - 1] ?? '') : ''
  return (first + (/^\d+$/.test(last) ? last.slice(0, 2) : firstOf(last))).toUpperCase()
}

/* A letter a reader sees, which can be several characters in Bangla. Firefox can cut them only since 125. */
const letters = 'Segmenter' in Intl ? new Intl.Segmenter() : null
const firstOf = (word: string) => (letters ? [...letters.segment(word)][0]?.segment : /^.\p{M}*/u.exec(word)?.[0]) ?? ''

/* by the name alone: some places know the person without the code behind it */
const hueOf = (name: string) =>
  [...nameParts(name).name].reduce((sum, char, index) => sum + (char.codePointAt(0) ?? 0) * (index + 1), 0) % 360

/** What is known of a picture once it came: whether it is a photo, and the same photo so soft that nobody is known by it. */
interface Look {
  isPhoto: boolean
  soft: string
}
const SIDE = 20
const FEW = 3

/* A host may draw a two-tone pattern on light grey for an account with no photo: the initials say more. */
function isPattern(pen: CanvasRenderingContext2D): boolean {
  const pixels = pen.getImageData(0, 0, SIDE, SIDE).data
  const tones = new Set(Array.from({ length: SIDE * SIDE }, (_, index) => pixels.slice(index * 4, index * 4 + 3).join()))
  return tones.size <= 2 && tones.has('240,240,240')
}
/** A few points of the picture, drawn large again: soft once and for all, where a filter would be worked out on every scroll. */
function softened(canvas: HTMLCanvasElement, pen: CanvasRenderingContext2D): string {
  pen.imageSmoothingEnabled = true
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(canvas, 0, 0, SIDE, SIDE, 0, 0, FEW, FEW)
  pen.drawImage(canvas, 0, 0, FEW, FEW, 0, 0, SIDE, SIDE)
  return canvas.toDataURL()
}
function lookAt(picture: HTMLImageElement): Look {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIDE
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return { isPhoto: true, soft: '' }
  pen.imageSmoothingEnabled = false
  try {
    pen.drawImage(picture, 0, 0, SIDE, SIDE)
    return isPattern(pen) ? { isPhoto: false, soft: '' } : { isPhoto: true, soft: softened(canvas, pen) }
  } catch {
    return { isPhoto: true, soft: '' }
  }
}

const known = new Map<string, Look>()

function Photo({ picture }: { picture: string }) {
  const [look, setLook] = useState(() => known.get(picture))
  const settle = (next: Look) => {
    known.set(picture, next)
    setLook(next)
  }
  if (look && !look.isPhoto) return null
  return (
    <>
      {look?.soft && <img src={look.soft} alt="" className="soft" />}
      <img
        src={picture}
        alt=""
        width="48"
        height="48"
        loading="lazy"
        decoding="async"
        crossOrigin="anonymous"
        referrerPolicy="no-referrer"
        className={look ? 'on' : ''}
        onLoad={event => {
          settle(known.get(picture) ?? lookAt(event.currentTarget))
        }}
        onError={() => {
          settle({ isPhoto: false, soft: '' })
        }}
      />
    </>
  )
}

export function Avatar({ name, repo, size = '' }: Face & { size?: '' | 'sm' | 'lg' | 'xl' }) {
  const { site } = useWords()
  const picture = pictureOf(site.host, repo)
  return (
    <span className={`ava ${size}`} {...measured({ hue: hueOf(name) })} data-short={initialsOf(name)} aria-hidden="true">
      {picture && <Photo key={picture} picture={picture} />}
    </span>
  )
}

const MOST = 5
/** A few people in little room: each is cut where the next one lies over it. Names are in the callout. */
export function AvatarStack({ people, title, most = MOST }: { people: readonly Face[]; title: string; most?: number }) {
  const { digits } = useWords()
  if (!people.length) return null
  const names = people.map(one => nameParts(one.name).name)
  const rest = people.length - most
  return (
    <span className="ava-stack" role="img" aria-label={`${title}: ${names.join(', ')}`} {...callout({ title, note: names.join(', ') })}>
      {people.slice(0, most).map(one => (
        <Avatar key={one.repo} name={one.name} repo={one.repo} size="sm" />
      ))}
      {rest > 0 && <span className="ava sm more">+{digits(rest)}</span>}
    </span>
  )
}
