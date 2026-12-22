// The question paper: each project as a brief, the shared instructions and words, and the same paper as a file.
import '@/styles/paper.css'
import { use, useState } from 'react'
import { groupsOf, instructionsPaper, lineOf, marking, projectsPaper, wordsOf } from '@/lib/files/paper'
import { save, type Format, type Paper as PaperFile } from '@/lib/files/save'
import { ask } from '@/lib/api'
import { Link, useRoute, withQuery } from '@/lib/router'
import type { RawLine, Story } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { useTitle } from '@/lib/dom'
import { Gloss } from '@/components/ui/tip'
import { say } from '@/components/ui/toast'
import { ModulePick, useModule } from '@/modules/guide/components/module'

const FORMATS: Format[] = ['pdf', 'xlsx', 'txt', 'md']
type Numbered = Story & { number: number }

function Lines({ items, numbered = false }: { items: RawLine[]; numbered?: boolean }) {
  const { t } = useWords()
  const rows = items.map(lineOf).map(line => (
    <li key={line.text}>
      <p>
        <Gloss>{line.text}</Gloss>
      </p>
      {line.example && <small>{t('example', { text: line.example })}</small>}
      {line.code && (
        <pre tabIndex={0}>
          <code>{line.code}</code>
        </pre>
      )}
      {line.table && (
        <div className="scroll">
          <table className="grid">
            <thead>
              <tr>
                {line.table.head.map(cell => (
                  <th key={cell}>{cell}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {line.table.rows.map(row => (
                <tr key={row[0]}>
                  {row.map((cell, at) => (
                    <td key={at}>{at ? cell : <code>{cell}</code>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  ))
  return numbered ? <ol className="lines">{rows}</ol> : <ul className="lines">{rows}</ul>
}

function Project({ story }: { story: Numbered }) {
  const { t } = useWords()
  const text = (title: string, value: string | undefined) =>
    value && (
      <>
        <h3>{title}</h3>
        <p>{value}</p>
      </>
    )
  return (
    <article className="project" id={story.project}>
      <p className="meta">
        {[t('paper.project', { n: story.number }), story.time].filter(Boolean).join(' · ')} <code>{story.project}</code>
      </p>
      <h2>{story.title}</h2>
      {story.who && (
        <p className="with-icon who">
          <Icon name="people" />
          {t('paper.for', { who: story.who })}
        </p>
      )}
      {story.story && (
        <>
          <h3>{t('paper.story')}</h3>
          {story.story.map(part => (
            <p key={part}>{part}</p>
          ))}
        </>
      )}
      {story.task && (
        <div className="task">
          <h3>{t('paper.task')}</h3>
          <p>{story.task}</p>
        </div>
      )}
      {text(t('paper.start'), story.start)}
      {story.needs && (
        <>
          <h3>{t('paper.needs')}</h3>
          <Lines items={story.needs} numbered />
        </>
      )}
      {story.ui && (
        <>
          <h3>{t('paper.ui')}</h3>
          <Lines items={story.ui} />
        </>
      )}
      {story.decide && (
        <>
          <h3>{t('paper.decide')}</h3>
          <Lines items={story.decide} />
          <p className="note">{t('paper.decide.note')}</p>
        </>
      )}
      {text(t('paper.out'), story.out)}
      {story.brief && (
        <Link className="btn plain" href={`/docs/${story.brief}?from=paper`} data-testid={`paper-brief-${story.number}`}>
          <Icon name="file" />
          <span>{t('spec.read')}</span>
        </Link>
      )}
    </article>
  )
}

function Downloads({ what, paper, disabled = false }: { what: string; paper: () => PaperFile; disabled?: boolean }) {
  const words = useWords()
  const [busy, setBusy] = useState(false)
  const run = (format: Format) => {
    setBusy(true)
    save(paper(), format, words)
      .then(
        name => {
          say(words.t('export.saved', { name }))
        },
        () => {
          say(words.t('export.failed'))
        },
      )
      .finally(() => {
        setBusy(false)
      })
  }
  return (
    <div className="downloads">
      {FORMATS.map((format, at) => (
        <Button
          key={format}
          look={at || what === 'instructions' ? 'plain' : 'solid'}
          icon="down"
          disabled={disabled || busy}
          data-testid={`paper-${what}-${format}`}
          onClick={() => {
            run(format)
          }}
        >
          {words.t(`format.${format}`)}
        </Button>
      ))}
    </div>
  )
}

export default function Paper() {
  const words = useWords()
  const { t, lang, day } = words
  const { query } = useRoute()
  const guide = use(ask('guide', lang))
  const module = useModule(guide.modules, query.get('module'))
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const [until, setUntil] = useState('')
  useTitle(`${guide.paper.title} · ${t('app')}`)
  const stories: Numbered[] = module.stories.map((story, at) => ({ ...story, number: at + 1 }))
  const shown = stories.filter(story => !skipped.has(`${module.key}/${story.project}`))
  const deadline = until ? day(until, 'medium') : ''
  const flip = (id: string) => {
    setSkipped(now => {
      const next = new Set(now)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }
  const marks = marking(module.scoring, words)
  const glossary = wordsOf(guide, module)
  return (
    <main className="wrap" id="page">
      <header className="page-head">
        <ModulePick
          modules={guide.modules}
          module={module}
          href={key => withQuery('/paper', new URLSearchParams(), { module: key })}
          testid="paper-module"
        />
        <h1>{guide.paper.title}</h1>
        <p>{guide.paper.lede}</p>
      </header>
      <div className="paper-grid">
        <div className="sheet">
          <section>
            <h2>{t('paper.instructions')}</h2>
            {groupsOf(guide, module, words).map(group => (
              <div key={group.title}>
                <h3>{group.title}</h3>
                <Lines items={group.items} numbered />
              </div>
            ))}
          </section>
          <section>
            <h2>{t('paper.marking')}</h2>
            <p>{marks.rule}</p>
            <ul className="lines">
              {marks.kinds
                .filter(kind => kind.items.length)
                .map(({ key, category, items }) => (
                  <li key={key}>
                    <p>
                      <b>{category.title}:</b> {items.map(item => `${item.title} (${words.num(item.marks)})`).join(', ')}
                    </p>
                    <small>{category.note}</small>
                  </li>
                ))}
            </ul>
          </section>
          {shown.map(story => (
            <Project key={story.project} story={story} />
          ))}
          {!shown.length && <Empty icon="paper" title={t('paper.none')} />}
          {glossary.length > 0 && (
            <section>
              <h2>{t('paper.words')}</h2>
              <dl>
                {glossary.map(word => (
                  <div key={word.term}>
                    <dt>{word.term}</dt>
                    <dd>{word.means}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
        <aside className="maker" aria-label={t('paper.make')}>
          <h2>{t('paper.make')}</h2>
          <fieldset>
            <legend>{t('paper.projects')}</legend>
            {stories.map(story => {
              const id = `${module.key}/${story.project}`
              return (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={!skipped.has(id)}
                    onChange={() => {
                      flip(id)
                    }}
                    data-testid={`paper-pick-${story.number}`}
                  />
                  {words.digits(story.number)}. {story.title}
                </label>
              )
            })}
          </fieldset>
          <label className="until">
            {t('paper.deadline')}
            <input
              type="datetime-local"
              className="field"
              value={until}
              onChange={event => {
                setUntil(event.target.value)
              }}
              data-testid="paper-deadline"
            />
          </label>
          <Downloads
            what="projects"
            disabled={!shown.length}
            paper={() => projectsPaper(guide, module, { stories: shown, deadline }, words)}
          />
          <h3>{t('paper.only')}</h3>
          <p className="note">{t('paper.only.text')}</p>
          <Downloads what="instructions" paper={() => instructionsPaper(guide, module, deadline, words)} />
          <p className="note">{t('paper.local')}</p>
        </aside>
      </div>
    </main>
  )
}
