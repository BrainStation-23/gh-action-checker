// Lines of the repo that hold what was typed, under the file names that match it.
import { useEffect, useState } from 'react'
import { Icon } from '@/components/ui/icon'
import type { CodeFound, DeepLook } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

const [LEAST, WAIT_MS] = [2, 260]

export function CodeLines({
  deep,
  reference,
  find,
  to,
}: {
  deep: DeepLook
  reference: string
  find: string
  to: (path: string, line: number) => string
}) {
  const { translate, digits } = useWords()
  const [found, setFound] = useState<{ find: string; answer: CodeFound | null }>({ find: '', answer: null })
  useEffect(() => {
    if (find.length < LEAST) return undefined
    let live = true
    const timer = window.setTimeout(() => {
      deep.search(reference, find).then(
        answer => {
          if (live) setFound({ find, answer })
        },
        () => {
          if (live) setFound({ find, answer: null })
        },
      )
    }, WAIT_MS)
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [deep, reference, find])
  if (find.length < LEAST) return null
  const lines = found.answer?.lines ?? []
  return (
    <section className="code-lines" aria-busy={found.find !== find}>
      <h3>
        <Icon name="code" />
        {translate('code.lines')}
        {found.answer && <small>{digits(lines.length) + (found.answer.cut ? '+' : '')}</small>}
      </h3>
      {found.find === find && !lines.length && <p className="note">{translate('code.lines.none')}</p>}
      <ul className="found">
        {lines.map(([path, line, text]) => (
          <li key={`${path}:${line}`}>
            <Link href={to(path, line)}>
              <code>{text.trim()}</code>
              <small>
                {path}:{digits(line)}
              </small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
