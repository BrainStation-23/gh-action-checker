// The glass under the picture: play, one commit back, one on, and the way through all of them.
import { useSyncExternalStore, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import type { Grown } from '@/lib/dto'
import { useAtFoot } from '@/lib/dock'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import type { Film } from '@/modules/growth/lib/film'

interface PlayerProps {
  grown: Grown
  film: Film
  stepIndex: number
}

export function Player({ grown, film, stepIndex }: PlayerProps) {
  const { translate, clock, digits } = useWords()
  const atFoot = useAtFoot<HTMLDivElement>()
  const plays = useSyncExternalStore(film.watch, film.isPlaying)
  const last = film.count - 1
  const step = grown.steps[stepIndex]
  const flip = () => {
    if (plays) film.pause()
    else film.play()
  }
  const keys = (event: KeyboardEvent) => {
    if (event.key !== ' ') return
    event.preventDefault()
    flip()
  }
  const share = last ? stepIndex / last : 1
  return (
    <div ref={atFoot} className="player glass">
      <i className="rim" aria-hidden="true" />
      <Button
        look="quiet"
        icon="prev"
        aria-label={translate('previous')}
        data-tip={translate('previous')}
        data-testid="grow-back"
        disabled={stepIndex === 0}
        onClick={() => {
          film.to(stepIndex - 1)
        }}
      />
      <Button
        look="solid"
        icon={plays ? 'pause' : 'start'}
        aria-label={translate(plays ? 'grow.pause' : 'grow.play')}
        data-testid="grow-play"
        onClick={flip}
      />
      <Button
        look="quiet"
        icon="next"
        aria-label={translate('next')}
        data-tip={translate('next')}
        data-testid="grow-on"
        disabled={stepIndex === last}
        onClick={() => {
          film.to(stepIndex + 1)
        }}
      />
      <label className="tube" {...measured({ v: share })}>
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
          value={last ? stepIndex : 1}
          disabled={!last}
          aria-label={translate('grow.way')}
          aria-valuetext={
            step ? `${translate('grow.at', { a: stepIndex + 1, b: film.count })}, ${clock(step.at)}. ${step.title}` : undefined
          }
          data-testid="grow-way"
          onKeyDown={keys}
          onChange={event => {
            film.to(Number(event.target.value))
          }}
        />
      </label>
      <output className="player-at" aria-hidden="true" data-counts="commit">
        <b>{digits(stepIndex + 1)}</b> / {digits(film.count)}
      </output>
    </div>
  )
}
