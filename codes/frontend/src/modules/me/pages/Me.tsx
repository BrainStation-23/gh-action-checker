// A learner's own page: their marks, what to fix first, and what each fix would give. The browser remembers whose it is.
import '@/styles/activity.css'
import '@/styles/asks.css'
import '@/styles/graphs.css'
import '@/styles/digests.css'
import '@/styles/me.css'
import { use } from 'react'
import { DigestShape } from '@/components/shapes/digest'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Joined } from '@/components/ui/joined'
import { ModulePick } from '@/components/ui/module-pick'
import { Safe } from '@/components/ui/safe'
import { ask, askDigest } from '@/lib/api'
import { useTitle } from '@/lib/dom'
import type { Learner, Module } from '@/lib/dto'
import { elsewhere } from '@/lib/joined'
import { useModule } from '@/lib/module'
import { go, Link, useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Fix } from '@/modules/me/components/Fix'
import { Who } from '@/modules/me/components/Who'
import { byId, keepMine, useMine } from '@/modules/me/lib/mine'
import Shifts from '@/modules/past/components/Shifts'
import { Pages } from '@/modules/reports/components/digest/Pages'

function Report({ module, learner }: { module: Module; learner: Learner }) {
  const { translate, lang } = useWords()
  const digest = use(askDigest('student', learner.id, lang))
  if (!digest) return <Empty icon="user" title={translate('dig.none')} />
  return <Pages digest={digest} instead={{ fix: part => <Fix key={learner.id} module={module} learner={learner} part={part} /> }} />
}

function Mine({ modules, person }: { modules: readonly Module[]; person: Learner }) {
  const { translate, site } = useWords()
  const turns = elsewhere(modules, person)
  const [module, choose] = useModule(
    turns.map(turn => turn.module),
    { replace: true, without: { learner: null } },
  )
  const learner = turns.find(turn => turn.module === module)?.learner
  if (!module || !learner) return null
  return (
    <>
      {turns.length > 1 && (
        <Joined>
          <ModulePick
            modules={turns.map(({ module: { key, title } }) => ({ key, title }))}
            value={module.key}
            onPick={choose}
            testid="me-module"
          />
        </Joined>
      )}
      <Safe key={learner.id} id="digest" icon="user" title={translate('nav.user')} shape={<DigestShape />}>
        <Report module={module} learner={learner} />
      </Safe>
      {site.past && (
        <Safe key={`why-${learner.id}`} id="why" icon="swap" title={translate('why.title')} wide>
          <Shifts learner={learner.id} />
        </Safe>
      )}
      <footer className="me-foot">
        <p>
          <Icon name="info" />
          {translate('me.open')}
        </p>
        <Link className="btn plain" href={`/learner/${learner.id}`} data-testid="me-whole">
          <Icon name="results" />
          <span>{translate('me.whole')}</span>
        </Link>
        <Button
          look="quiet"
          icon="undo"
          data-testid="me-change"
          onClick={() => {
            keepMine('')
            go('/me', { replace: true })
          }}
        >
          {translate('me.change')}
        </Button>
      </footer>
    </>
  )
}

export default function MyPage() {
  const { translate, lang } = useWords()
  const { query } = useRoute()
  const { modules } = use(ask('results', lang))
  const mine = useMine()
  useTitle(`${translate('nav.user')} · ${translate('app')}`)
  /* a link to somebody's page shows it and changes nothing this browser remembers */
  const person = byId(modules, query.get('learner') ?? '') ?? byId(modules, mine)
  return (
    <main className="wrap digest digest-student me" id="page" data-own="" tabIndex={-1}>
      {person ? <Mine modules={modules} person={person} /> : <Who modules={modules} />}
    </main>
  )
}
