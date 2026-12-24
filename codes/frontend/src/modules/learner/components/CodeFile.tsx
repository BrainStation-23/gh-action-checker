// One file, drawn in chunks as it is scrolled to.
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { linkTo } from '@/lib/host'
import { kindOf, paintFile } from '@/lib/highlight'
import { Markdown, pathFrom } from '@/lib/markdown'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { CodeShape } from '@/components/shapes/tabs'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Segments, type Choice } from '@/components/ui/segments'
import { BlameView } from '@/modules/learner/components/Blame'
import { bytesOf, FileIcon, Loaded, useAsked, type TabProps } from '@/modules/learner/components/kit'
import type { ToPath } from '@/modules/learner/components/CodeTree'

const CHUNK = 200

const Lines = memo(function Lines({
  text,
  grammar,
  line,
  onLine,
}: {
  text: string
  grammar: string
  line: number
  onLine: (line: number) => void
}) {
  const { translate } = useWords()
  const box = useRef<HTMLDivElement>(null)
  const lines = useMemo(() => paintFile(text, grammar), [text, grammar])
  const [shown, setShown] = useState(() => Math.max(CHUNK * 2, line + CHUNK))
  useEffect(() => {
    if (shown >= lines.length) return
    const timer = window.setTimeout(() => {
      setShown(shown + CHUNK * 3)
    }, 40)
    return () => {
      window.clearTimeout(timer)
    }
  }, [shown, lines])
  // The line an address names is scrolled to, not one picked by a click: that one is in sight.
  const clicked = useRef(0)
  useEffect(() => {
    if (line !== clicked.current) box.current?.querySelector('.here')?.scrollIntoView({ block: 'center' })
  }, [line])
  const pick = (event: MouseEvent<HTMLDivElement>) => {
    const row = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-n]') : null
    if (row && event.clientX - event.currentTarget.getBoundingClientRect().left < 56) {
      clicked.current = Number(row.dataset.n)
      onLine(clicked.current)
    }
  }
  const chunks = Array.from(
    { length: Math.ceil(Math.min(Math.max(shown, line + CHUNK), lines.length) / CHUNK) },
    (_, index) => index * CHUNK,
  )
  return (
    <div className="code" ref={box} tabIndex={0} role="region" aria-label={translate('tab.code')} onClick={pick}>
      {chunks.map(from => (
        <div key={from} className="chunk" {...measured({ rows: Math.min(CHUNK, lines.length - from) })}>
          {lines.slice(from, from + CHUNK).map((pieces, index) => (
            <div key={index} data-n={from + index + 1} className={from + index + 1 === line ? 'ln here' : 'ln'}>
              {pieces.length
                ? pieces.map(([kind, part], index) =>
                    kind ? (
                      <span key={index} className={`x-${kind}`}>
                        {part}
                      </span>
                    ) : (
                      part
                    ),
                  )
                : '\n'}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
})

interface FileProps extends TabProps {
  reference: string
  path: string
  size: number
  to: ToPath
}

export function File({ learner, host, reference, path, size, to, param, href, go }: FileProps) {
  const { translate, num, site } = useWords()
  const kind = kindOf(path)
  const line = Number(param('line')) || 0
  const [view, setView] = useState<'page' | 'code' | 'blame'>(line ? 'code' : 'page')
  const [lastLine, setLastLine] = useState(line)
  if (line !== lastLine) {
    setLastLine(line)
    if (line && view === 'page') setView('code')
  }
  const large = size > site.learner.maxFileKb * 1024
  const asked = useAsked(`${reference}:${path}`, () => (kind.image || large ? Promise.resolve('') : host.text(reference, path)))
  const page = linkTo(site.host, 'file', learner.repo, reference, path)
  const plain = (text: string) => (
    <p className="none">
      {text} <Link href={page}>{translate('gh.open')}</Link>
    </p>
  )
  const isPage = kind.title === 'Markdown'
  const isText = !kind.image && !large
  const views: Choice<'page' | 'code' | 'blame'>[] = [
    ...(isPage ? [{ value: 'page' as const, label: translate('code.page'), icon: 'book' }] : []),
    ...(isText ? [{ value: 'code' as const, label: translate('tab.code'), icon: 'code' }] : []),
    ...(isText && host.deep ? [{ value: 'blame' as const, label: translate('code.blame'), icon: 'user' }] : []),
  ]
  const body = (text: string | null) => {
    if (kind.image) return <img className="picture" src={host.raw(reference, path)} alt={path} referrerPolicy="no-referrer" />
    if (large) return plain(translate('code.large', { size: bytesOf(size, num) }))
    if (text === null) return plain(translate('code.binary'))
    if (!text) return plain(translate('code.empty'))
    if (isPage && view === 'page') return <Markdown text={text} resolve={linksOf(path, to)} />
    if (host.deep && view === 'blame')
      return (
        <BlameView learner={learner} deep={host.deep} reference={reference} path={path} text={text} grammar={kind.grammar} href={href} />
      )
    return (
      <Lines
        text={text}
        grammar={kind.grammar}
        line={line}
        onLine={next => {
          go({ tab: 'code', ref: param('ref'), path, line: String(next) }, true)
        }}
      />
    )
  }
  return (
    <article className="file">
      <header>
        <FileIcon path={path} />
        <div>
          <b>{path.split('/').pop()}</b>
          <small>
            {kind.title}
            {asked.data ? `, ${translate('lines.n', { n: asked.data.split('\n').length })}` : ''}, {bytesOf(size, num)}
          </small>
        </div>
        <div className="right">
          {views.length > 1 && (
            <Segments
              label={translate('code.as')}
              testid="learner-view"
              value={isPage || view !== 'page' ? view : 'code'}
              onPick={setView}
              options={views}
            />
          )}
          {asked.data && <CopyButton text={asked.data} label={translate('code.copy')} />}
          <Link
            className="btn quiet square"
            href={href({ tab: 'commits', path })}
            aria-label={translate('code.history')}
            data-tip={translate('code.history')}
          >
            <Icon name="clock" />
          </Link>
        </div>
      </header>
      <Loaded asked={asked} repo={learner.repo} wait={<CodeShape count={16} />}>
        {body}
      </Loaded>
    </article>
  )
}

export function linksOf(base: string, to: ToPath) {
  return (url: string): string | null => {
    if (url.startsWith('#') || /^https?:/i.test(url)) return url
    return /^[a-z][\w+.-]*:/i.test(url) ? null : to(pathFrom(base, url))
  }
}
