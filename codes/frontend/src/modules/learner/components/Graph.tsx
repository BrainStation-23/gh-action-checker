// Every branch as a line of its own: where it left, what it holds, where it came back.
import { useMemo } from 'react'
import { CommitsShape } from '@/components/shapes/tabs'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import type { DeepLook, GraphCommit } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Ago, isMarked, Loaded, MarkedFlag, useAsked, type TabProps } from '@/modules/learner/components/kit'
import { measured } from '@/lib/measured'

const ROW = 46
const LANE = 18
const LEFT = 14
const HUES = 6
const hueOf = (lane: number) => `hue-chart-${(lane % HUES) + 1}`

interface Placed {
  commit: GraphCommit
  lane: number
}
interface Edge {
  key: string
  path: string
  lane: number
}

/** Gives each commit a lane: a line keeps its lane until it ends, and a new one takes the first that is free. */
function layOut(commits: readonly GraphCommit[]): { placed: Placed[]; edges: Edge[]; lanes: number } {
  const waiting: (string | null)[] = []
  const placed: Placed[] = []
  const free = () => {
    const found = waiting.indexOf(null)
    return found < 0 ? waiting.length : found
  }
  for (const commit of commits) {
    const expected = waiting.indexOf(commit.sha)
    const lane = expected < 0 ? free() : expected
    waiting.forEach((sha, index) => {
      if (sha === commit.sha) waiting[index] = null
    })
    placed.push({ commit, lane })
    const [first, ...others] = commit.parents
    waiting[lane] = first && !waiting.includes(first) ? first : (waiting[lane] ?? null)
    for (const parent of others) if (!waiting.includes(parent)) waiting[free()] = parent
  }
  const rowOf = new Map(placed.map(({ commit }, index) => [commit.sha, index]))
  const x = (lane: number) => LEFT + lane * LANE
  const y = (row: number) => row * ROW + ROW / 2
  const edges = placed.flatMap(({ commit, lane }, row) =>
    commit.parents.map((parent, order): Edge => {
      const to = rowOf.get(parent)
      const end = to === undefined ? commits.length : to
      const toLane = placed[to ?? -1]?.lane ?? lane
      const [x1, y1, x2, y2] = [x(lane), y(row), x(toLane), y(end)]
      const bend = Math.min(ROW, y2 - y1)
      const turns = order
        ? `C${x1} ${y1 + bend * 0.7} ${x2} ${y1 + bend * 0.3} ${x2} ${y1 + bend}V${y2}`
        : `V${y2 - bend}C${x1} ${y2 - bend * 0.3} ${x2} ${y2 - bend * 0.7} ${x2} ${y2}`
      return { key: `${commit.sha}${parent}`, lane: order ? toLane : lane, path: `M${x1} ${y1}${x1 === x2 ? `V${y2}` : turns}` }
    }),
  )
  return { placed, edges, lanes: Math.max(1, ...placed.map(one => one.lane + 1)) }
}

const refIcon = (ref: string) => (ref.startsWith('tag:') ? 'tag' : 'branch')

export function Graph({ learner, href, deep }: Pick<TabProps, 'learner' | 'href'> & { deep: DeepLook }) {
  const { translate } = useWords()
  const asked = useAsked('graph', deep.graph)
  const drawing = useMemo(() => layOut(asked.data?.commits ?? []), [asked.data])
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<CommitsShape />}>
      {({ commits, cut }) => {
        if (!commits.length) return <Empty icon="commit" title={translate('commit.none')} />
        const { placed, edges, lanes } = drawing
        const width = LEFT * 2 + (lanes - 1) * LANE
        return (
          <section className="graph" aria-label={translate('graph')}>
            <p className="says">{translate('graph.says')}</p>
            <div className="graph-box" {...measured({ lanes: Math.min(width, 260) })}>
              <div className="graph-lines">
                <svg width={width} height={commits.length * ROW} aria-hidden="true">
                  {edges.map(edge => (
                    <path key={edge.key} d={edge.path} className={hueOf(edge.lane)} />
                  ))}
                  {placed.map(({ commit, lane }, row) => (
                    <circle
                      key={commit.sha}
                      cx={LEFT + lane * LANE}
                      cy={row * ROW + ROW / 2}
                      r={commit.parents.length > 1 ? 4 : 5.5}
                      data-merge={commit.parents.length > 1 || undefined}
                      className={hueOf(lane)}
                    />
                  ))}
                </svg>
              </div>
              <ol>
                {placed.map(({ commit, lane }) => (
                  <li key={commit.sha} className={hueOf(lane)}>
                    <Link href={href({ tab: 'commits', commit: commit.sha })} data-tells="commit">
                      {commit.title}
                    </Link>
                    {commit.refs.map(ref => (
                      <span key={ref} className="chip">
                        <Icon name={refIcon(ref)} />
                        <span data-tells="branch">{ref.replace(/^tag: ?/, '')}</span>
                      </span>
                    ))}
                    {isMarked(learner, commit.sha) && <MarkedFlag />}
                    <small>
                      <span data-tells="person">{commit.name}</span>, <Ago time={commit.at} />
                    </small>
                    <code>{commit.sha.slice(0, 7)}</code>
                  </li>
                ))}
              </ol>
            </div>
            {cut && <p className="note">{translate('graph.cut', { n: commits.length })}</p>}
          </section>
        )
      }}
    </Loaded>
  )
}
