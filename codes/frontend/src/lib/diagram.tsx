// A Mermaid block drawn without the Mermaid library: a straight chain becomes a row of steps, anything else a
// numbered list of its links. The source stays one click away.
import { groupBy } from '@/lib/group'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'

const KINDS: Record<string, string> = {
  flowchart: 'flow',
  graph: 'flow',
  sequenceDiagram: 'messages',
  stateDiagram: 'states',
  'stateDiagram-v2': 'states',
  erDiagram: 'data',
}
const SKIP =
  /^\s*(%%|subgraph\b|end\b|classDef\b|class\b|style\b|linkStyle\b|direction\b|click\b|autonumber\b|note\b|loop\b|alt\b|else\b|opt\b|par\b|and\b|rect\b|activate\b|deactivate\b)/
const ARROW = /\s*(?:<?[-=.]{2,}[>ox]?|[-=]{2,}[>ox])(?:\|([^|]*)\|)?\s*/
const NODE =
  /^([\w.$-]+)\s*(?:\(\[(.+?)\]\)|\[\[(.+?)\]\]|\[\((.+?)\)\]|\(\((.+?)\)\)|\[\/(.+?)\/\]|\[(.+?)\]|\((.+?)\)|\{\{(.+?)\}\}|\{(.+?)\}|>(.+?)\])?/

interface Edge {
  from: string
  to: string
  label: string
  back?: boolean
}
interface Graph {
  names: Map<string, string>
  edges: Edge[]
}

function clean(label: string | undefined): string {
  return (label ?? '')
    .replace(/^"|"$/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function flow(lines: string[]): Graph {
  const names = new Map<string, string>()
  const edges: Edge[] = []
  const node = (token: string) => {
    const match = NODE.exec(token.trim().replace(/:::\w+$/, ''))
    if (!match) return null
    const label = match.slice(2).find(Boolean)
    if (label !== undefined || !names.has(match[1] ?? '')) names.set(match[1] ?? '', clean(label ?? match[1] ?? ''))
    return match[1] ?? ''
  }
  for (const raw of lines) {
    const line = raw.replace(/--\s+([^->|]+?)\s+-->/g, '-->|$1|')
    const parts = line.split(new RegExp(ARROW.source))
    const groups: { ids: string[]; label: string }[] = []
    for (let index = 0; index < parts.length; index += 2)
      groups.push({
        ids: (parts[index] ?? '')
          .split('&')
          .map(node)
          .filter(id => id !== null),
        label: clean(parts[index + 1]),
      })
    groups.forEach((group, index) => {
      const next = groups[index + 1]
      if (!next) return
      for (const from of group.ids) for (const to of next.ids) edges.push({ from, to, label: group.label })
    })
  }
  return { names, edges }
}

function sequence(lines: string[]): Graph {
  const names = new Map<string, string>()
  const edges: Edge[] = []
  for (const line of lines) {
    const actor = /^\s*(?:participant|actor)\s+(\S+)(?:\s+as\s+(.+))?$/.exec(line)
    if (actor) {
      names.set(actor[1] ?? '', clean(actor[2] ?? actor[1]))
      continue
    }
    const message = /^\s*([^\s-]+)\s*(-{1,2}>>|-{1,2}>|-{1,2}x|-{1,2}\))\s*[+-]?([^\s:]+)\s*:\s*(.*)$/.exec(line)
    if (!message) continue
    for (const id of [message[1] ?? '', message[3] ?? '']) if (!names.has(id)) names.set(id, id)
    edges.push({ from: message[1] ?? '', to: message[3] ?? '', label: clean(message[4] ?? ''), back: (message[2] ?? '').startsWith('--') })
  }
  return { names, edges }
}

function states(lines: string[]): Graph {
  const names = new Map([['[*]', 'Start']])
  const edges: Edge[] = []
  for (const line of lines) {
    const alias = /^\s*state\s+"(.+?)"\s+as\s+(\S+)/.exec(line)
    if (alias) {
      const [, label = '', id = ''] = alias
      names.set(id, clean(label))
      continue
    }
    const move = /^\s*(\S+)\s*-->\s*(\S+)\s*(?::\s*(.*))?$/.exec(line)
    if (!move) continue
    const [, from = '', into = '', label = ''] = move
    const isEnd = into === '[*]'
    const to = isEnd ? '[*]end' : into
    names.set(from, names.get(from) ?? from)
    names.set(to, names.get(to) ?? (isEnd ? 'End' : to))
    edges.push({ from, to, label: clean(label) })
  }
  return { names, edges }
}

function relations(lines: string[]): Graph {
  const names = new Map<string, string>()
  const edges: Edge[] = []
  for (const line of lines) {
    const link = /^\s*([\w-]+)\s+[|}o][|o]?(?:--|\.\.)[|o]?[|{o]\s+([\w-]+)\s*:\s*(.*)$/.exec(line)
    if (!link) continue
    const [, from = '', to = '', label = ''] = link
    for (const id of [from, to]) if (!names.has(id)) names.set(id, id.replace(/_/g, ' ').toLowerCase())
    edges.push({ from, to, label: clean(label) })
  }
  return { names, edges }
}

function chainOf({ names, edges }: Graph): string[] | null {
  if (edges.length < 2 || edges.length !== names.size - 1) return null
  const next = new Map(edges.map(edge => [edge.from, edge]))
  if (next.size !== edges.length || new Set(edges.map(edge => edge.to)).size !== edges.length) return null
  const first = [...names.keys()].find(id => !edges.some(edge => edge.to === id))
  const order: string[] = []
  for (let current = first; current !== undefined && order.length < names.size; current = next.get(current)?.to) order.push(current)
  return order.length === names.size ? order : null
}

/* Links of a flow, state or data model grouped by where they start, in the order they first appear. */
function grouped(edges: Edge[]): [string, Edge[]][] {
  return [...groupBy(edges, edge => edge.from)]
}

const Node = ({ text, label }: { text: string; label?: string }) => (
  <span className="node">
    {text}
    {label && <small> · {label}</small>}
  </span>
)

export function Diagram({ code }: { code: string }) {
  const { translate } = useWords()
  const lines = code.split('\n').filter(line => line.trim())
  const kind = (lines.shift() ?? '').trim().split(/\s+/)[0] ?? ''
  const body = lines.filter(line => !SKIP.test(line) && !/^\s*[\w-]+\s*\{\s*$|^\s*\}\s*$|^\s+\w+\s+\w+(\s+(PK|FK|UK))*\s*$/.test(line))
  const parsers: Record<string, (body: string[]) => Graph> = {
    sequenceDiagram: sequence,
    stateDiagram: states,
    'stateDiagram-v2': states,
    erDiagram: relations,
  }
  const graph = (parsers[kind] ?? flow)(body)
  const chain = kind in parsers ? null : chainOf(graph)
  const name = (id: string) => graph.names.get(id) ?? id
  return (
    <figure className="md-diagram">
      <figcaption>
        <Icon name="diagram" />
        {translate(`diagram.${KINDS[kind] ?? 'flow'}`)}
      </figcaption>
      {chain ? (
        <ol className="md-flow">
          {chain.map(id => (
            <li key={id}>
              <Node text={name(id)} />
            </li>
          ))}
        </ol>
      ) : kind === 'sequenceDiagram' ? (
        <ol className="md-links">
          {graph.edges.map((edge, index) => (
            <li key={index} className={edge.back ? 'back' : ''}>
              <Node text={name(edge.from)} />
              <Icon name="next" />
              <Node text={name(edge.to)} />
              {edge.label && <span>{edge.label}</span>}
            </li>
          ))}
        </ol>
      ) : (
        <ol className="md-links">
          {grouped(graph.edges).map(([from, edges]) => (
            <li key={from}>
              <Node text={name(from)} />
              <Icon name="next" />
              <span className="targets">
                {edges.map((edge, index) => (
                  <Node key={index} text={name(edge.to)} label={edge.label} />
                ))}
              </span>
            </li>
          ))}
        </ol>
      )}
      <details>
        <summary>
          <Icon name="code" />
          {translate('diagram.source')}
          <Icon name="next" />
        </summary>
        <pre>
          <code>{code}</code>
        </pre>
      </details>
    </figure>
  )
}
