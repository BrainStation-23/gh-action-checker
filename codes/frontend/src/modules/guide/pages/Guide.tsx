// The guide for learners, one section at a time: the stories, the path, how it is marked, and what to do.
import '@/styles/guide.css'
import { use, useEffect, useMemo } from 'react'
import { ask } from '@/lib/api'
import { measured } from '@/lib/measured'
import { lineOf, marking } from '@/lib/paper'
import { projectAt, toneOf } from '@/lib/results'
import { Link } from '@/lib/router'
import type { Guide as GuideData, GuideLink, GuideModule, Line, PathStep, Story } from '@/lib/dto'
import type { RuleKey } from '@/lib/enums.generated'
import { projectIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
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
      {steps.map((step, index) => (
        <li key={step.title} className={step.focal ? 'focal' : ''}>
          <span className="disc">
            <Icon name={step.icon ?? 's-pass'} />
          </span>
          <b>
            {digits(index + 1)}. {step.title}
          </b>
          <p>{step.text}</p>
        </li>
      ))}
    </ol>
  )
}
const Path = guarded({ id: 'path-steps', icon: 'route', title: 'guide.path', look: 'line' }, PathCard)

function StorySlide({ story, index, module }: { story: Story; index: number; module: string }) {
  const words = useWords()
  const { translate } = words
  const done = (story.needs ?? story.done ?? []).map(lineOf)
  const decide = (story.decide ?? []).map(lineOf)
  return (
    <section className="slide story" id={`story-${index + 1}`} aria-labelledby={`story-${index + 1}-title`}>
      <div>
        <h2 id={`story-${index + 1}-title`}>
          <Icon name={projectIcon(index)} />
          {projectAt(words, index, story.title)}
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
            <Link className="btn solid" href={`/docs/${story.brief}?from=guide`} data-testid={`guide-brief-${index + 1}`}>
              <Icon name="file" />
              <span>{translate('spec.read')}</span>
            </Link>
          )}
          {story.needs && (
            <Link className="btn plain" href={`/paper?module=${module}`} data-testid={`guide-paper-${index + 1}`}>
              <Icon name="paper" />
              <span>{translate('guide.paper')}</span>
            </Link>
          )}
        </p>
      </div>
      <div className="needs">
        {done.length > 0 && (
          <>
            <h3>
              <Icon name="passed" />
              {translate('guide.done')}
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
            {translate('guide.yours')}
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
  const { translate, num } = words
  const { rule, kinds } = marking(module.scoring, words)
  return (
    <section className="slide" id="marks">
      <h2>
        <Icon name="medal" />
        {translate('guide.marks')}
      </h2>
      <p className="lede">
        {rule} {translate('guide.marks.text')}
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
                    <span
                      key={item.key}
                      className="grows"
                      {...measured({ grow: item.marks })}
                      data-tip={`${item.title}: ${translate('marks.n', { n: item.marks })}`}
                    >
                      <b>{item.title}</b>
                      <small>{num(item.marks)}</small>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="note">{translate('guide.marks.none')}</p>
              )}
              <strong>{total ? translate('marks.n', { n: total }) : '–'}</strong>
            </div>
          )
        })}
      </div>
      <p className="band-line">
        {translate('guide.bands')}{' '}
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
  const { translate } = useWords()
  return (
    <ul className="rules">
      {parts.flatMap(([key, tone]) =>
        [...(guide.rules[key] ?? []), ...(module.rules[key] ?? [])].map(lineOf).map(line => (
          <li key={key + line.text}>
            {tone && <em className={`chip ${tone}`}>{translate(`rule.${key}`)}</em>}
            <Rule line={line} />
          </li>
        )),
      )}
    </ul>
  )
}
const RuleList = guarded({ id: 'rule-list', icon: 'shield', title: 'guide.rules', look: 'line' }, RuleListCard)

const ONWARD: readonly string[] = ['ArrowRight', 'ArrowDown', 'PageDown', 'j']
const BACK: readonly string[] = ['ArrowLeft', 'ArrowUp', 'PageUp', 'k']
/** Where the keys belong to something else. */
const BUSY = "input, select, textarea, [aria-expanded='true'], .menu-box"
/** px under the top edge from where a part counts as the one that is read */
const TOP = 120

/** The arrow keys go from one part to the next. */
function useKeys(parts: readonly PagePart[]): void {
  useEffect(() => {
    const move = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof Element && event.target.closest(BUSY)) return
      const shift = Number(ONWARD.includes(event.key)) - Number(BACK.includes(event.key))
      if (!shift) return
      event.preventDefault()
      const nodes = parts.flatMap(([id]) => document.getElementById(id) ?? [])
      const index = nodes.findIndex(node => node.getBoundingClientRect().bottom > TOP)
      nodes[Math.min(nodes.length - 1, Math.max(0, index + shift))]?.scrollIntoView({
        behavior: calm() ? 'auto' : 'smooth',
        block: 'start',
      })
    }
    document.addEventListener('keydown', move)
    return () => {
      document.removeEventListener('keydown', move)
    }
  }, [parts])
}

export default function Guide() {
  const words = useWords()
  const { translate, lang } = words
  const guide = use(ask('guide', lang))
  const [module, onModule] = useModule(guide.modules, { replace: true })
  const parts = useMemo(
    (): readonly PagePart[] =>
      module
        ? [
            ['start', 'sign'],
            ['path', 'route'],
            ...module.stories.map(({ title }, index): PagePart => [
              `story-${index + 1}`,
              projectIcon(index),
              projectAt(words, index, title),
            ]),
            ['marks', 'medal'],
            ['rules', 'shield'],
            ['yours', 'bulb'],
          ]
        : NO_PARTS,
    [module, words],
  )
  usePageParts('guide', parts)
  useKeys(parts)
  useTitle(`${translate('nav.sign')} · ${translate('app')}`)
  if (!module)
    return (
      <main className="wrap" id="page">
        <NoLearners icon="sign" title="empty.guide" />
      </main>
    )
  const focal = guide.path.find(step => step.focal)
  return (
    <main className="wrap guide" id="page">
      <section className="slide cover" id="start">
        <div>
          <ModuleName modules={guide.modules} module={module} onPick={onModule} testid="guide-module" />
          <PageSign icon="sign" />
          <h1>{guide.title}</h1>
          <p className="lede">{guide.lede}</p>
          <p className="note">
            {translate('guide.keys')} <kbd>→</kbd>
          </p>
        </div>
        <nav className="picks" aria-label={translate('guide.stories')}>
          {module.stories.map((story, index) => (
            <a key={story.project} href={`#story-${index + 1}`} data-testid={`guide-story-${index + 1}`}>
              <b className="with-icon">
                <Icon name={projectIcon(index)} />
                {projectAt(words, index, story.title)}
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
          {translate('guide.path')}
        </h2>
        <p className="lede">
          {translate('guide.path.text', { n: guide.path.length })} {focal && translate('guide.path.focal', { step: focal.title })}
        </p>
        <Path steps={guide.path} />
      </section>
      {module.stories.map((story, index) => (
        <Safe key={story.project} id={`story-${index + 1}`} icon="paper" title={projectAt(words, index, story.title)} look="part">
          <StorySlide story={story} index={index} module={module.key} />
        </Safe>
      ))}
      <MarkLayers module={module} />
      <section className="slide" id="rules">
        <h2>
          <Icon name="shield" />
          {translate('guide.rules')}
        </h2>
        <p className="lede">{translate('guide.rules.text')}</p>
        <div className="two">
          <div>
            <h3>
              <Icon name="s-pass" className="st pass" />
              {translate('rule.do')}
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
              {translate('rule.dont')}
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
          {translate('rule.good')}
        </h3>
        <RuleList guide={guide} module={module} parts={[['good', '']]} />
      </section>
      <section className="slide" id="yours">
        <div className="two">
          <div>
            <h2>
              <Icon name="bulb" />
              {translate('guide.yours')}
            </h2>
            <p className="lede">{translate('guide.yours.text')}</p>
            <RuleList guide={guide} module={module} parts={[['yours', '']]} />
          </div>
          <nav className="reads" aria-label={translate('guide.next')}>
            <h3>
              <Icon name="next" />
              {translate('guide.next')}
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
