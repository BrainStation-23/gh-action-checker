// The picture itself: water in a glass that is as wide as the history is long. Press or drag anywhere on it to go there.
import type { Size } from '@/lib/geometry'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { callout } from '@/lib/callout'
import type { Grown } from '@/lib/dto'
import { FILE_HUE } from '@/lib/enums'
import type { FileKind, Milestone } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Signs } from '@/modules/growth/components/Signs'
import { TONES } from '@/modules/growth/lib/draw'
import type { Film } from '@/modules/growth/lib/film'
import { columnsOf, openPool, type Pool, type Shown } from '@/modules/growth/lib/pool'
import { heightAt, sceneOf, STACK, stepAt } from '@/modules/growth/lib/scene'
import { firstsOf, LANE, signsOf } from '@/modules/growth/lib/signs'

interface TankProps {
  grown: Grown
  film: Film
  /** the step the page shows */
  stepIndex: number
  hidden: ReadonlySet<FileKind>
}
/** px over the water when no sign stands there, and between the lowest sign and the water. */
const [AIR, SPARE] = [26, 24]
/** px a day needs for its name, and a word of the sign for the lock. */
const DAY = 68

function useBox(): [(node: HTMLElement | null) => (() => void) | undefined, Size] {
  const [box, setBox] = useState<Size>({ width: 0, height: 0 })
  const watch = useCallback((node: HTMLElement | null) => {
    if (!node) return undefined
    const read = () => {
      const [width, height] = [node.clientWidth, node.clientHeight]
      setBox(last => (last.width === width && last.height === height ? last : { width, height }))
    }
    const sizes = new ResizeObserver(read)
    sizes.observe(node)
    read()
    return () => {
      sizes.disconnect()
    }
  }, [])
  return [watch, box]
}

let measure: CanvasRenderingContext2D | null | undefined
/** How wide a word is on a sign. */
function wideOf(word: string): number {
  measure ??= document.createElement('canvas').getContext('2d')
  if (!measure) return word.length * 8
  measure.font = `550 13px ${getComputedStyle(document.body).fontFamily}`
  return Math.ceil(measure.measureText(word).width)
}

/** The days under the picture, each where its first commit is, as many as have room for their names. */
function Days({ grown, width }: { grown: Grown; width: number }) {
  const { date } = useWords()
  const slot = width / grown.steps.length
  const starts = grown.steps.flatMap((step, index) => {
    const day = step.at.slice(0, 10)
    return day === grown.steps[index - 1]?.at.slice(0, 10) ? [] : [{ day, x: index * slot }]
  })
  let free = 0
  const named = new Set(
    starts.flatMap(({ x }) => {
      if (x < free || (x > width - DAY * 0.8 && free > 0)) return []
      free = x + DAY
      return [x]
    }),
  )
  return (
    <ol className="tank-days" aria-hidden="true">
      {starts.map(({ day, x }) => (
        <li key={`${day}-${x}`} className="px-at" {...measured({ x, y: 0 })}>
          {named.has(x) && date(day, 'short')}
        </li>
      ))}
    </ol>
  )
}

/** The pointer on the picture: a press goes to the commit under it, a drag follows, a pass only moves the water. */
function usePointer(film: Film, pool: { current: Pool | undefined }, slot: number) {
  const held = useRef(false)
  const last = useRef(0)
  const placeOf = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top] as const
  }
  const leave = () => {
    held.current = false
  }
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button || (event.target instanceof Element && event.target.closest('button'))) return
      event.currentTarget.setPointerCapture(event.pointerId)
      held.current = true
      film.to(stepAt({ slot }, placeOf(event)[0], film.count))
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const [x, y] = placeOf(event)
      pool.current?.push(x, y, x - last.current)
      last.current = x
      const step = stepAt({ slot }, x, film.count)
      if (held.current && step !== film.step()) film.to(step)
    },
    onPointerUp: leave,
    onPointerCancel: leave,
  }
}

function Lock({ grown, x, width }: { grown: Grown; x: number; width: number }) {
  const { translate, day } = useWords()
  return (
    <p className="tank-lock px-at" {...measured({ x, y: 0 })} data-end={x > width / 2 || undefined}>
      <span
        {...callout({
          title: translate('grow.locked'),
          value: day(grown.until, 'medium'),
          note: translate('grow.locked.text'),
          icon: 'f-lock',
        })}
      >
        <Icon name="f-lock" />
        {translate('grow.locked')}
      </span>
    </p>
  )
}

export function Tank({ grown, film, stepIndex, hidden }: TankProps) {
  const { translate, short } = useWords()
  const [watch, box] = useBox()
  const { width } = box
  const { steps, locked } = grown
  const signs = useMemo(
    () => (width ? signsOf(firstsOf(steps), width / steps.length, width, (key: Milestone) => wideOf(translate(`grow.first.${key}`))) : []),
    [steps, width, translate],
  )
  const sky = signs.length ? (Math.max(...signs.map(sign => sign.lane)) + 1) * LANE + SPARE : AIR
  const shown = useMemo((): Shown | null => {
    if (!box.width) return null
    const scene = sceneOf(steps, hidden, box, sky, columnsOf(box.width))
    return {
      box,
      scene,
      lock: locked === null ? box.width : locked * scene.slot,
      firsts: new Set(steps.flatMap((step, place) => (step.firsts.length ? [place] : []))),
    }
  }, [steps, locked, hidden, box, sky])

  const pool = useRef<Pool>(undefined)
  const canvas = useRef<HTMLCanvasElement>(null)
  const line = useRef<HTMLElement>(null)
  const bead = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!shown || !canvas.current) return
    if (pool.current) {
      pool.current.show(shown)
      return
    }
    pool.current = openPool(canvas.current, film, shown, (x, y, wide) => {
      const inside = (edge: number) => Math.min(wide - edge, Math.max(edge, x))
      if (line.current) {
        line.current.style.translate = `${inside(1)}px 0`
        line.current.style.opacity = x > wide - 2 ? '0' : '1'
      }
      if (bead.current) bead.current.style.translate = `${inside(13)}px ${y}px`
    })
  }, [shown, film])
  useEffect(
    () => () => {
      pool.current?.close()
      pool.current = undefined
    },
    [],
  )
  const slot = shown?.scene.slot ?? 1
  const pointer = usePointer(film, pool, slot)
  return (
    <>
      <div ref={watch} className="tank" data-testid="grow-tank" {...pointer}>
        {shown?.scene.marks.map(({ lines, up }) => (
          <p key={lines} className="tank-mark px-at" {...measured({ x: 0, y: box.height - up })}>
            <span>{short(lines)}</span>
          </p>
        ))}
        <canvas ref={canvas} className="tank-water" aria-hidden="true">
          {TONES.flatMap(tone => STACK.map(kind => <i key={`${tone}-${kind}`} data-paint={tone} className={FILE_HUE[kind]} />))}
        </canvas>
        {shown && locked !== null && <Lock grown={grown} x={shown.lock} width={width} />}
        <i ref={line} className="tank-line" aria-hidden="true" />
        <i ref={bead} className="tank-bead" aria-hidden="true" />
        {shown && (
          <Signs
            signs={signs}
            grown={grown}
            stepIndex={stepIndex}
            height={box.height}
            upAt={x => heightAt(shown.scene, x, width)}
            onPick={film.to}
          />
        )}
      </div>
      <Days grown={grown} width={width} />
    </>
  )
}
