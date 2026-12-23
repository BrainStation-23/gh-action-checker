// The glass under the picture: play, one commit back, one on, and the way through all of them.
import { useSyncExternalStore, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import type { Grown } from '@/lib/dto'
import { useAtFoot } from '@/lib/dock'
import { useWords } from '@/lib/words'
import type { Film } from '@/modules/growth/lib/film'

interface PlayerProps {
  grown: Grown
  film: Film
  at: number
}

export function Player({ grown, film, at }: PlayerProps) {
  const { t, clock, digits } = useWords()
  const atFoot = useAtFoot<HTMLDivElement>()
  const plays = useSyncExternalStore(film.watch, film.isPlaying)
  const last = film.count - 1
  const step = grown.steps[at]
  const flip = () => {
    if (plays) film.pause()
    else film.play()
  }
  const keys = (event: KeyboardEvent) => {
    if (event.key !== ' ') return
    event.preventDefault()
    flip()
  }
  const share = last ? at / last : 1
  return (
    <div ref={atFoot} className="player glass">
      <i className="rim" aria-hidden="true" />
      <Button
        look="quiet"
        icon="prev"
        aria-label={t('previous')}
        data-tip={t('previous')}
        data-testid="grow-back"
        disabled={at === 0}
        onClick={() => {
          film.to(at - 1)
        }}
      />
      <Button
        look="solid"
        icon={plays ? 'pause' : 'start'}
        aria-label={t(plays ? 'grow.pause' : 'grow.play')}
        data-testid="grow-play"
        onClick={flip}
      />
      <Button
        look="quiet"
        icon="next"
        aria-label={t('next')}
        data-tip={t('next')}
        data-testid="grow-on"
        disabled={at === last}
        onClick={() => {
          film.to(at + 1)
        }}
      />
      <label className="tube" style={{ '--v': share }}>
        <span className="tube-water" aria-hidden="true">
          <i />
        </span>
        <span className="tube-bead" aria-hidden="true">
          <i />
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(last, 1)}
          step={1}
          value={last ? at : 1}
          disabled={!last}
          aria-label={t('grow.way')}
          aria-valuetext={step ? `${t('grow.at', { a: at + 1, b: film.count })}, ${clock(step.at)}. ${step.title}` : undefined}
          data-testid="grow-way"
          onKeyDown={keys}
          onChange={event => {
            film.to(Number(event.target.value))
          }}
        />
      </label>
      <output className="player-at" aria-hidden="true">
        <b>{digits(at + 1)}</b> / {digits(film.count)}
      </output>
    </div>
  )
}
