// Who may do what: the jobs that run a learner's code hold no key, and the job that writes runs no such code.
import { Panel } from '@/components/charts/panel'
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { How } from '@/lib/dto'
import { useWords } from '@/lib/words'

export function Rooms({ how }: { how: How }) {
  const { translate, site } = useWords()
  return (
    <Panel id="safe" icon="shield" title={translate('how.safe')} note={translate('how.safe.text')}>
      <ol className="rooms">
        {how.rooms.map(({ key, jobs, sign, shut }) => (
          <li key={key} className={key}>
            <span className={shut ? 'door no-key' : 'door'}>
              <Icon name={sign} />
            </span>
            <b>{translate(`how.room.${key}`)}</b>
            <small>{translate(`how.room.${key}.text`)}</small>
            <ul>
              {jobs
                .filter(job => how.stops[job])
                .map(job => (
                  <li key={job}>
                    <Icon name={site.flow.icons[job] ?? 'play'} />
                    {how.stops[job]?.title}
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
      <ul className="chips">
        {how.safe.map(([note, icon]) => (
          <li
            key={note}
            className="chip"
            tabIndex={0}
            {...callout({ title: translate(`how.safe.${note}`), note: translate(`how.safe.${note}.text`), icon })}
          >
            <Icon name={icon} />
            {translate(`how.safe.${note}`)}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
