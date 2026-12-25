// For those who lead a group: repos with the same code, what was noted about learners, and the alerts.
import '@/styles/asks.css'
import '@/styles/notes.css'
import '@/styles/trainer.css'
import { Button } from '@/components/ui/button'
import { PageHead } from '@/components/ui/page-head'
import { Safe } from '@/components/ui/safe'
import { useTitle } from '@/lib/dom'
import { useWords } from '@/lib/words'
import { AskKey, Closed } from '@/modules/trainer/components/Door'
import { Similar } from '@/modules/trainer/components/Similar'
import { Alerts, AllNotes } from '@/modules/trainer/components/Told'
import { lockAgain, useIsTrainer } from '@/modules/trainer/lib/door'

function Inside() {
  const { translate, site } = useWords()
  return (
    <>
      <PageHead icon="key" title={translate('nav.key')} lede={translate('seek.page.key')}>
        {site.trainer === 'key' && (
          <Button icon="f-lock" data-testid="trainer-lock" onClick={lockAgain}>
            {translate('tr.key.leave')}
          </Button>
        )}
      </PageHead>
      <Safe id="alike" icon="files" title={translate('alike')} wide>
        <Similar />
      </Safe>
      <div className="trainer-two">
        <Safe id="notes" icon="chat" title={translate('notes')}>
          <AllNotes />
        </Safe>
        <Safe id="alerts" icon="alarm" title={translate('alerts')}>
          <Alerts />
        </Safe>
      </div>
    </>
  )
}

export default function Trainer() {
  const { translate, site } = useWords()
  const isIn = useIsTrainer(site)
  useTitle(`${translate('nav.key')} · ${translate('app')}`)
  const outside = site.trainer === 'off' ? <Closed /> : <AskKey />
  return (
    <main className="wrap trainer" id="page" tabIndex={-1}>
      {isIn ? <Inside /> : outside}
    </main>
  )
}
