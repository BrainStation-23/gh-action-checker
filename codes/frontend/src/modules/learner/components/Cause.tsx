// Why a mark was lost, in plain words: what was run, what came out of it, and what to do next.
import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { Gloss } from '@/components/ui/tip'
import type { Item, Part } from '@/lib/dto'
import { isLost, keyOf, type Worth } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

/** Tools that decide a part alone, inside an item that several tools decide. */
const OWN = ['complexity', 'duplication', 'codeql', 'trivy', 'semgrep'] as const
const ownTool = (part: Part) => OWN.find(tool => keyOf(part).startsWith(tool))
/** The tool of a part, unless the whole item is that tool's: then the item has said it. */
const besideItem = (part: Part, item: Item) => {
  const tool = ownTool(part)
  return tool === item.key ? undefined : tool
}

type Row = readonly [key: string, says: ReactNode]
function Rows({ rows }: { rows: readonly Row[] }) {
  const { translate } = useWords()
  return (
    <dl className="cause">
      {rows.map(([key, says]) => (
        <div key={key}>
          <dt>{translate(key)}</dt>
          <dd>{says}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The whole item: said once, so its parts only have to say what they found. */
export function ItemCause({ item, parts, found }: { item: Item; parts: readonly Worth[]; found: string }) {
  const { translate, has } = useWords()
  const [run, todo] = [`cause.${item.key}.run`, `cause.${item.key}.do`]
  if (!has(run)) return <p className="says">{found}</p>
  /* a part with a tool of its own says itself what to do, and a fault of the checker is nobody's work */
  const isOpen = parts.some(part => isLost(part) && !besideItem(part, item) && part.status !== 'missing')
  return (
    <Rows
      rows={[
        ['cause.run', <Gloss key="run">{translate(run)}</Gloss>],
        ['cause.found', found],
        ...(isOpen && has(todo) ? [['cause.do', <Gloss key="do">{translate(todo)}</Gloss>] as const] : []),
      ]}
    />
  )
}

interface PartCauseProps {
  item: Item
  part: Part
  /** the page of the last check, where its log is */
  log: string
  /** what the check wrote, drawn; nothing when it wrote nothing */
  children: ReactNode
}
export function PartCause({ item, part, log, children }: PartCauseProps) {
  const { translate } = useWords()
  const tool = besideItem(part, item)
  const failed = part.status !== 'pass' && part.status !== 'na'
  const isSilent = failed && !part.detail
  /* the check itself stopped: nothing the learner has to mend */
  const stopped = part.status === 'missing'
  const found = (
    <>
      {children}
      {isSilent && <p>{translate('cause.none')}</p>}
      {stopped && (
        <p className="with-icon cause-note">
          <Icon name="info" />
          {translate('cause.checker')}
        </p>
      )}
      {failed && (isSilent || stopped) && log.startsWith('https://') && (
        <Link className="with-icon open-code" href={log}>
          <Icon name="terminal" />
          {translate('cause.log')}
        </Link>
      )}
    </>
  )
  if (!tool) return found
  return (
    <Rows
      rows={[
        ['cause.run', translate(`cause.${tool}.run`)],
        ['cause.found', found],
        ...(failed && !stopped ? [['cause.do', translate(`cause.${tool}.do`)] as const] : []),
      ]}
    />
  )
}
