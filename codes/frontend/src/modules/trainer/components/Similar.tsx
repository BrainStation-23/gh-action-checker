// Which repos of a module hold the same lines. Each pair is two bars from one middle: how much of each repo the other has too.
import { use, useEffect, useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { ModulePick } from '@/components/ui/module-pick'
import { Safe } from '@/components/ui/safe'
import { ask, askTrainer, refresh } from '@/lib/api'
import type { AlikeModule, AlikePair, AlikeSide, Learner, Module } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { useModule } from '@/lib/module'
import { TRAINER_PART } from '@/lib/trainer-key'
import { nameParts } from '@/lib/results'
import { go, useRoute, withQuery } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Beside } from '@/modules/trainer/components/Beside'

/** So many small overlaps are shown at first. */
const FEW = 4
/** The bars fill their half at this share, or at the largest one when it is more: a tiny overlap has to look tiny. */
const LEAST_WHOLE = 0.1

const idOf = ({ sides }: AlikePair) => sides.map(side => side.learner).join('+')

function Side({ side, learner, whole }: { side: AlikeSide; learner: Learner | undefined; whole: number }) {
  const { translate, num } = useWords()
  const name = learner?.name ?? side.learner
  return (
    <span className="alike-side">
      <Avatar name={name} repo={learner?.repo ?? ''} size="sm" />
      <span className="alike-who">
        <b data-tells="person">{nameParts(name).name}</b>
        <small>{translate('alike.of', { share: `${num(side.share * 100)}%` })}</small>
      </span>
      <span className="alike-track" aria-hidden="true">
        <i className="as-wide" {...measured({ v: Math.min(1, side.share / whole) })} />
      </span>
    </span>
  )
}

interface PairsProps {
  pairs: readonly AlikePair[]
  module: Module
  whole: number
  open: string
  onOpen: (pair: AlikePair | null) => void
}
function Pairs({ pairs, module, whole, open, onOpen }: PairsProps) {
  const { translate } = useWords()
  const people = new Map(module.learners.map(one => [one.id, one]))
  return (
    <ul className="alike-pairs">
      {pairs.map(pair => {
        const id = idOf(pair)
        const isOpen = id === open
        const [one, other] = pair.sides
        if (!one || !other) return null
        const lines = Math.min(one.lines, other.lines)
        const faces = pair.sides.map(side => people.get(side.learner))
        return (
          <li key={id} data-look={pair.look || undefined} data-open={isOpen || undefined}>
            <button
              type="button"
              aria-expanded={isOpen}
              data-testid="alike-pair"
              onClick={() => {
                onOpen(isOpen ? null : pair)
              }}
            >
              <Side side={one} learner={faces[0]} whole={whole} />
              <span className="alike-count">{translate('alike.lines', { n: lines })}</span>
              <Side side={other} learner={faces[1]} whole={whole} />
              <Icon name="chevron" className="caret" />
            </button>
            {isOpen && (
              <Safe id="beside" icon="columns" title={translate('alike.open')} look="bare">
                <Beside one={one.learner} other={other.learner} names={faces.map((face, place) => face?.name ?? pair.sides[place]?.learner ?? '')} />
              </Safe>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** The answer in one sentence, before any list. */
function Verdict({ found }: { found: AlikeModule }) {
  const { translate, num, full } = useWords()
  const worth = found.pairs.filter(pair => pair.look).length
  const most = Math.max(0, ...found.pairs.flatMap(pair => pair.sides.map(side => side.share)))
  const says = () => {
    if (!found.compared) return ''
    if (!found.pairs.length) return translate('alike.calm.none', { pairs: full(found.compared), run: found.run })
    return translate('alike.calm.most', { pairs: full(found.compared), most: `${num(most * 100)}%` })
  }
  const title = () => {
    if (!found.compared) return translate('alike.few')
    return worth ? translate('alike.found', { n: worth }) : translate('alike.calm')
  }
  return (
    <div className="alike-says" data-look={worth > 0 || undefined}>
      <span className="disc">
        <Icon name={worth ? 'eye' : 's-pass'} />
      </span>
      <p>
        <b>{title()}</b>
        {says()}
      </p>
    </div>
  )
}

function Found({ found, module }: { found: AlikeModule; module: Module }) {
  const { translate } = useWords()
  const { path, query } = useRoute()
  const [all, setAll] = useState(false)
  const open = `${query.get('one') ?? ''}+${query.get('two') ?? ''}`
  const onOpen = (pair: AlikePair | null) => {
    const [one, two] = pair?.sides ?? []
    go(withQuery(path, query, { module: module.key, one: one?.learner, two: two?.learner }), { replace: true, keepScroll: true })
  }
  const worth = found.pairs.filter(pair => pair.look)
  const small = found.pairs.filter(pair => !pair.look)
  const shown = all ? small : small.filter((pair, place) => place < FEW || idOf(pair) === open)
  const whole = Math.max(LEAST_WHOLE, ...found.pairs.flatMap(pair => pair.sides.map(side => side.share)))
  const missing = module.learners.filter(one => found.missing.includes(one.id))
  const list = { module, whole, open, onOpen }
  return (
    <>
      <Verdict found={found} />
      {worth.length > 0 && (
        <section>
          <h3>{translate('alike.look')}</h3>
          <Pairs pairs={worth} {...list} />
        </section>
      )}
      {small.length > 0 && (
        <section>
          <h3>
            {translate('alike.rest')} <small>{translate('alike.rest.text')}</small>
          </h3>
          <Pairs pairs={shown} {...list} />
          {small.length > shown.length && (
            <Button
              look="quiet"
              icon="down"
              data-testid="alike-all"
              onClick={() => {
                setAll(true)
              }}
            >
              {translate('alike.all', { n: small.length })}
            </Button>
          )}
        </section>
      )}
      {missing.length > 0 && (
        <p className="alike-missing">
          <AvatarStack people={missing} title={translate('alike.missing', { n: missing.length })} />
          {translate('alike.missing', { n: missing.length })}
        </p>
      )}
      <p className="alike-fair">
        <Icon name="info" />
        {translate('alike.fair')}
      </p>
    </>
  )
}

const LOOK_MS = 4000
/** The repos are still being read: it asks again until they are. */
function Waiting() {
  const { translate } = useWords()
  useEffect(() => {
    const timer = window.setInterval(() => void refresh([`${TRAINER_PART}alike`]), LOOK_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [])
  return (
    <p className="reading busy">
      <Icon name="sync" />
      {translate('alike.waiting')}
    </p>
  )
}

export function Similar() {
  const { translate, lang } = useWords()
  const { modules: found } = use(askTrainer('alike'))
  const modules = use(ask('results', lang)).modules.filter(module => module.learners.length > 0)
  const [module, choose] = useModule(modules, { replace: true, without: { one: null, two: null } })
  const here = module && found[module.key]
  return (
    <Panel id="alike" icon="files" title={translate('alike')} note={translate('alike.text', { n: here?.run ?? 6 })} wide>
      {modules.length > 1 && module && <ModulePick modules={modules} value={module.key} onPick={choose} testid="alike-module" />}
      {module && here ? (
        <Found key={module.key} found={here} module={module} />
      ) : (
        <Waiting />
      )}
    </Panel>
  )
}
