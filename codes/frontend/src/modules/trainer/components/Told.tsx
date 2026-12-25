// The newest notes about anybody, and how the alerts stand.
import { use, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { ask, askTrainer } from '@/lib/api'
import type { AlertState } from '@/lib/dto'
import type { AlertKind, AlertWay } from '@/lib/enums.generated'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { NoteList } from '@/modules/trainer/components/NoteList'

const FEW = 6
export function AllNotes() {
  const { translate, lang } = useWords()
  const { notes } = use(askTrainer('notes'))
  const people = new Map(use(ask('results', lang)).modules.flatMap(module => module.learners.map(one => [one.id, one] as const)))
  const [all, setAll] = useState(false)
  return (
    <Panel id="notes" icon="chat" title={translate('notes')} note={translate('notes.text')}>
      {notes.length ? (
        <NoteList
          notes={all ? notes : notes.slice(0, FEW)}
          about={({ learner }) => {
            const one = people.get(learner)
            return one ? (
              <Link className="note-about" href={`/learner/${learner}`}>
                <Avatar name={one.name} repo={one.repo} size="sm" />
                <b data-tells="person">{nameParts(one.name).name}</b>
              </Link>
            ) : null
          }}
        />
      ) : (
        <Empty icon="chat" title={translate('notes.none')}>
          <p>{translate('notes.none.text')}</p>
        </Empty>
      )}
      {!all && notes.length > FEW && (
        <Button
          look="quiet"
          icon="down"
          data-testid="notes-all"
          onClick={() => {
            setAll(true)
          }}
        >
          {translate('notes.all', { n: notes.length })}
        </Button>
      )}
    </Panel>
  )
}

const ABOUT_ICON: Readonly<Record<AlertKind, string>> = { run: 'passed', fall: 'trend', deadline: 'alarm' }
const WAY_ICON: Readonly<Record<AlertWay, string>> = { chat: 'chat', mail: 'copy' }

function Last({ last }: Pick<AlertState, 'last'>) {
  const { translate, when } = useWords()
  if (!last) return translate('alerts.last.none')
  return translate(last.ok ? 'alerts.last' : 'alerts.last.failed', { when: when(last.at) })
}
export function Alerts() {
  const { translate } = useWords()
  const { ways, about, hours, last } = use(askTrainer('alerts'))
  return (
    <Panel id="alerts" icon="alarm" title={translate('alerts')} note={translate('alerts.text')}>
      {ways.length ? (
        <>
          <ul className="alert-list">
            {about.map(kind => (
              <li key={kind}>
                <span className="well">
                  <Icon name={ABOUT_ICON[kind]} />
                </span>
                {translate(`alerts.about.${kind}`, { n: hours })}
              </li>
            ))}
          </ul>
          <p className="alert-last" data-failed={(last && !last.ok) || undefined}>
            {ways.map(way => (
              <span key={way} className="chip">
                <Icon name={WAY_ICON[way]} />
                {translate(`alerts.way.${way}`)}
              </span>
            ))}
            <Last last={last} />
          </p>
        </>
      ) : (
        <Empty icon="alarm" title={translate('alerts.off')}>
          <p>{translate('alerts.off.text')}</p>
        </Empty>
      )}
    </Panel>
  )
}
