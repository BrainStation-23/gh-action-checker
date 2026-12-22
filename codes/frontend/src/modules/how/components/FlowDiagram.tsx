// The path of one run, laid out from site.yml's stages. Jobs that run together share a frame; the band each job
// sends to the scoreboard is as thick as the marks it decides, and its clock is as long as its time limit.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Flow, How } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { calm } from '@/lib/dom'
import { Icon } from '@/components/ui/icon'

interface Box {
  key: string
  x: number
  y: number
  w: number
  h: number
  stage: number
  job: boolean
}
interface Wire {
  id: string
  path: string
  stage: number
  width: number
  dashed: boolean
  band: boolean
}
interface Plan {
  width: number
  height: number
  boxes: Box[]
  wires: Wire[]
  frame: Omit<Box, 'key' | 'job' | 'stage'> | null
}

const STEP_MS = 1100
const BEND = 10
const WIDE = { node: 158, tall: 128, gap: 40, job: 292, jobTall: 84, jobGap: 16, fork: 64, join: 116, pad: 16, top: 34 }
const SLIM = { tall: 72, gap: 28, jobTall: 100, jobGap: 12, gutter: 44, pad: 12, top: 34 }

/* A right-angle path from one box's side to another's, with rounded bends at x (or y) = turn. */
function elbow(from: [number, number], to: [number, number], turn: number, across: boolean): string {
  const [ax, ay] = from
  const [bx, by] = to
  if (across ? ay === by : ax === bx) return `M${ax} ${ay}L${bx} ${by}`
  const [lead, side] = across ? [Math.sign(bx - ax), Math.sign(by - ay)] : [Math.sign(by - ay), Math.sign(bx - ax)]
  const bend = Math.min(BEND, Math.abs(across ? by - ay : bx - ax) / 2)
  return across
    ? `M${ax} ${ay}H${turn - lead * bend}Q${turn} ${ay} ${turn} ${ay + side * bend}V${by - side * bend}Q${turn} ${by} ${turn + lead * bend} ${by}H${bx}`
    : `M${ax} ${ay}V${turn - lead * bend}Q${ax} ${turn} ${ax + side * bend} ${turn}H${bx - side * bend}Q${bx} ${turn} ${bx} ${turn + lead * bend}V${by}`
}
const spread = (count: number, index: number, gap: number) => (index - (count - 1) / 2) * gap

/* A smooth band between two upright edges, `width` thick all the way. */
function band(ax: number, ay: number, bx: number, by: number): string {
  const middle = (ax + bx) / 2
  return `M${ax} ${ay}C${middle} ${ay} ${middle} ${by} ${bx} ${by}`
}

function wide(flow: Flow, marks: Record<string, number>): Plan {
  const most = Math.max(...flow.stages.map(stage => stage.length))
  const jobs = most * WIDE.jobTall + (most - 1) * WIDE.jobGap
  const height = jobs + WIDE.top + WIDE.pad * 2
  const centre = WIDE.top + WIDE.pad + jobs / 2
  const boxes: Box[] = []
  const wires: Wire[] = []
  let frame: Plan['frame'] = null
  let x = 0
  flow.stages.forEach((stage, at) => {
    const job = stage.length > 1
    const after = (flow.stages[at - 1]?.length ?? 1) > 1
    if (at) x += job ? WIDE.fork : after ? WIDE.join : WIDE.gap
    const [w, h] = job ? [WIDE.job, WIDE.jobTall] : [WIDE.node, WIDE.tall]
    const mine = stage.map((key, index): Box => ({
      key,
      x,
      y: centre + spread(stage.length, index, WIDE.jobTall + WIDE.jobGap) - h / 2,
      w,
      h,
      stage: at,
      job,
    }))
    const before = boxes.filter(box => box.stage === at - 1)
    if (job) frame = { x: x - WIDE.pad, y: centre - jobs / 2 - WIDE.pad, w: w + WIDE.pad * 2, h: jobs + WIDE.pad * 2 }
    const total = before.reduce((sum, box) => sum + (marks[box.key] ?? 0), 0) || 1
    const scale = Math.min(0.62, (WIDE.tall - 36) / total)
    let used = -(total * scale + (before.length - 1) * 4) / 2
    for (const from of before) {
      const right = from.x + from.w
      for (const [index, to] of mine.entries()) {
        const dashed = flow.optional.includes(to.key) || flow.optional.includes(from.key)
        const middle = from.y + from.h / 2
        if (!after) {
          const turn = right + (WIDE.fork - WIDE.pad) / 2 - (mine.length > 1 ? Math.abs(spread(mine.length, index, 8)) - 8 : 0)
          wires.push({
            id: `${from.key}-${to.key}`,
            path: elbow([right, middle + spread(mine.length, index, 14)], [to.x, to.y + to.h / 2], turn, true),
            stage: at,
            width: 2,
            dashed,
            band: false,
          })
          continue
        }
        const thick = Math.max(3, (marks[from.key] ?? 0) * scale)
        wires.push({
          id: `${from.key}-${to.key}`,
          path: band(right, middle, to.x, to.y + to.h / 2 + used + thick / 2),
          stage: at,
          width: thick,
          dashed: false,
          band: true,
        })
        used += thick + 4
      }
    }
    boxes.push(...mine)
    x += w
  })
  return { width: x, height, boxes, wires, frame }
}

function slim(flow: Flow, marks: Record<string, number>, width: number): Plan {
  const boxes: Box[] = []
  const wires: Wire[] = []
  let frame: Plan['frame'] = null
  let y = 0
  flow.stages.forEach((stage, at) => {
    const job = stage.length > 1
    const before = boxes.filter(box => box.stage === at - 1)
    const after = before.length > 1
    if (at) y += job ? SLIM.gap + SLIM.top + SLIM.pad : after ? SLIM.gap + SLIM.pad + 8 : SLIM.gap
    const start = y
    const mine = stage.map((key, index): Box => ({
      key,
      stage: at,
      job,
      x: job ? SLIM.gutter : 0,
      w: job ? width - SLIM.gutter * 2 : width,
      h: job ? SLIM.jobTall : SLIM.tall,
      y: start + index * (SLIM.jobTall + SLIM.jobGap),
    }))
    const last = mine[mine.length - 1]
    y = last ? last.y + last.h : y
    if (job) frame = { x: 0, y: start - SLIM.pad - SLIM.top + 8, w: width, h: y - start + SLIM.pad * 2 + SLIM.top - 8 }
    const total = before.reduce((sum, box) => sum + (marks[box.key] ?? 0), 0) || 1
    let used = 0
    for (const from of before) {
      for (const [index, to] of mine.entries()) {
        const bottom = from.y + from.h
        const dashed = flow.optional.includes(to.key)
        if (job) {
          const lane = 8 + (mine.length - 1 - index) * 7
          wires.push({
            id: `${from.key}-${to.key}`,
            path: `M${lane} ${bottom}V${to.y + to.h / 2 - BEND}Q${lane} ${to.y + to.h / 2} ${lane + BEND} ${to.y + to.h / 2}H${to.x}`,
            stage: at,
            width: 2,
            dashed,
            band: false,
          })
          continue
        }
        if (!after) {
          wires.push({ id: `${from.key}-${to.key}`, path: `M${width / 2} ${bottom}V${to.y}`, stage: at, width: 2, dashed, band: false })
          continue
        }
        const thick = Math.max(2, ((marks[from.key] ?? 0) / total) * 24)
        const lane = width - 4 - used - thick / 2
        used += thick + 3
        wires.push({
          id: `${from.key}-${to.key}`,
          path: `M${from.x + from.w} ${from.y + from.h / 2}H${lane - 6}Q${lane} ${from.y + from.h / 2} ${lane} ${from.y + from.h / 2 + 6}V${to.y}`,
          stage: at,
          width: thick,
          dashed: false,
          band: true,
        })
      }
    }
    boxes.push(...mine)
  })
  return { width, height: y, boxes, wires, frame }
}

/** The marks each job decides, from the scoring rules. */
export function marksOfJobs(how: How, flow: Flow): Record<string, number> {
  return Object.fromEntries(
    Object.entries(flow.checks).map(([job, checks]) => [
      job,
      how.scoring.items.filter(item => checks.includes(item.check)).reduce((sum, item) => sum + item.marks, 0),
    ]),
  )
}

export function FlowDiagram({ how, open, onOpen }: { how: How; open: string; onOpen: (key: string) => void }) {
  const { t, digits, site } = useWords()
  const { flow } = site
  const holder = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  const [run, setRun] = useState<number | null>(null)
  const marks = marksOfJobs(how, flow)
  const order = flow.stages.flat()

  useLayoutEffect(() => {
    const node = holder.current
    if (!node) return
    const watch = new ResizeObserver(([entry]) => {
      if (entry) setRoom(Math.round(entry.contentRect.width))
    })
    setRoom(node.clientWidth)
    watch.observe(node)
    return () => {
      watch.disconnect()
    }
  }, [])
  useEffect(() => {
    if (run === null) return
    const timer = window.setTimeout(() => {
      setRun(run + 1 < flow.stages.length ? run + 1 : null)
    }, STEP_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [run, flow])

  const full = wide(flow, marks)
  const plan = room / full.width >= 0.8 ? full : slim(flow, marks, Math.max(300, Math.min(room, 520)))
  const scale = room ? Math.min(1, room / plan.width) : 1
  const lit = (stage: number) => run !== null && stage <= run
  const longest = Math.max(1, ...order.map(key => how.stops[key]?.minutes ?? 0))
  const near = (wire: Wire) => wire.id.startsWith(`${open}-`) || wire.id.endsWith(`-${open}`)

  const keys = (event: KeyboardEvent<HTMLButtonElement>, key: string) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const next = step && order[order.indexOf(key) + step]
    if (!next) return
    event.preventDefault()
    onOpen(next)
    holder.current?.querySelector<HTMLButtonElement>(`[data-stop="${next}"]`)?.focus()
  }

  return (
    <section className="flow-card" aria-labelledby="flow-title">
      <header>
        <div>
          <h2 id="flow-title">{t('how.path')}</h2>
          <p>{t('how.pick')}</p>
        </div>
        <Button
          look="solid"
          icon="play"
          data-testid="how-play"
          disabled={run !== null}
          onClick={() => {
            if (!calm()) setRun(0)
          }}
        >
          {t('how.play')}
        </Button>
      </header>
      <div className={`flow-stage ${run === null ? '' : 'running'}`} ref={holder} style={{ height: plan.height * scale }}>
        {room > 0 && (
          <div
            className="flow-sheet"
            style={{ width: plan.width, height: plan.height, transform: `scale(${scale})`, left: (room - plan.width * scale) / 2 }}
          >
            <svg
              viewBox={`0 0 ${plan.width} ${plan.height}`}
              width={plan.width}
              height={plan.height}
              role="img"
              aria-labelledby="run-title run-desc"
            >
              <title id="run-title">{t('how.path')}</title>
              <desc id="run-desc">{t('how.desc', { stops: order.map(key => how.stops[key]?.title ?? key).join(', ') })}</desc>
              {plan.frame && (
                <rect className="frame" x={plan.frame.x} y={plan.frame.y} width={plan.frame.w} height={plan.frame.h} rx="14" />
              )}
              {plan.wires.map(wire => (
                <g
                  key={wire.id}
                  className={`wire ${wire.band ? 'band' : ''} ${wire.dashed ? 'dashed' : ''} ${near(wire) && run === null ? 'near' : ''}`}
                  strokeWidth={wire.width}
                >
                  <path d={wire.path} />
                  <path d={wire.path} pathLength="1" className={`ran ${lit(wire.stage) ? 'on' : ''}`} />
                </g>
              ))}
            </svg>
            {plan.frame && (
              <p className="frame-name" style={{ left: plan.frame.x, width: plan.frame.w, top: plan === full ? 0 : plan.frame.y + 8 }}>
                {t('how.together', { jobs: Math.max(...flow.stages.map(stage => stage.length)) })}
              </p>
            )}
            {plan.boxes.map(box => {
              const stop = how.stops[box.key]
              if (!stop) return null
              return (
                <button
                  key={box.key}
                  type="button"
                  className={`stop ${box.job ? 'job' : ''} ${flow.optional.includes(box.key) ? 'optional' : ''} ${lit(box.stage) ? 'lit' : ''}`}
                  data-stop={box.key}
                  data-testid={`how-stop-${box.key}`}
                  aria-pressed={open === box.key}
                  style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
                  onClick={() => {
                    onOpen(box.key)
                  }}
                  onKeyDown={event => {
                    keys(event, box.key)
                  }}
                >
                  <span className="badge">
                    <Icon name={flow.icons[box.key] ?? 'cube'} />
                  </span>
                  <span className="name">{stop.title}</span>
                  <span className="sub">{t(`how.sub.${box.key}`, { n: site.learners })}</span>
                  {box.job && (
                    <>
                      <span className="gives">{t('marks.n', { n: marks[box.key] ?? 0 })}</span>
                      {stop.minutes && (
                        <span className="clock">
                          <i style={{ '--share': stop.minutes / longest }} />
                          <small>{t('minutes', { n: stop.minutes })}</small>
                        </span>
                      )}
                    </>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
      <p className="flow-key">
        <span>
          <i className="thick" />
          {t('how.key.band')}
        </span>
        <span>
          <i className="bar" />
          {t('how.key.clock')}
        </span>
        <span>
          <i className="dash" />
          {t('how.key.dashed')}
        </span>
      </p>
      <span className="sr" role="status">
        {digits(run === null ? '' : (how.stops[flow.stages[run]?.[0] ?? '']?.title ?? ''))}
      </span>
    </section>
  )
}
