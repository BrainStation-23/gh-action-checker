// The same lines of two repos side by side, each under its own path, with the number of its first line and the day the file
// came into the repo.
import { use } from 'react'
import { CodeLines } from '@/components/ui/code-lines'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { askBeside } from '@/lib/api'
import type { SameFile, SameLines } from '@/lib/dto'
import { kindOf } from '@/lib/highlight'
import { measured } from '@/lib/measured'
import { nameParts } from '@/lib/results'
import { Link, withQuery } from '@/lib/router'
import { useWords } from '@/lib/words'

interface BesideProps {
  one: string
  other: string
  names: readonly string[]
}

function Lines({ block, paths }: { block: SameLines; paths: readonly string[] }) {
  const { translate } = useWords()
  const left = block.lines - Math.max(...block.text.map(lines => lines.length))
  return (
    <div className="beside-block">
      {block.text.map((lines, place) => (
        <pre
          key={place}
          className="code beside-code"
          tabIndex={0}
          aria-label={paths[place]}
          {...measured({ from: (block.at[place] ?? 1) - 1 })}
        >
          <CodeLines text={lines.join('\n')} grammar={kindOf(paths[place] ?? '').grammar} />
        </pre>
      ))}
      {left > 0 && <p className="beside-more">{translate('alike.cut', { n: left })}</p>}
    </div>
  )
}

function File({ file, learners, names }: { file: SameFile; learners: readonly string[]; names: readonly string[] }) {
  const { translate, date } = useWords()
  return (
    <article className="beside-file">
      <header>
        {file.paths.map((path, place) => (
          <p key={place}>
            <b data-tells="person">{nameParts(names[place] ?? '').name}</b>
            <Link
              href={withQuery(`/learner/${learners[place] ?? ''}`, new URLSearchParams(), {
                tab: 'code',
                path,
                line: String(file.blocks[0]?.at[place] ?? 1),
              })}
              data-tip={path}
            >
              <code>{path}</code>
            </Link>
            {file.since[place] && (
              <small data-tip={translate('alike.since.text')} data-tells="date">
                {translate('alike.since', { date: date(file.since[place].slice(0, 10), 'dated') })}
              </small>
            )}
          </p>
        ))}
      </header>
      {file.blocks.map(block => (
        <Lines key={block.at.join('/')} block={block} paths={file.paths} />
      ))}
      {file.more > 0 && <p className="beside-more">{translate('alike.more.blocks', { n: file.more })}</p>}
    </article>
  )
}

export function Beside({ one, other, names }: BesideProps) {
  const { translate } = useWords()
  const found = use(askBeside(one, other))
  if (!found?.files.length) return <Empty icon="files" title={translate('alike.none')} />
  return (
    <div className="beside" data-own="">
      {found.files.map(file => (
        <File key={file.paths.join('/')} file={file} learners={[one, other]} names={names} />
      ))}
      {found.more > 0 && (
        <p className="beside-more">
          <Icon name="files" />
          {translate('alike.more.files', { n: found.more })}
        </p>
      )}
    </div>
  )
}
