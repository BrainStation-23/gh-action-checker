// The guide for learners, one section at a time: the stories, the path, how it is marked, and what to do.
import '@/styles/guide.css'
import { use, useEffect, useState } from 'react'
import { ask } from '@/lib/api'
import { lineOf, marking } from '@/lib/files/paper'
import { toneOf } from '@/lib/results'
import { Link } from '@/lib/router'
import type { Guide as GuideData, GuideLink, GuideModule, Line, PathStep, RuleKey, Story } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { calm, useTitle } from '@/lib/dom'
import { Band } from '@/components/ui/band'
import { Icon } from '@/components/ui/icon'
import { guarded, Safe } from '@/components/ui/safe'
import { Gloss } from '@/components/ui/tip'
import { ModuleName } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { useModule } from '@/lib/module'
import { PageSign } from '@/components/ui/page-head'

const PAGES: Record<string, string> = {
  'paper.html': '/paper',
  'how-it-works.html': '/how',
  'index.html': '/results',
  'guide.html': '/guide',
  'learner.html': '/learner',
}
function hrefOf({ href = '' }: GuideLink): string {
  if (/^[a-z]+:/i.test(href)) return href
  const [page = '', query = ''] = href.split('?')
  return page === 'read.html' ? `/docs/${new URLSearchParams(query).get('doc') ?? ''}?from=guide` : (PAGES[page] ?? href)
}

const Rule = ({ line }: { line: Line }) => (
  <span>
    <Gloss>{line.text}</Gloss>
    {line.example && (
      <small>
        <Gloss>{line.example}</Gloss>
      </small>
    )}
  </span>
)

function PathCard({ steps }: { steps: PathStep[] }) {
  const { digits } = useWords()
  return (
    <ol className="path">
      {steps.map((step, at) => (
        <li key={step.title} className={step.focal ? 'focal' : ''}>
          <span className="disc">
            <Icon name={step.icon ?? 's-pass'} />
          </span>
          <b>
            {digits(at + 1)}. {step.title}
          </b>
          <p>{step.text}</p>
        </li>
      ))}
    </ol>
  )
}
const Path = guarded({ id: 'path-steps', icon: 'route', title: 'guide.path', look: 'line' }, PathCard)

function StorySlide({ story, at, module }: { story: Story; at: number; module: string }) {
  const { t } = useWords()
  const done = (story.needs ?? story.done ?? []).map(lineOf)
  const decide = (story.decide ?? []).map(lineOf)
  return (
    <section className="slide story" id={`story-${at + 1}`} aria-labelledby={`story-${at + 1}-title`}>
      <div>
        <h2 id={`story-${at + 1}-title`}>
          <Icon name="folder" />
          {story.title}
        </h2>
        {story.who && (
          <p className="with-icon who">
            <Icon name="people" />
            {story.who}
          </p>
        )}
        {story.problem && <p className="problem">{story.problem}</p>}
        <p className="row">
          {story.brief && (
            <Link className="btn solid" href={`/docs/${story.brief}?from=guide`} data-testid={`guide-brief-${at + 1}`}>
              <Icon name="file" />
              <span>{t('spec.read')}</span>
            </Link>
          )}
          {story.needs && (
            <Link className="btn plain" href={`/paper?module=${module}`} data-testid={`guide-paper-${at + 1}`}>
              <Icon name="paper" />
              <span>{t('guide.paper')}</span>
            </Link>
          )}
        </p>
      </div>
      <div className="needs">
        {done.length > 0 && (
          <>
            <h3>
              <Icon name="passed" />
              {t('guide.done')}
            </h3>
            <ul className="ticks">
              {done.map(line => (
                <li key={line.text}>
                  <Icon name="s-pass" className="st pass" />
                  <span>
                    <Gloss>{line.text}</Gloss>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {decide.length > 0 && (
        <div className="yours">
          <h3>
            <Icon name="bulb" />
            {t('guide.yours')}
          </h3>
          <ul className="ticks">
            {decide.map(line => (
              <li key={line.text}>
                <Icon name="fork" />
                <Rule line={line} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function MarkLayersCard({ module }: { module: GuideModule }) {
  const words = useWords()
  const { t, num } = words
  const { rule, kinds } = marking(module.scoring, words)
  return (
    <section className="slide" id="marks">
      <h2>
        <Icon name="medal" />
        {t('guide.marks')}
      </h2>
      <p className="lede">
        {rule} {t('guide.marks.text')}
      </p>
      <div className="layers">
        {kinds.map(({ key, category, items }) => {
          const total = items.reduce((sum, item) => sum + item.marks, 0)
          return (
            <div key={key} className={toneOf(category.tone)}>
              <p>
                <b>{category.title}</b>
                <small>{category.note}</small>
              </p>
              {items.length ? (
                <div className="layer">
                  {items.map(item => (
                    <span key={item.key} style={{ flexGrow: item.marks }} data-tip={`${item.title}: ${t('marks.n', { n: item.marks })}`}>
                      <b>{item.title}</b>
                      <small>{num(item.marks)}</small>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="note">{t('guide.marks.none')}</p>
              )}
              <strong>{total ? t('marks.n', { n: total }) : '–'}</strong>
            </div>
          )
        })}
      </div>
      <p className="band-line">
        {t('guide.bands')}{' '}
        {module.scoring.bands.map(band => (
          <Band key={band.title} tone={band.tone}>
            {band.title} {num(band.min)}%+
          </Band>
        ))}
      </p>
    </section>
  )
}
const MarkLayers = guarded({ id: 'marks', icon: 'medal', title: 'guide.marks', look: 'part' }, MarkLayersCard)

function RuleListCard({ guide, module, parts }: { guide: GuideData; module: GuideModule; parts: [RuleKey, string][] }) {
  const { t } = useWords()
  return (
    <ul className="rules">
      {parts.flatMap(([key, tone]) =>
        [...(guide.rules[key] ?? []), ...(module.rules[key] ?? [])].map(lineOf).map(line => (
          <li key={key + line.text}>
            {tone && <em className={`chip ${tone}`}>{t(`rule.${key}`)}</em>}
            <Rule line={line} />
          </li>
        )),
      )}
    </ul>
  )
}
const RuleList = guarded({ id: 'rule-list', icon: 'shield', title: 'guide.rules', look: 'line' }, RuleListCard)

interface Slide {
  id: string
  title: string
}
function Rail({ slides }: { slides: Slide[] }) {
  const { t } = useWords()
  const [now, setNow] = useState(slides[0]?.id)
  const ids = slides.map(slide => slide.id).join(' ')
  useEffect(() => {
    const nodes = ids.split(' ').flatMap(id => document.getElementById(id) ?? [])
    const seen = new IntersectionObserver(
      entries => {
        for (const entry of entries) if (entry.isIntersecting) setNow(entry.target.id)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    for (const node of nodes) seen.observe(node)
    const move = (event: KeyboardEvent) => {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target instanceof Element && event.target.closest("input, select, textarea, [aria-expanded='true'], .menu-box"))
      )
        return
      const by = ['ArrowRight', 'ArrowDown', 'PageDown', 'j'].includes(event.key)
        ? 1
        : ['ArrowLeft', 'ArrowUp', 'PageUp', 'k'].includes(event.key)
          ? -1
          : 0
      if (!by) return
      event.preventDefault()
      const at = nodes.findIndex(node => node.getBoundingClientRect().bottom > 120)
      nodes[Math.min(nodes.length - 1, Math.max(0, at + by))]?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
    }
    document.addEventListener('keydown', move)
    return () => {
      seen.disconnect()
      document.removeEventListener('keydown', move)
    }
  }, [ids])
  return (
    <nav className="rail" aria-label={t('onpage')}>
      {slides.map(slide => (
        <a key={slide.id} href={`#${slide.id}`} aria-current={slide.id === now ? 'true' : undefined}>
          <span>{slide.title}</span>
        </a>
      ))}
    </nav>
  )
}

export default function Guide() {
  const words = useWords()
  const { t, lang } = words
  const guide = use(ask('guide', lang))
  const [module, onModule] = useModule(guide.modules, { replace: true })
  useTitle(`${t('nav.sign')} · ${t('app')}`)
  if (!module)
    return (
      <main className="wrap" id="page">
        <NoLearners icon="sign" title="empty.guide" />
      </main>
    )
  const focal = guide.path.find(step => step.focal)
  const slides: Slide[] = [
    { id: 'start', title: t('guide.start') },
    { id: 'path', title: t('guide.path') },
    ...module.stories.map((story, at) => ({ id: `story-${at + 1}`, title: story.title })),
    { id: 'marks', title: t('guide.marks') },
    { id: 'rules', title: t('guide.rules') },
    { id: 'yours', title: t('guide.yours') },
  ]
  return (
    <main className="wrap guide" id="page">
      <Rail key={module.key} slides={slides} />
      <section className="slide cover" id="start">
        <div>
          <ModuleName modules={guide.modules} module={module} onPick={onModule} testid="guide-module" />
          <PageSign icon="sign" />
          <h1>{guide.title}</h1>
          <p className="lede">{guide.lede}</p>
          <p className="note">
            {t('guide.keys')} <kbd>→</kbd>
          </p>
        </div>
        <nav className="picks" aria-label={t('guide.stories')}>
          {module.stories.map((story, at) => (
            <a key={story.project} href={`#story-${at + 1}`} data-testid={`guide-story-${at + 1}`}>
              <b className="with-icon">
                <Icon name="paper" />
                {story.title}
              </b>
              {story.who && <span>{story.who}</span>}
              <Icon name="next" />
            </a>
          ))}
        </nav>
      </section>
      <section className="slide" id="path">
        <h2>
          <Icon name="route" />
          {t('guide.path')}
        </h2>
        <p className="lede">
          {t('guide.path.text', { n: guide.path.length })} {focal && t('guide.path.focal', { step: focal.title })}
        </p>
        <Path steps={guide.path} />
      </section>
      {module.stories.map((story, at) => (
        <Safe key={story.project} id={`story-${at + 1}`} icon="paper" title={story.title} look="part">
          <StorySlide story={story} at={at} module={module.key} />
        </Safe>
      ))}
      <MarkLayers module={module} />
      <section className="slide" id="rules">
        <h2>
          <Icon name="shield" />
          {t('guide.rules')}
        </h2>
        <p className="lede">{t('guide.rules.text')}</p>
        <div className="two">
          <div>
            <h3>
              <Icon name="s-pass" className="st pass" />
              {t('rule.do')}
            </h3>
            <RuleList
              guide={guide}
              module={module}
              parts={[
                ['must', 'tone-red'],
                ['should', 'tone-amber'],
              ]}
            />
          </div>
          <div>
            <h3>
              <Icon name="s-fail" className="st fail" />
              {t('rule.dont')}
            </h3>
            <RuleList
              guide={guide}
              module={module}
              parts={[
                ['must_not', 'tone-red'],
                ['should_not', 'tone-amber'],
              ]}
            />
          </div>
        </div>
        <h3>
          <Icon name="medal" />
          {t('rule.good')}
        </h3>
        <RuleList guide={guide} module={module} parts={[['good', '']]} />
      </section>
      <section className="slide" id="yours">
        <div className="two">
          <div>
            <h2>
              <Icon name="bulb" />
              {t('guide.yours')}
            </h2>
            <p className="lede">{t('guide.yours.text')}</p>
            <RuleList guide={guide} module={module} parts={[['yours', '']]} />
          </div>
          <nav className="reads" aria-label={t('guide.next')}>
            <h3>
              <Icon name="next" />
              {t('guide.next')}
            </h3>
            {guide.links.map(link => (
              <Link key={link.title} href={hrefOf(link)}>
                <Icon name={link.icon ?? 'file'} />
                <span>{link.title}</span>
                <Icon name="next" />
              </Link>
            ))}
          </nav>
        </div>
      </section>
    </main>
  )
}
