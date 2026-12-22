// One of the repo's Markdown files in the site's own look, with its sections on the side and a way back.
import '@/styles/read.css'
import { use, useEffect, useMemo, useRef, useState } from 'react'
import { askDoc } from '@/lib/api'
import { Markdown, pathFrom } from '@/lib/markdown'
import { Link, useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { useTitle } from '@/lib/dom'

const ORIGINS: Record<string, [string, string]> = {
  guide: ['/guide', 'read.guide'],
  paper: ['/paper', 'read.paper'],
  how: ['/how', 'read.how'],
}

function Contents({ heads }: { heads: { id: string; text: string }[] }) {
  const { t } = useWords()
  const [now, setNow] = useState(heads[0]?.id)
  useEffect(() => {
    const seen = new IntersectionObserver(
      entries => {
        const top = entries.find(entry => entry.isIntersecting)
        if (top) setNow(top.target.id)
      },
      { rootMargin: '-80px 0px -70% 0px' },
    )
    for (const head of heads) {
      const node = document.getElementById(head.id)
      if (node) seen.observe(node)
    }
    return () => {
      seen.disconnect()
    }
  }, [heads])
  return (
    <nav className="toc" aria-label={t('onpage')}>
      <h2>{t('onpage')}</h2>
      {heads.map(head => (
        <a key={head.id} href={`#${head.id}`} aria-current={head.id === now ? 'true' : undefined} data-testid="read-toc-link">
          {head.text}
        </a>
      ))}
    </nav>
  )
}

export default function Read({ id: name = '' }: { id?: string }) {
  const { t, lang, site } = useWords()
  const repo = `https://github.com/${site.repo}/blob/main/`
  const { query } = useRoute()
  const doc = use(askDoc(name, lang))
  const article = useRef<HTMLElement>(null)
  const [heads, setHeads] = useState<{ id: string; text: string }[]>([])
  const from = query.get('from') ?? ''
  const [back, label] = ORIGINS[from] ?? ['/', 'read.results']
  const title = /^#\s+(.+)$/m.exec(doc?.text ?? '')?.[1] ?? name
  useTitle(title.includes(t('app')) ? title : `${title} · ${t('app')}`)
  useEffect(() => {
    setHeads([...(article.current?.querySelectorAll('h2') ?? [])].map(head => ({ id: head.id, text: head.textContent })))
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
  }, [doc])
  const body = useMemo(
    () =>
      doc && (
        <Markdown
          text={doc.text}
          resolve={url => {
            if (url.startsWith('#') || /^https?:/i.test(url)) return url
            if (/^[a-z][\w+.-]*:/i.test(url)) return null
            const path = pathFrom(doc.path, url)
            const key = doc.docs[path]
            const hash = url.includes('#') ? `#${url.split('#')[1] ?? ''}` : ''
            return key ? `/docs/${key}${from ? `?from=${from}` : ''}${hash}` : repo + path
          }}
        />
      ),
    [doc, from, repo],
  )
  if (!doc)
    return (
      <main className="wrap" id="page">
        <Empty icon="map" title={t('missing.title')}>
          <p>{t('missing.text')}</p>
        </Empty>
      </main>
    )
  return (
    <main className="wrap" id="page">
      <div className="read-bar">
        <Link className="btn plain" href={back} data-testid="read-back">
          <Icon name="prev" />
          <span>{t(label)}</span>
        </Link>
        <Link className="with-icon" href={repo + doc.path} data-testid="read-source">
          <Icon name="file" />
          {doc.path}
        </Link>
      </div>
      <div className="read-grid">
        <article ref={article}>{body}</article>
        {heads.length > 1 && <Contents heads={heads} />}
      </div>
    </main>
  )
}
