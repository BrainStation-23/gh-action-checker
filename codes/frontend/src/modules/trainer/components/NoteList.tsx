// Notes one under the other, the newest first. Removing one takes two presses, as it is gone for good.
import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { say } from '@/components/ui/toast'
import type { Note } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { removeNote } from '@/modules/trainer/lib/notes'

const ARMED_MS = 4000

function Remove({ id }: { id: string }) {
  const { translate } = useWords()
  const [state, setState] = useState<'idle' | 'armed' | 'busy'>('idle')
  useEffect(() => {
    if (state !== 'armed') return
    const timer = window.setTimeout(() => {
      setState('idle')
    }, ARMED_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [state])
  const press = async () => {
    if (state === 'idle') {
      setState('armed')
      return
    }
    setState('busy')
    const isGone = await removeNote(id)
    say(translate(isGone ? 'notes.removed' : 'notes.stays'))
    if (!isGone) setState('idle')
  }
  return (
    <button
      type="button"
      className="note-away"
      data-armed={state === 'armed' || undefined}
      disabled={state === 'busy'}
      aria-label={translate(state === 'armed' ? 'notes.sure' : 'notes.remove')}
      data-tip={state === 'armed' ? undefined : translate('notes.remove')}
      data-testid="note-remove"
      onClick={() => void press()}
      onBlur={() => {
        if (state === 'armed') setState('idle')
      }}
    >
      <Icon name="close" />
      {state === 'armed' && <span>{translate('notes.sure')}</span>}
    </button>
  )
}

interface NoteListProps {
  notes: readonly Note[]
  /** who a note is about, where that is not said around the list */
  about?: (note: Note) => ReactNode
}
export function NoteList({ notes, about }: NoteListProps) {
  const { when } = useWords()
  return (
    <ul className="notes">
      {notes.map(note => (
        <li key={note.id}>
          {about?.(note)}
          <p data-tells="person">{note.text}</p>
          <footer>
            <time dateTime={note.at}>{when(note.at)}</time>
            <Remove id={note.id} />
          </footer>
        </li>
      ))}
    </ul>
  )
}
