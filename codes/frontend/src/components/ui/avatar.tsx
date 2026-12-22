// A person: the GitHub picture of the repo owner over initials.
import { useState } from 'react'

const OWNER = /^(?:https?:\/\/github\.com\/)?([A-Za-z0-9][A-Za-z0-9-]{0,38})\//

function initialsOf(name: string): string {
  const words = name
    .replace(/\(.*?\)/g, ' ')
    .split(/\s+/)
    .filter(word => word && !word.endsWith('.'))
  const first = [...(words[0] ?? name)][0] ?? '?'
  const last = words.length > 1 ? (words[words.length - 1] ?? '') : ''
  return (first + (/^\d+$/.test(last) ? last.slice(0, 2) : ([...last][0] ?? ''))).toUpperCase()
}

const hueOf = (name: string) => [...name].reduce((sum, char, index) => sum + (char.codePointAt(0) ?? 0) * (index + 1), 0) % 360

/* GitHub draws a two-tone pattern on light grey for an account with no photo: the initials say more. */
function isPattern(picture: HTMLImageElement): boolean {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 20
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return false
  pen.imageSmoothingEnabled = false
  try {
    pen.drawImage(picture, 0, 0, 20, 20)
    const pixels = pen.getImageData(0, 0, 20, 20).data
    const tones = new Set(Array.from({ length: 400 }, (_, at) => pixels.slice(at * 4, at * 4 + 3).join()))
    return tones.size <= 2 && tones.has('240,240,240')
  } catch {
    return false
  }
}

const shown = new Map<string, boolean>()

/** The GitHub picture of the repo's owner, over initials that stay when there is none. */
export function Avatar({ name, repo, size = '' }: { name: string; repo: string; size?: '' | 'sm' | 'lg' | 'xl' }) {
  const owner = OWNER.exec(repo)?.[1]
  const [state, setState] = useState(owner ? shown.get(owner) : false)
  const settle = (ok: boolean) => {
    if (owner) shown.set(owner, ok)
    setState(ok)
  }
  return (
    <span className={`ava ${size}`} style={{ '--hue': hueOf(name) }} aria-hidden="true">
      {initialsOf(name)}
      {owner && state !== false && (
        <img
          src={`https://avatars.githubusercontent.com/${owner}?s=96`}
          alt=""
          width="48"
          height="48"
          loading="lazy"
          decoding="async"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          className={state ? 'on' : ''}
          onLoad={event => {
            settle(!isPattern(event.currentTarget))
          }}
          onError={() => {
            settle(false)
          }}
        />
      )}
    </span>
  )
}
