// Several amounts over time on one scale. The reader picks how they are drawn and which of them are; the choice of style is
// kept. Each moment has a full-height strip, so the pointer never has to hit a line.
import { useId, useState } from 'react'
import { Counted } from '@/components/charts/Counted'
import { DrawnLine } from '@/components/charts/DrawnLine'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { Segments } from '@/components/ui/segments'
import { callout } from '@/lib/callout'
import { curvePieces, roundTop, stepPieces, type Point } from '@/lib/curve'
import { recall, remember } from '@/lib/dom'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'

export interface Series {
  key: string
  label: string
  hue: string
  icon?: string
  values: readonly number[]
}
export interface Moment {
  key: string
  /** on the axis */
  label: string
  /** in the callout */
  says: string
}
interface LineChartProps {
  label: string
  series: readonly Series[]
  moments: readonly Moment[]
  format: (value: number) => string
  testid: string
}

const STYLES = ['curve', 'area', 'steps', 'bars'] as const
type Style = (typeof STYLES)[number]
const STYLE_ICON: Readonly<Record<Style, string>> = { curve: 'activity', area: 'graph', steps: 'trend', bars: 'results' }
/** How much of its colour a line lets down under it. */
const UNDER: Readonly<Record<Style, number>> = { curve: 0.13, area: 0.34, steps: 0.1, bars: 0 }
const KEY = 'gac-chart'
const HEIGHT = 262
const EDGE = { top: 16, right: 14, bottom: 26, left: 44 }
const LABEL_WIDTH = 74
const TICKS = 4

function Amounts({ series, format }: Pick<LineChartProps, 'series' | 'format'>) {
  const { t } = useWords()
  return (
    <div className="scroll">
      <table className="amounts">
        <thead>
          <tr>
            <td />
            {['low', 'mean', 'peak', 'sum'].map(key => (
              <th key={key} scope="col">
                {t(`chart.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map(one => {
            const sum = one.values.reduce((all, value) => all + value, 0)
            return (
              <tr key={one.key}>
                <th scope="row">
                  <i style={{ '--b': one.hue }} />
                  {one.label}
                </th>
                {Object.entries({
                  low: Math.min(...one.values),
                  mean: sum / Math.max(1, one.values.length),
                  peak: Math.max(...one.values),
                  sum,
                }).map(([key, value]) => (
                  <td key={key}>
                    <Rolling text={format(value)} />
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Plot({ label, series, moments, format, style, width }: LineChartProps & { style: Style; width: number }) {
  const id = useId()
  const top = roundTop(Math.max(1, ...series.flatMap(one => one.values)), TICKS)
  const [inner, tall] = [Math.max(1, width - EDGE.left - EDGE.right), HEIGHT - EDGE.top - EDGE.bottom]
  const base = EDGE.top + tall
  const slot = inner / Math.max(1, moments.length)
  const x = (at: number) => EDGE.left + slot * (at + 0.5)
  const y = (value: number) => base - (value / top) * tall
  const every = Math.max(1, Math.ceil(LABEL_WIDTH / slot))
  const bar = Math.min(16, Math.max(2, (slot * 0.72) / Math.max(1, series.length)))
  return (
    <svg width={width} height={HEIGHT} role="img" aria-label={label}>
      {Array.from({ length: TICKS + 1 }, (_, at) => (top / TICKS) * at).map((value, at) => (
        <g key={at}>
          <line
            className="grid-line"
            data-base={value === 0 || undefined}
            x1={EDGE.left}
            x2={width - EDGE.right}
            y1={y(value)}
            y2={y(value)}
          />
          <text x={EDGE.left - 10} y={y(value)} dy="0.35em" textAnchor="end">
            <Counted value={value} format={format} />
          </text>
        </g>
      ))}
      <g>
        {series.map((one, place) => {
          const points = one.values.map((value, at): Point => [x(at), y(value)])
          const drawn = `${style}:${one.key}`
          if (style === 'bars')
            return (
              <g key={drawn} className="drawn" style={{ '--b': one.hue }}>
                {points.map(([middle, high], at) => (
                  <rect
                    key={moments[at]?.key ?? at}
                    className="bar"
                    x={middle - (bar * series.length) / 2 + bar * place + 0.5}
                    y={high}
                    width={bar - 1}
                    height={Math.max(0, base - high)}
                    rx={(bar - 1) / 2}
                  />
                ))}
              </g>
            )
          const last = points.at(-1)
          return (
            <g key={drawn} className="drawn" style={{ '--b': one.hue }}>
              <linearGradient id={`${id}${one.key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={one.hue} stopOpacity={UNDER[style]} />
                <stop offset="1" stopColor={one.hue} stopOpacity="0" />
              </linearGradient>
              <DrawnLine
                keys={moments.map(moment => moment.key)}
                points={points}
                base={base}
                width={width}
                pieces={style === 'steps' ? stepPieces : curvePieces}
                under={{ fill: `url(#${id}${one.key})` }}
              />
              {last && <circle className="last" cx={last[0]} cy={last[1]} r="4" />}
            </g>
          )
        })}
      </g>
      {moments.map((moment, at) => (
        <g
          key={moment.key}
          className="point"
          {...callout({
            title: moment.says,
            rows: series.map(one => ({ label: one.label, value: format(one.values[at] ?? 0), hue: one.hue })),
          })}
        >
          {at % every === 0 && (
            <text x={x(at)} y={HEIGHT - 6} textAnchor="middle">
              {moment.label}
            </text>
          )}
          <line className="cross" x1={x(at)} x2={x(at)} y1={EDGE.top} y2={base} />
          {style !== 'bars' &&
            series.map(one => <circle key={one.key} style={{ '--b': one.hue }} cx={x(at)} cy={y(one.values[at] ?? 0)} r="4.5" />)}
          <rect x={x(at) - slot / 2} y={EDGE.top} width={slot} height={tall} />
          <rect x={x(at) - 1} y={EDGE.top} width="2" height="2" data-point />
        </g>
      ))}
    </svg>
  )
}

export function LineChart(props: LineChartProps) {
  const { series, testid } = props
  const { t } = useWords()
  const [watch, width] = useWidth<HTMLDivElement>()
  const [style, setStyle] = useState<Style>(() => STYLES.find(one => one === recall(KEY)) ?? 'curve')
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const shown = series.filter(one => !off.has(one.key))
  const flip = (key: string) => {
    setOff(now => {
      const next = new Set(now)
      if (!next.delete(key)) next.add(key)
      return next.size === series.length ? new Set() : next
    })
  }
  return (
    <div className="line-chart">
      <div className="line-tools">
        <ul className="switches" aria-label={t('chart.series')}>
          {series.map(one => (
            <li key={one.key}>
              <button
                type="button"
                aria-pressed={!off.has(one.key)}
                style={{ '--b': one.hue }}
                data-testid={`${testid}-series-${one.key}`}
                onClick={() => {
                  flip(one.key)
                }}
              >
                {one.icon ? <Icon name={one.icon} /> : <i />}
                {one.label}
              </button>
            </li>
          ))}
        </ul>
        <Segments
          label={t('chart.style')}
          testid={`${testid}-style`}
          value={style}
          bare
          onPick={next => {
            remember(KEY, next)
            setStyle(next)
          }}
          options={STYLES.map(value => ({ value, label: t(`chart.style.${value}`), icon: STYLE_ICON[value] }))}
        />
      </div>
      <div ref={watch} className="plot" style={{ height: HEIGHT }}>
        {width > 0 && <Plot {...props} series={shown} style={style} width={width} />}
      </div>
      <Amounts series={shown} format={props.format} />
    </div>
  )
}
