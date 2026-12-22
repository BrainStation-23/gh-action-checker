// One file, drawn in chunks as it is scrolled to.
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { pageUrl, rawUrl } from '@/lib/github'
import { kindOf, paintText } from '@/lib/highlight'
import { Markdown, pathFrom } from '@/lib/markdown'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { bytesOf, FileIcon, Loaded, useAsked, Wait, type TabProps } from '@/modules/learner/components/kit'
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
  const { t } = useWords()
  const box = useRef<HTMLDivElement>(null)
  const lines = useMemo(() => paintText(text.replace(/\r\n?/g, '\n').replace(/\n$/, ''), grammar), [text, grammar])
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
  // Only the line the address came with is scrolled to, not one picked by a click.
  useEffect(() => {
    box.current?.querySelector('.here')?.scrollIntoView({ block: 'center' })
  }, [])
  const pick = (event: MouseEvent<HTMLDivElement>) => {
    const row = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-n]') : null
    if (row && event.clientX - event.currentTarget.getBoundingClientRect().left < 56) onLine(Number(row.dataset.n))
  }
  const chunks = Array.from({ length: Math.ceil(Math.min(shown, lines.length) / CHUNK) }, (_, at) => at * CHUNK)
  return (
    <div className="code" ref={box} tabIndex={0} role="region" aria-label={t('tab.code')} onClick={pick}>
      {chunks.map(from => (
        <div key={from} className="chunk" style={{ '--rows': Math.min(CHUNK, lines.length - from) }}>
          {lines.slice(from, from + CHUNK).map((pieces, at) => (
            <div key={at} data-n={from + at + 1} className={from + at + 1 === line ? 'ln here' : 'ln'}>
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

export function File({ learner, github, reference, path, size, to, at, href, go }: FileProps) {
  const { t, num, site } = useWords()
  const kind = kindOf(path)
  const line = Number(at('line')) || 0
  const [view, setView] = useState(line ? 'code' : 'page')
  const large = size > site.learner.maxFileKb * 1024
  const asked = useAsked(`${reference}:${path}`, () => (kind.image || large ? Promise.resolve('') : github.text(reference, path)))
  const page = pageUrl(learner.repo, 'blob', reference, path)
  const plain = (text: string) => (
    <p className="none">
      {text} <Link href={page}>{t('gh.open')}</Link>
    </p>
  )
  const isPage = kind.title === 'Markdown'
  const body = (text: string | null) => {
    if (kind.image) return <img className="picture" src={rawUrl(learner.repo, reference, path)} alt={path} referrerPolicy="no-referrer" />
    if (large) return plain(t('code.large', { size: bytesOf(size, num) }))
    if (text === null) return plain(t('code.binary'))
    if (!text) return plain(t('code.empty'))
    if (isPage && view === 'page') return <Markdown text={text} resolve={linksOf(path, to)} />
    return (
      <Lines
        text={text}
        grammar={kind.grammar}
        line={line}
        onLine={next => {
          go({ tab: 'code', ref: at('ref'), path, line: String(next) }, true)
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
            {asked.data ? `, ${t('lines.n', { n: asked.data.split('\n').length })}` : ''}, {bytesOf(size, num)}
          </small>
        </div>
        <div className="right">
          {isPage && (
            <Segments
              label={t('code.as')}
              testid="learner-md"
              value={view}
              onPick={setView}
              options={[
                { value: 'page', label: t('code.page') },
                { value: 'code', label: t('tab.code') },
              ]}
            />
          )}
          {asked.data && <CopyButton text={asked.data} label={t('code.copy')} />}
          <Link
            className="btn quiet square"
            href={href({ tab: 'commits', path })}
            aria-label={t('code.history')}
            data-tip={t('code.history')}
          >
            <Icon name="clock" />
          </Link>
          <Link className="btn quiet square" href={page} aria-label={t('gh.open')} data-tip={t('gh.open')}>
            <Icon name="out" />
          </Link>
        </div>
      </header>
      <Loaded asked={asked} repo={learner.repo} wait={<Wait lines rows={14} />}>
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
