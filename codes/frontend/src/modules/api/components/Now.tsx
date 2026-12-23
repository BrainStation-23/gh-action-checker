// How the server is at this moment, part by part: /api/health as a picture.
import { useCallback, useEffect, useState } from 'react'
import { PartShapes } from '@/components/shapes/help'
import { Ink } from '@/components/ui/bones'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { PART_ICON } from '@/lib/enums'
import { measured } from '@/lib/measured'
import type { HealthCheck } from '@/lib/dto'
import { askHealth, type Health } from '@/lib/outage'
import { useWords } from '@/lib/words'
import bn from '@words/outage.bn.json'
import en from '@words/outage.en.json'

const NAMES = { en, bn } as const
/** The shortest time that is told as it is. */
const LEAST_MS = 0.1

function Part({ check, most }: { check: HealthCheck; most: number }) {
  const { translate, num, lang } = useWords()
  const { part, ms, said } = check
  const state = check.up ? translate('api.now.up') : translate('api.now.lost')
  return (
    <li className={check.up ? 'tone-green' : check.needed ? 'tone-red' : 'tone-amber'} data-testid={`api-now-${part}`}>
      <span className="disc">
        <Icon name={PART_ICON[part]} />
      </span>
      <b>{NAMES[lang][part]}</b>
      <small>{said || (check.needed || check.up ? state : translate('api.now.spare'))}</small>
      <span className="ms">
        <Rolling text={ms < LEAST_MS ? `< ${num(LEAST_MS)}` : num(ms)} /> ms
      </span>
      <span className="pace" aria-hidden="true">
        <i {...measured({ v: Math.max(0.03, ms / most) })} />
      </span>
      <Icon name={check.up ? 's-pass' : 's-fail'} className="state" />
    </li>
  )
}

export function Now() {
  const { translate, list, lang } = useWords()
  const [health, setHealth] = useState<Health | null>(null)
  const [busy, setBusy] = useState(true)
  const look = useCallback(() => {
    askHealth().then(
      found => {
        setHealth(found)
        setBusy(false)
      },
      () => {
        setBusy(false)
      },
    )
  }, [])
  useEffect(look, [look])
  const checks = health?.checks ?? []
  const lost = checks.filter(check => !check.up).map(check => NAMES[lang][check.part])
  const says = () => {
    if (!health) return translate('api.now.asking')
    if (!health.answered) return translate('api.now.none')
    return lost.length ? translate('api.now.down', { parts: list(lost) }) : translate('api.now.ok')
  }
  const tone = !health ? 'tone-grey' : !health.ok ? 'tone-red' : lost.length ? 'tone-amber' : 'tone-green'
  const most = Math.max(1, ...checks.map(check => check.ms))
  return (
    <section className={`now ${tone}`} aria-live="polite" data-testid="api-now">
      <header>
        <span className="beat" data-beats={health?.ok && !lost.length ? '' : undefined}>
          <Icon name={!health ? 'pulse' : lost.length || !health.ok ? 's-missing' : 'pulse'} />
        </span>
        <h2>{says()}</h2>
        <Button
          look="quiet"
          icon="sync"
          className={busy ? 'busy' : ''}
          disabled={busy}
          data-testid="api-now-again"
          onClick={() => {
            setBusy(true)
            look()
          }}
        >
          {translate('api.now.again')}
        </Button>
      </header>
      {health ? (
        <ul>
          {checks.map(check => (
            <Part key={check.part} check={check} most={most} />
          ))}
        </ul>
      ) : (
        <ul className="bones" aria-busy="true" inert>
          <PartShapes />
          <Ink />
        </ul>
      )}
    </section>
  )
}
