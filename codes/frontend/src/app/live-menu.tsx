// The Sync menu: the switch, how often to look while it is on, and the two ways to ask for more at once.
import { useId } from 'react'
import type { SyncTurn } from '@/app/sync'
import { Turning } from '@/components/ui/doing'
import { Icon } from '@/components/ui/icon'
import { Switch } from '@/components/ui/switch'
import { say } from '@/components/ui/toast'
import { useNow } from '@/lib/clock'
import { standOver } from '@/lib/over'
import { readAgain, setPace, setSync, type Turn } from '@/lib/pace'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

/** What is left until the next look, in whole seconds: the ring and the words step together. */
export const useLeft = (turn: Turn) => Math.max(0, Math.ceil((turn.until - useNow()) / 1000))

function NextLook({ turn }: { turn: Turn }) {
  const { translate, span } = useWords()
  return translate('sync.on.text', { wait: span(useLeft(turn)) })
}

function Automatic({ turn }: { turn: Turn }) {
  const { translate, span, site } = useWords()
  const id = useId()
  return (
    <section className="sync-auto" data-on={turn.on || undefined}>
      <p>
        <b id={id}>{translate('sync.auto')}</b>
        <small>{turn.on ? <NextLook turn={turn} /> : translate('sync.off.text')}</small>
      </p>
      <Switch on={turn.on} onTurn={setSync} labelledBy={id} testid="live-switch" />
      <div className="sync-pace" inert={!turn.on}>
        <div>
          <div className="seg" role="group" aria-label={translate('look.every')}>
            {site.asking.choices.map(seconds => (
              <button
                key={seconds}
                type="button"
                aria-pressed={seconds === turn.pace}
                data-testid={`live-every-${seconds}`}
                onClick={() => {
                  setPace(seconds)
                }}
              >
                {span(seconds, 'short')}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

interface Deed {
  icon: string
  name: string
  text: string
  busy: boolean
  testid: string
  onDo: () => void
}
function Deeds({ deeds }: { deeds: readonly Deed[] }) {
  return (
    <ul>
      {deeds.map(deed => (
        <li key={deed.testid}>
          <button type="button" disabled={deed.busy} data-testid={deed.testid} onClick={deed.onDo}>
            <Turning busy={deed.busy} icon={deed.icon} />
            <span>
              {deed.name}
              <small>{deed.text}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function LiveMenu({ turn, sync }: { turn: Turn; sync: SyncTurn }) {
  const { translate, span, when, site } = useWords()
  const running = site.run.startsWith('https://') ? site.run : ''
  const ask = async () => {
    const answered = await readAgain()
    if (answered === 'started') return
    say(answered === 'refused' ? translate('sync.refused') : translate('look.soon', { wait: span(answered.again) }))
  }
  const repos: Deed = {
    icon: 'branch',
    name: translate('look.repos'),
    text: translate(turn.reading ? 'look.reading' : 'look.repos.text'),
    busy: turn.reading,
    testid: 'live-ask',
    onDo: () => void ask(),
  }
  const saved: Deed = {
    icon: 'download',
    name: translate('look.results'),
    text: translate(sync.state === 'busy' ? 'sync.busy' : 'look.results.text'),
    busy: sync.state === 'busy',
    testid: 'nav-sync',
    onDo: () => void sync.start(),
  }
  const deeds = [...(site.refresh ? [repos] : []), ...(sync.state === 'none' ? [] : [saved])]
  return (
    <div ref={standOver} className="menu-box live-menu" role="dialog" aria-label={translate('look.what')}>
      <Automatic turn={turn} />
      {deeds.length > 0 && <Deeds deeds={deeds} />}
      <p className="live-foot">
        <span>{translate('updated', { when: when(site.updated) })}</span>
        {running && (
          <Link href={running} data-testid="live-run">
            {translate('sync.run')}
            <Icon name="out" />
          </Link>
        )}
      </p>
    </div>
  )
}
