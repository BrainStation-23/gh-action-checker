// One learner's checks, the newest first: where the total was, where it went, and why.
import '@/styles/why.css'
import { use, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { askShifts } from '@/lib/api'
import type { Shift } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Causes, Move, NoHistory } from '@/modules/past/components/Move'
import { Why } from '@/modules/past/components/Why'

/** So many checks are shown at first. */
const FEW = 5

function List({ learner, changes }: { learner: string; changes: readonly Shift[] }) {
  const { translate, when } = useWords()
  const [open, setOpen] = useState(changes[0]?.at ?? '')
  const [all, setAll] = useState(false)
  const shown = all ? changes : changes.slice(0, FEW)
  return (
    <>
      {changes.length === 1 && <p className="note">{translate('why.none')}</p>}
      <ol className="why-list">
        {shown.map(shift => {
          const isOpen = shift.at === open
          return (
            <li key={shift.at} data-open={isOpen || undefined}>
              <button
                type="button"
                aria-expanded={isOpen}
                data-testid="why-check"
                onClick={() => {
                  setOpen(isOpen ? '' : shift.at)
                }}
              >
                <span className="why-when">
                  <b>{when(shift.at)}</b>
                  <Causes causes={shift.causes} />
                </span>
                <Move before={shift.before} after={shift.after} />
                <Icon name="chevron" className="caret" />
              </button>
              {isOpen && <Why learner={learner} shift={shift} />}
            </li>
          )
        })}
      </ol>
      {changes.length > shown.length && (
        <Button
          look="quiet"
          icon="down"
          data-testid="why-all"
          onClick={() => {
            setAll(true)
          }}
        >
          {translate('why.all', { n: changes.length })}
        </Button>
      )}
    </>
  )
}

export default function Shifts({ learner }: { learner: string }) {
  const { translate, lang } = useWords()
  const found = use(askShifts(learner, lang))
  if (!found) return null
  return (
    <Panel id="why" icon="swap" title={translate('why.title')} note={translate('why.text')} wide>
      {found.changes.length ? <List learner={learner} changes={found.changes} /> : <NoHistory failed={found.state === 'failed'} />}
    </Panel>
  )
}
