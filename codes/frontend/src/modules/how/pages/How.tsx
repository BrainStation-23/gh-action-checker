import '@/styles/how.css'
import '@/styles/how-rules.css'
import '@/styles/rule-book.css'
import { use } from 'react'
import { PageHead } from '@/components/ui/page-head'
import { GroupName } from '@/components/ui/titled'
import { Safe } from '@/components/ui/safe'
import { ask } from '@/lib/api'
import { usePageParts, type PagePart } from '@/lib/dock'
import { useTitle } from '@/lib/dom'
import { useWords } from '@/lib/words'
import { LockLine } from '@/modules/how/components/LockLine'
import { Rooms } from '@/modules/how/components/Rooms'
import { RuleBook } from '@/modules/how/components/RuleBook'
import { Scene } from '@/modules/how/components/Scene'
import { Sheets } from '@/modules/how/components/Sheets'
import { TimeChart } from '@/modules/how/components/TimeChart'
import { TryMarks } from '@/modules/how/components/TryMarks'

const PARTS: readonly PagePart[] = [
  ['way', 'route'],
  ['try', 'medal'],
  ['rules', 'rule'],
  ['lock', 'calendar'],
  ['settings', 'setting'],
  ['time', 'timer'],
  ['safe', 'shield'],
]

export default function How() {
  const { translate, lang } = useWords()
  const how = use(ask('how', lang))
  usePageParts('how', PARTS)
  useTitle(`${translate('nav.route')} · ${translate('app')}`)
  return (
    <main className="wrap how" id="page">
      <PageHead icon="route" title={translate('how.title')} lede={translate('how.lede')} />
      <Safe id="way" icon="route" title={translate('how.path')}>
        <Scene how={how} />
      </Safe>
      <div className="how-grid">
        <GroupName icon="percent">{translate('how.part.marks')}</GroupName>
        <Safe id="try" icon="medal" title={translate('how.try')} wide>
          <TryMarks rules={how.scoring} />
        </Safe>
        <Safe id="rules" icon="rule" title={translate('how.rules')} wide>
          <RuleBook how={how} />
        </Safe>
        <GroupName icon="play">{translate('how.part.runs')}</GroupName>
        <Safe id="lock" icon="calendar" title={translate('how.lock')}>
          <LockLine />
        </Safe>
        <Safe id="settings" icon="setting" title={translate('how.settings')}>
          <Sheets layers={how.layers} />
        </Safe>
        <Safe id="time" icon="timer" title={translate('how.time')}>
          <TimeChart how={how} />
        </Safe>
        <Safe id="safe" icon="shield" title={translate('how.safe')}>
          <Rooms how={how} />
        </Safe>
      </div>
    </main>
  )
}
