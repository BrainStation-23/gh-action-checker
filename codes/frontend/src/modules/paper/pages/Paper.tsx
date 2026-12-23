// The question paper: each project as a brief, the shared instructions and words, and the same paper as a file.
import { flipped } from '@/lib/numbers'
import '@/styles/paper.css'
import { use, useState, type ReactNode } from 'react'
import { deadlineFile, documentFile, FORMAT_ICON } from '@/lib/documents'
import { DOCUMENT_FORMAT, type DocumentFormat } from '@/lib/enums.generated'
import { groupsOf, lineOf, marking, wordsOf } from '@/lib/paper'
import { useSave } from '@/lib/save'
import { ask } from '@/lib/api'
import { Link } from '@/lib/router'
import type { Line, RawLine, Story } from '@/lib/dto'
import { projectIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { DateTime } from '@/components/ui/date-time'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Safe } from '@/components/ui/safe'
import { NO_PARTS, usePageParts, type PagePart } from '@/lib/dock'
import { useTitle } from '@/lib/dom'
import { Gloss } from '@/components/ui/tip'
import { ModuleName } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { useModule } from '@/lib/module'
import { PageHead } from '@/components/ui/page-head'

type Numbered = Story & { number: number }

/** Two lines stand side by side. One with a box takes the whole row, and so does one that would stand there alone. */
function wideOf(lines: readonly Line[]): boolean[] {
  const boxed = lines.map(line => Boolean(line.code ?? line.table))
  let alone = true
  return boxed.map((box, index) => {
    const wide = box || (alone && (boxed[index + 1] ?? true))
    alone = wide || !alone
    return wide
  })
}

function Lines({ items, numbered = false }: { items: RawLine[]; numbered?: boolean }) {
  const { translate } = useWords()
  const lines = items.map(lineOf)
  const wide = wideOf(lines)
  const rows = lines.map((line, index) => (
    <li key={line.text} className={wide[index] ? 'wide' : ''}>
      <p>
        <Gloss>{line.text}</Gloss>
      </p>
      {line.example && <small>{translate('example', { text: line.example })}</small>}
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
                  {row.map((cell, index) => (
                    <td key={index}>{index ? cell : <code>{cell}</code>}</td>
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
  const { translate } = useWords()
  return (
    <article className="project" id={story.project}>
      <p className="meta">
        {[translate('paper.project', { n: story.number }), story.time].filter(Boolean).join(' · ')} <code>{story.project}</code>
      </p>
      <h2>
        <Icon name="folder" />
        {story.title}
      </h2>
      {story.who && (
        <p className="with-icon who">
          <Icon name="people" />
          {translate('paper.for', { who: story.who })}
        </p>
      )}
      <div className="parts">
        {story.story && (
          <Part icon="book" title={translate('paper.story')}>
            {story.story.map(part => (
              <p key={part}>{part}</p>
            ))}
          </Part>
        )}
        <div className="beside">
          {story.task && (
            <Part icon="target" title={translate('paper.task')} className="task">
              <p>{story.task}</p>
            </Part>
          )}
          {story.start && (
            <Part icon="flag" title={translate('paper.start')}>
              <p>{story.start}</p>
            </Part>
          )}
        </div>
        {story.needs && (
          <Part icon="list" title={translate('paper.needs')} className="wide">
            <Lines items={story.needs} numbered />
          </Part>
        )}
        {story.ui && (
          <Part icon="columns" title={translate('paper.ui')} className="wide">
            <Lines items={story.ui} />
          </Part>
        )}
        {story.decide && (
          <Part icon="bulb" title={translate('paper.decide')}>
            <Lines items={story.decide} />
            <p className="note">{translate('paper.decide.note')}</p>
          </Part>
        )}
        {story.out && (
          <Part icon="ignore" title={translate('paper.out')}>
            <p>{story.out}</p>
          </Part>
        )}
      </div>
      {story.brief && (
        <Link className="btn plain" href={`/docs/${story.brief}?from=paper`} data-testid={`paper-brief-${story.number}`}>
          <Icon name="file" />
          <span>{translate('spec.read')}</span>
        </Link>
      )}
    </article>
  )
}

interface DownloadsProps {
  what: 'projects' | 'instructions'
  file: (format: DocumentFormat) => string
  disabled?: boolean
}
function Downloads({ what, file, disabled = false }: DownloadsProps) {
  const { translate } = useWords()
  const { busy, save } = useSave()
  return (
    <div className="downloads">
      {DOCUMENT_FORMAT.map((format, index) => (
        <Button
          key={format}
          look={index || what === 'instructions' ? 'plain' : 'solid'}
          icon={FORMAT_ICON[format]}
          disabled={disabled || busy}
          data-testid={`paper-${what}-${format}`}
          onClick={() => {
            save(file(format))
          }}
        >
          {translate(`format.${format}`)}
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
  const { translate, lang } = words
  const { save } = useSave()
  const guide = use(ask('guide', lang))
  const [module, onModule] = useModule(guide.modules, { replace: true })
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const [until, setUntil] = useState('')
  usePageParts('paper', module ? PARTS : NO_PARTS)
  useTitle(`${guide.paper.title} · ${translate('app')}`)
  if (!module)
    return (
      <main className="wrap" id="page">
        <NoLearners icon="paper" title="empty.guide" />
      </main>
    )
  const stories: Numbered[] = module.stories.map((story, index) => ({ ...story, number: index + 1 }))
  const shown = stories.filter(story => !skipped.has(`${module.key}/${story.project}`))
  const asked = { module: module.key, of: shown.length < stories.length ? shown.map(story => story.project) : [] }
  const flip = (id: string) => {
    setSkipped(now => flipped(now, id))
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
              {translate('paper.instructions')}
            </h2>
            {groupsOf(guide, module, words).map((group, index) => (
              <div key={group.title}>
                <h3>
                  <Icon name={GROUP_ICON[index] ?? 'list'} />
                  {group.title}
                </h3>
                <Lines items={group.items} numbered />
              </div>
            ))}
          </section>
          <section id="paper-marks">
            <h2>
              <Icon name="medal" />
              {translate('paper.marking')}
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
            {!shown.length && <Empty icon="paper" title={translate('paper.none')} />}
          </div>
          {glossary.length > 0 && (
            <section>
              <h2>
                <Icon name="book" />
                {translate('paper.words')}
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
        <aside className="maker" aria-label={translate('paper.make')}>
          <h2>
            <Icon name="setting" />
            {translate('paper.make')}
          </h2>
          <fieldset className="choices">
            <legend>
              <Icon name="folders" />
              {translate('paper.projects')}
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
              {translate('paper.deadline')}
            </h3>
            <DateTime
              label={translate('paper.deadline')}
              empty={translate('paper.deadline.pick')}
              value={until}
              testid="paper-deadline"
              onPick={setUntil}
            />
            {until && (
              <p className="note">
                {translate('paper.deadline.left', { when: words.away(until.slice(0, 10)) })}
                <Button
                  look="quiet"
                  icon="calendar"
                  data-testid="paper-deadline-save"
                  onClick={() => {
                    save(deadlineFile({ ...asked, until }, lang))
                  }}
                >
                  {translate('paper.deadline.save')}
                </Button>
              </p>
            )}
          </div>
          <h3>
            <Icon name="download" />
            {translate('paper.save')}
          </h3>
          <Downloads
            what="projects"
            disabled={!shown.length}
            file={format => documentFile('questions', format, { ...asked, until }, lang)}
          />
          <h3>
            <Icon name="shield" />
            {translate('paper.only')}
          </h3>
          <p className="note">{translate('paper.only.text')}</p>
          <Downloads what="instructions" file={format => documentFile('instructions', format, { module: module.key, until }, lang)} />
        </aside>
      </div>
    </main>
  )
}
