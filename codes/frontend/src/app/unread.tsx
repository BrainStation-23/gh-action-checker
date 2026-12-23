// Files of the repo that are broken now: which ones, what is shown in their place, and reading them again.
import { useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { Again, SEEN_MS } from '@/components/ui/trouble'
import { refresh } from '@/lib/api'
import { TROUBLE_HUE } from '@/lib/trouble'
import { useWords } from '@/lib/words'

export function Unread() {
  const { translate, site } = useWords()
  const [busy, setBusy] = useState(false)
  const faults = Array.isArray(site.faults) ? site.faults : []
  if (!faults.length) return null
  const again = () => {
    setBusy(true)
    const seen = new Promise(done => {
      window.setTimeout(done, SEEN_MS)
    })
    void Promise.all([refresh(), seen]).finally(() => {
      setBusy(false)
    })
  }
  return (
    <aside className="unread wrap" aria-label={translate('unread.n', { n: faults.length })}>
      <details className="panel">
        <summary>
          <span className={`hue ${TROUBLE_HUE.garbled}`}>
            <Icon name="t-garbled" />
          </span>
          <span className="unread-says">
            <b>{translate('unread.n', { n: faults.length })}</b>
            <small>{translate('unread.text')}</small>
          </span>
          <Icon name="chevron" className="caret" />
        </summary>
        <ul>
          {faults.map(({ path, why }) => (
            <li key={path}>
              <Icon name="file" />
              <code>{path}</code>
              <span>{why}</span>
            </li>
          ))}
        </ul>
        <Again busy={busy} testid="unread-again" label={translate('unread.again')} onAgain={again} />
      </details>
    </aside>
  )
}
