// The lock date on two weeks of invented commits. It can be moved, and the commit that is checked moves with it.
import { useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { addDays, today } from '@/lib/calendar'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'

const DAYS = 14
/** When they were made, in days from the first day shown. */
const COMMITS = [0.7, 2.4, 3.5, 5.3, 7.2, 8.7, 10.4, 12.1, 13.3]
const FIRST_LOCK = 8
/** a day in this many has its date under it */
const NAMED = 3

export function LockLine() {
  const { translate, date } = useWords()
  const [used, setUsed] = useState<'yes' | 'no'>('yes')
  const [lockDay, setAt] = useState(FIRST_LOCK)
  const [last] = useState(today)
  const dayAt = (place: number) => addDays(last, place - DAYS + 1)
  const locked = used === 'yes'
  const counted = locked ? COMMITS.filter(made => made < lockDay + 1) : COMMITS
  const checked = counted.at(-1)
  const later = COMMITS.length - counted.length
  const share = (days: number) => (days / DAYS) * 100
  const line = `lock: ${dayAt(lockDay)}`
  return (
    <Panel id="lock" icon="calendar" title={translate('how.lock')} note={translate('how.lock.text')}>
      <Segments
        label={translate('how.lock')}
        testid="lock-use"
        value={used}
        onPick={setUsed}
        options={[
          { value: 'yes', label: translate('how.lock.on'), icon: 'f-lock' },
          { value: 'no', label: translate('how.lock.off'), icon: 'commit' },
        ]}
      />
      <div
        className="lock-line"
        data-locked={locked || undefined}
        {...measured({ lock: share(lockDay + 1), checked: share(checked ?? 0) })}
      >
        <div className="made">
          <i className="branch" />
          <i className="branch counts" {...measured({ to: (checked ?? 0) / DAYS })} />
          {COMMITS.map(made => (
            <i
              key={made}
              className={`${made === checked ? 'push checked' : counted.includes(made) ? 'push counts' : 'push'} pc-left`}
              {...measured({ left: share(made) })}
            />
          ))}
          {checked !== undefined && (
            <span className="flagged">
              <Icon name="search" />
              {translate('how.lock.checked')}
            </span>
          )}
          {lockDay > DAYS / 5 && (
            <span className="tally" data-ours="">
              {translate('how.lock.count', { n: counted.length })}
            </span>
          )}
          {later > 0 && (
            <span className={lockDay > DAYS * 0.75 ? 'tally later turned' : 'tally later'}>
              {translate('how.lock.later', { n: later })}
            </span>
          )}
          <span className="pane">
            <Icon name="f-lock" />
          </span>
          <input
            type="range"
            min={0}
            max={DAYS - 1}
            value={lockDay}
            disabled={!locked}
            aria-label={translate('how.lock')}
            aria-valuetext={date(dayAt(lockDay), 'full')}
            data-testid="lock-day"
            onChange={event => {
              setAt(Number(event.target.value))
            }}
          />
        </div>
        <ol className="dates" aria-hidden="true">
          {Array.from({ length: DAYS }, (_, place) => (
            <li key={place}>{place % NAMED === 1 ? date(dayAt(place), 'short') : ''}</li>
          ))}
        </ol>
      </div>
      <p className="lock-code">
        {locked && (
          <span className="snippet">
            <Icon name="b-yaml" />
            <code>{line}</code>
            <CopyButton text={line} label={translate('copy.code')} />
          </span>
        )}
        <span>{translate(!locked ? 'how.lock.open' : checked === undefined ? 'how.lock.none' : 'how.lock.shut')}</span>
      </p>
    </Panel>
  )
}
