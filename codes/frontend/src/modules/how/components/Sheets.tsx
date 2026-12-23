// The four layers a setting can be given in, as sheets over each other. The highest one that says something wins.
import { useId, useState } from 'react'
import { Light, Solid } from '@/components/charts/Solid'
import { Panel } from '@/components/charts/panel'
import { Icon } from '@/components/ui/icon'
import { layOn, shapeOf } from '@/lib/city'
import type { How } from '@/lib/dto'
import { callout } from '@/lib/callout'
import { warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

const LAYERS = ['learner', 'module', 'repo', 'conf'] as const
type Layer = (typeof LAYERS)[number]
const SIGN: Readonly<Record<Layer, string>> = { learner: 'user', module: 'layers', repo: 'sliders', conf: 'files' }
const NOTES = [
  ['1', 'cube'],
  ['2', 'flag'],
] as const

const VIEW = { x: 120, y: 62, squash: 0.5 }
const SHEET = { x: 0, y: 0, wide: 106, deep: 106, round: 22 }
const THICK = 7
const SHAPE = shapeOf(SHEET)
const DAWN = warmHue(1)

export function Sheets({ layers }: { layers: How['layers'] }) {
  const { t } = useWords()
  const id = useId()
  const [away, setAway] = useState<ReadonlySet<Layer>>(new Set<Layer>())
  const wins = LAYERS.find(layer => !away.has(layer)) ?? 'conf'
  const flip = (layer: Layer) => {
    setAway(now => {
      const next = new Set(now)
      if (!next.delete(layer)) next.add(layer)
      return next
    })
  }
  return (
    <Panel id="settings" icon="setting" title={t('how.settings')} note={t('how.settings.text')}>
      <ol className="sheets">
        {LAYERS.map((layer, at) => {
          const gone = away.has(layer)
          return (
            <li key={layer} className={gone ? 'gone' : layer === wins ? 'wins' : undefined} style={{ '--at': at }}>
              <button
                type="button"
                aria-pressed={!gone}
                disabled={layer === 'conf'}
                data-testid={`layer-${layer}`}
                onClick={() => {
                  flip(layer)
                }}
              >
                <svg viewBox="0 0 240 134" className="solids" aria-hidden="true">
                  <Light id={`${id}${layer}`} />
                  <g className={layer === wins ? 'slab tint' : 'slab'} style={{ '--hue': `${DAWN}deg` }}>
                    <Solid light={`${id}${layer}`} name="sheet" view={VIEW} {...SHAPE} lift={THICK} />
                    <text transform={layOn(VIEW, { x: 0, y: 0 }, THICK)}>{layers.says[layer]}</text>
                  </g>
                </svg>
                <span className="says">
                  <b>
                    <Icon name={SIGN[layer]} />
                    {t(`how.layer.${layer}`)}
                  </b>
                  <small>{t(`how.layer.${layer}.text`)}</small>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="outcome">
        <code>
          {layers.setting} = <b key={wins}>{layers.says[wins]}</b>
        </code>
        {NOTES.map(([note, icon]) => (
          <span
            key={note}
            className="chip"
            tabIndex={0}
            {...callout({ title: t(`how.settings.${note}`), note: t(`how.settings.${note}.text`), icon })}
          >
            <Icon name={icon} />
            {t(`how.settings.${note}`)}
          </span>
        ))}
      </p>
    </Panel>
  )
}
