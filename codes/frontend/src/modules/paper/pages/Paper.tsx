// The question paper: each project as a brief, the shared instructions and words, and the same paper as a file.
import '@/styles/paper.css'
import { use, useState, type ReactNode } from 'react'
import { groupsOf, instructionsPaper, lineOf, marking, projectsPaper, wordsOf } from '@/lib/files/paper'
import { saveDeadline } from '@/lib/files/deadline'
import { save, type Format, type Paper as PaperFile } from '@/lib/files/save'
import { ask } from '@/lib/api'
import { Link } from '@/lib/router'
import type { Line, RawLine, Story } from '@/lib/dto'
import { projectIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { DateTime } from '@/components/ui/date-time'
import { FORMATS } from '@/components/ui/export'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Safe } from '@/components/ui/safe'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
import { useTitle } from '@/lib/dom'
import { Gloss } from '@/components/ui/tip'
import { say } from '@/components/ui/toast'
import { ModuleName } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { useModule } from '@/lib/module'
import { PageHead } from '@/components/ui/page-head'

type Numbered = Story & { number: number }

/** Two lines stand side by side. One with a box takes the whole row, and so does one that would stand there alone. */
function wideOf(lines: readonly Line[]): boolean[] {
  const boxed = lines.map(line => Boolean(line.code ?? line.table))
  let alone = true
  return boxed.map((box, at) => {
    const wide = box || (alone && (boxed[at + 1] ?? true))
    alone = wide || !alone
    return wide
  })
}

function Lines({ items, numbered = false }: { items: RawLine[]; numbered?: boolean }) {
  const { t } = useWords()
  const lines = items.map(lineOf)
  const wide = wideOf(lines)
  const rows = lines.map((line, at) => (
    <li key={line.text} className={wide[at] ? 'wide' : ''}>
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

/** What each group of instructions is about, in the order of the guide. */
const GROUP_ICON = ['flag', 'bulb', 'code', 'folder', 'it-test', 'branch', 'export']

function Part({ icon, title, className = '', children }: { icon: string; title: string; className?: string; children: ReactNode }) {
  return (
    <div className={`part ${className}`}>
      <h3>
        <Icon name={icon} />
        {title}
      </h3>
      {children}
    </div>
  )
}

function Project({ story }: { story: Numbered }) {
  const { t } = useWords()
  return (
    <article className="project" id={story.project}>
      <p className="meta">
        {[t('paper.project', { n: story.number }), story.time].filter(Boolean).join(' · ')} <code>{story.project}</code>
      </p>
      <h2>
        <Icon name="folder" />
        {story.title}
      </h2>
      {story.who && (
        <p className="with-icon who">
          <Icon name="people" />
          {t('paper.for', { who: story.who })}
        </p>
      )}
      <div className="parts">
        {story.story && (
          <Part icon="book" title={t('paper.story')}>
            {story.story.map(part => (
              <p key={part}>{part}</p>
            ))}
          </Part>
        )}
        <div className="beside">
          {story.task && (
            <Part icon="target" title={t('paper.task')} className="task">
              <p>{story.task}</p>
            </Part>
          )}
          {story.start && (
            <Part icon="flag" title={t('paper.start')}>
              <p>{story.start}</p>
            </Part>
          )}
        </div>
        {story.needs && (
          <Part icon="list" title={t('paper.needs')} className="wide">
            <Lines items={story.needs} numbered />
          </Part>
        )}
        {story.ui && (
          <Part icon="columns" title={t('paper.ui')} className="wide">
            <Lines items={story.ui} />
          </Part>
        )}
        {story.decide && (
          <Part icon="bulb" title={t('paper.decide')}>
            <Lines items={story.decide} />
            <p className="note">{t('paper.decide.note')}</p>
          </Part>
        )}
        {story.out && (
          <Part icon="ignore" title={t('paper.out')}>
            <p>{story.out}</p>
          </Part>
        )}
      </div>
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
      {FORMATS.map(({ value: format, icon }, at) => (
        <Button
          key={format}
          look={at || what === 'instructions' ? 'plain' : 'solid'}
          icon={icon}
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

const PARTS: readonly PagePart[] = [
  ['paper-rules', 'info'],
  ['paper-marks', 'medal'],
  ['paper-stories', 'folders'],
]

export default function Paper() {
  const words = useWords()
  const { t, lang, when } = words
  const guide = use(ask('guide', lang))
  const [module, onModule] = useModule(guide.modules, { replace: true })
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const [until, setUntil] = useState('')
  usePageParts('paper', module ? PARTS : NO_PARTS)
  useTitle(`${guide.paper.title} · ${t('app')}`)
  if (!module)
    return (
      <main className="wrap" id="page">
        <NoLearners icon="paper" title="empty.guide" />
      </main>
    )
  const stories: Numbered[] = module.stories.map((story, at) => ({ ...story, number: at + 1 }))
  const shown = stories.filter(story => !skipped.has(`${module.key}/${story.project}`))
  const deadline = until ? when(until) : ''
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
      <PageHead icon="paper" title={guide.paper.title} lede={guide.paper.lede}>
        <ModuleName modules={guide.modules} module={module} onPick={onModule} testid="paper-module" />
      </PageHead>
      <div className="paper-grid">
        <div className="sheet">
          <section id="paper-rules">
            <h2>
              <Icon name="info" />
              {t('paper.instructions')}
            </h2>
            {groupsOf(guide, module, words).map((group, at) => (
              <div key={group.title}>
                <h3>
                  <Icon name={GROUP_ICON[at] ?? 'list'} />
                  {group.title}
                </h3>
                <Lines items={group.items} numbered />
              </div>
            ))}
          </section>
          <section id="paper-marks">
            <h2>
              <Icon name="medal" />
              {t('paper.marking')}
            </h2>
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
          <div className="stories" id="paper-stories">
            {shown.map(story => (
              <Safe key={story.project} id={story.project} icon="folder" title={story.title} look="part">
                <Project story={story} />
              </Safe>
            ))}
            {!shown.length && <Empty icon="paper" title={t('paper.none')} />}
          </div>
          {glossary.length > 0 && (
            <section>
              <h2>
                <Icon name="book" />
                {t('paper.words')}
              </h2>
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
          <h2>
            <Icon name="setting" />
            {t('paper.make')}
          </h2>
          <fieldset className="choices">
            <legend>
              <Icon name="folders" />
              {t('paper.projects')}
            </legend>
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
                  <Icon name={projectIcon(story.number - 1)} />
                  <span>
                    {words.digits(story.number)}. {story.title}
                  </span>
                </label>
              )
            })}
          </fieldset>
          <div className="until">
            <h3>
              <Icon name="alarm" />
              {t('paper.deadline')}
            </h3>
            <DateTime
              label={t('paper.deadline')}
              empty={t('paper.deadline.pick')}
              value={until}
              testid="paper-deadline"
              onPick={setUntil}
            />
            {until && (
              <p className="note">
                {t('paper.deadline.left', { when: words.away(until.slice(0, 10)) })}
                <Button
                  look="quiet"
                  icon="calendar"
                  data-testid="paper-deadline-save"
                  onClick={() => {
                    saveDeadline(
                      `${module.title}: ${guide.paper.title}`,
                      until,
                      shown.map(story => story.title),
                    )
                  }}
                >
                  {t('paper.deadline.save')}
                </Button>
              </p>
            )}
          </div>
          <h3>
            <Icon name="download" />
            {t('paper.save')}
          </h3>
          <Downloads
            what="projects"
            disabled={!shown.length}
            paper={() => projectsPaper(guide, module, { stories: shown, deadline }, words)}
          />
          <h3>
            <Icon name="shield" />
            {t('paper.only')}
          </h3>
          <p className="note">{t('paper.only.text')}</p>
          <Downloads what="instructions" paper={() => instructionsPaper(guide, module, deadline, words)} />
          <p className="note">{t('paper.local')}</p>
        </aside>
      </div>
    </main>
  )
}
