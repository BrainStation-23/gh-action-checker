// When a whole page cannot be shown: the server is asked first, and only a server that answers leaves the trouble here.
import { useEffect, useState, type ReactNode } from 'react'
import { Bones } from '@/app/bones'
import { outageWords } from '@/app/outage'
import { Catch } from '@/components/ui/safe'
import { TroubleNote, type TroubleProps } from '@/components/ui/trouble'
import { suspect } from '@/lib/outage'
import { useRoute } from '@/lib/router'
import { kindOf } from '@/lib/trouble'

function PageTrouble(trouble: TroubleProps) {
  const [asking, setAsking] = useState(['offline', 'silent', 'server'].includes(kindOf(trouble.error)))
  useEffect(() => {
    if (!asking) return
    void suspect().then(down => {
      if (!down) setAsking(false)
    })
  }, [asking])
  if (asking) return <Bones />
  return (
    <main className="wrap" id="page">
      <section className="panel troubled whole">
        <h1>{outageWords().translate('broken')}</h1>
        <TroubleNote {...trouble} />
      </section>
    </main>
  )
}

/** Another address is another page: what broke on the last one is forgotten. */
export function Guard({ children }: { children: ReactNode }) {
  const { path } = useRoute()
  return (
    <Catch name="page" on={path} show={trouble => <PageTrouble {...trouble} />}>
      {children}
    </Catch>
  )
}
