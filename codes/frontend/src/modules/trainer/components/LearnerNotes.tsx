// A trainer's notes about the learner on screen, behind one button in the head of their page.
import '@/styles/notes.css'
import { use, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Popover } from '@/components/ui/popover'
import { Quiet } from '@/components/ui/safe'
import { askTrainer } from '@/lib/api'
import { useWords } from '@/lib/words'
import { NoteList } from '@/modules/trainer/components/NoteList'
import { useIsTrainer } from '@/modules/trainer/lib/door'
import { draftOf, keepDraft, MOST_LETTERS, writeNote, type Written } from '@/modules/trainer/lib/notes'

/** From here on the letters that are left are told. */
const NEAR = 200

function Write({ learner }: { learner: string }) {
  const { translate } = useWords()
  const [text, setText] = useState(() => draftOf(learner))
  const [state, setState] = useState<Written | 'busy'>('kept')
  const id = useId()
  const change = (next: string) => {
    keepDraft(learner, next)
    setText(next)
    setState('kept')
  }
  const save = async () => {
    if (!text.trim() || state === 'busy') return
    setState('busy')
    const written = await writeNote(learner, text.trim())
    if (written === 'kept') change('')
    else setState(written)
  }
  const left = MOST_LETTERS - text.length
  return (
    <form
      className="note-new"
      onSubmit={event => {
        event.preventDefault()
        void save()
      }}
    >
      <label className="sr" htmlFor={id}>
        {translate('notes.field')}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={MOST_LETTERS}
        placeholder={translate('notes.field')}
        data-testid="note-field"
        value={text}
        onChange={event => {
          change(event.target.value)
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void save()
        }}
      />
      {(state === 'full' || state === 'failed') && (
        <p className="note-trouble" role="alert">
          <Icon name="t-server" />
          {state === 'full' ? translate('notes.full') : `${translate('notes.failed')}. ${translate('notes.failed.text')}`}
        </p>
      )}
      <footer>
        <small>{left < NEAR ? translate('notes.left', { n: left }) : ''}</small>
        <Button type="submit" icon="passed" disabled={!text.trim() || state === 'busy'} data-testid="note-save">
          {translate('notes.save')}
        </Button>
      </footer>
    </form>
  )
}

function Notes({ learner }: { learner: string }) {
  const { translate } = useWords()
  const { notes } = use(askTrainer('notes'))
  const own = notes.filter(note => note.learner === learner)
  return (
    <Popover
      label={translate('notes')}
      icon="chat"
      testid="learner-notes"
      set={own.length > 0}
      className="note-box"
      {...(own.length && { text: translate('notes.n', { n: own.length }) })}
    >
      {() => (
        <>
          <Write learner={learner} />
          {own.length > 0 && <NoteList notes={own} />}
          <p className="note-who">
            <Icon name="eye" />
            {translate('notes.text')}
          </p>
        </>
      )}
    </Popover>
  )
}

export default function LearnerNotes({ learner }: { learner: string }) {
  const { site } = useWords()
  if (!useIsTrainer(site)) return null
  return (
    <Quiet id="notes">
      <Notes key={learner} learner={learner} />
    </Quiet>
  )
}
