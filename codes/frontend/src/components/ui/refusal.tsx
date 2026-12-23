// The code host's own no, in the site's words: what it said, what that means, asking again, and the way to it.
import { useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { Again, Notice, SEEN_MS } from '@/components/ui/trouble'
import type { HostSays } from '@/lib/enums.generated'
import type { Trouble as HostTrouble } from '@/lib/host'
import type { Trouble } from '@/lib/trouble'
import { useWords } from '@/lib/words'

type Said = HostSays | HostTrouble
const KIND: Readonly<Record<Said, Trouble['kind']>> = {
  ready: 'absent',
  missing: 'absent',
  empty: 'absent',
  sign_in: 'absent',
  limit: 'silent',
  silent: 'silent',
  offline: 'silent',
  failed: 'server',
}
const SIGN: Readonly<Partial<Record<Said, string>>> = { sign_in: 'key', limit: 'timer', empty: 'commit' }

interface RefusalProps {
  says: Said
  title: string
  why: string
  /** the same thing on the code host */
  page: string
  busy?: boolean
  testid: string
  onAgain: () => void
}
export function Refusal({ says, title, why, page, busy = false, testid, onAgain }: RefusalProps) {
  const { translate, site } = useWords()
  const [pressed, setPressed] = useState(false)
  const icon = SIGN[says]
  const again = () => {
    setPressed(true)
    window.setTimeout(() => {
      setPressed(false)
    }, SEEN_MS)
    onAgain()
  }
  return (
    <Notice kind={KIND[says]} {...(icon && { icon })} title={title} why={why} busy={busy || pressed}>
      <div className="trouble-goes">
        <Again busy={busy || pressed} testid={testid} onAgain={again} />
        <a className="btn quiet" href={page} target="_blank" rel="noopener noreferrer">
          <Icon name={site.host.icon} />
          <span>{translate('gh.open')}</span>
        </a>
      </div>
    </Notice>
  )
}
