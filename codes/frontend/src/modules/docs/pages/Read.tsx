// One of the repo's Markdown files in the site's own look, with its sections on the side and a way back.
import '@/styles/read.css'
import { use, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Missing } from '@/app/routes'
import { askDoc } from '@/lib/api'
import { linkTo } from '@/lib/host'
import { Markdown, pathFrom } from '@/lib/markdown'
import { anchor, Link, useRoute } from '@/lib/router'
import { documentIcon, sectionIcon } from '@/lib/signs'
import { titleOf } from '@/lib/title'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Quiet, Safe } from '@/components/ui/safe'
import { useTitle } from '@/lib/dom'

const ORIGINS: Record<string, [string, string]> = {
  guide: ['/guide', 'read.guide'],
  paper: ['/paper', 'read.paper'],
  how: ['/how', 'read.how'],
}

function Contents({ heads }: { heads: { id: string; text: string }[] }) {
  const { translate } = useWords()
  const [now, setNow] = useState(heads[0]?.id)
  useEffect(() => {
    /* the band reaches from far above the window to its upper third: a jump past a heading counts too */
    const above = new Set<string>()
    const seen = new IntersectionObserver(
      entries => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) above.add(target.id)
          else above.delete(target.id)
        }
        setNow((heads.findLast(head => above.has(head.id)) ?? heads[0])?.id)
      },
      { rootMargin: '99999px 0px -70% 0px' },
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
    <nav className="toc" aria-label={translate('onpage')}>
      <h2>
        <Icon name="list" />
        {translate('onpage')}
      </h2>
      {heads.map(head => (
        <a key={head.id} href={`#${head.id}`} aria-current={head.id === now ? 'true' : undefined} data-testid="read-toc-link">
          <Icon name={sectionIcon(head.text)} />
          <span>{head.text}</span>
        </a>
      ))}
    </nav>
  )
}

export default function Read({ id: name = '' }: { id?: string }) {
  const { translate, lang, site } = useWords()
  const repo = `${linkTo(site.host, 'file', site.repo, 'main')}/`
  const { query } = useRoute()
  const doc = use(askDoc(name, lang))
  const article = useRef<HTMLElement>(null)
  const [heads, setHeads] = useState<{ id: string; text: string }[]>([])
  const from = query.get('from') ?? ''
  const [back, label] = ORIGINS[from] ?? ['/results', 'read.results']
  const title = titleOf(doc?.text ?? '', name)
  useTitle(title.includes(translate('app')) ? title : `${title} · ${translate('app')}`)
  /* before the first picture, so the list never pushes the text down */
  useLayoutEffect(() => {
    setHeads([...(article.current?.querySelectorAll('h2') ?? [])].map(head => ({ id: head.id, text: head.textContent })))
  }, [doc])
  /* only when it is opened: the same document read again leaves the reader where they are */
  useLayoutEffect(() => {
    if (location.hash) document.getElementById(anchor())?.scrollIntoView()
  }, [name])
  const body = useMemo(
    () =>
      doc && (
        <Markdown
          text={doc.text}
          signOf={(text, depth) => (depth === 1 ? documentIcon(doc.path) : sectionIcon(text))}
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
  if (!doc) return <Missing />
  return (
    <main className="wrap" id="page">
      <div className="read-bar">
        <Link className="btn plain" href={back} data-testid="read-back">
          <Icon name="prev" />
          <span>{translate(label)}</span>
        </Link>
        <Link className="with-icon" href={repo + doc.path} data-testid="read-source">
          <Icon name={documentIcon(doc.path)} />
          {doc.path}
        </Link>
      </div>
      <div className="read-grid">
        <article ref={article}>
          <Safe id="document" icon={documentIcon(name)} title={title} look="part">
            {body}
          </Safe>
        </article>
        <Quiet id="contents">{heads.length > 1 && <Contents heads={heads} />}</Quiet>
      </div>
    </main>
  )
}
