// A drawn report: a group for those who lead it, or one person for that person. The server makes the whole of it, so the
// page and every file say the same.
import { use, useEffect } from 'react'
import { DigestShape } from '@/components/shapes/digest'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Quiet, Safe } from '@/components/ui/safe'
import { ask, askDigest } from '@/lib/api'
import { useTitle } from '@/lib/dom'
import type { Module } from '@/lib/dto'
import type { DigestName } from '@/lib/enums.generated'
import { moduleOf } from '@/lib/module'
import { nameParts } from '@/lib/results'
import { go, useRoute } from '@/lib/router'
import { moduleIcon } from '@/lib/signs'
import { useHidden } from '@/lib/veil'
import { useWords } from '@/lib/words'
import { DigestBar } from '@/modules/reports/components/digest/Bar'
import { Pages } from '@/modules/reports/components/digest/Pages'
import { People } from '@/modules/reports/components/digest/People'
import { digestLink, digestOf } from '@/modules/reports/lib/digest'
import { usePaperLook } from '@/modules/reports/lib/paper'
import '@/styles/activity.css'
import '@/styles/graphs.css'
import '@/styles/digests.css'

const placesOf = (name: DigestName, modules: readonly Module[]) =>
  name === 'group'
    ? modules.map(one => ({ value: digestLink(name, one.key), label: one.title, icon: moduleIcon(one.key), count: one.learners.length }))
    : modules.flatMap(module =>
        module.learners.map(one => ({
          value: digestLink(name, one.id),
          label: nameParts(one.name).name,
          face: { name: one.name, repo: one.repo },
          ...(modules.length > 1 && { group: module.title }),
        })),
      )

function Body({ name, subject }: { name: DigestName; subject: string }) {
  const { translate, lang } = useWords()
  const digest = use(askDigest(name, subject, lang))
  const hidden = useHidden() && name === 'student'
  useTitle(`${digest && !hidden ? `${digest.title} · ` : ''}${translate(`dig.${name}`)} · ${translate('app')}`)
  if (!digest)
    return (
      <Empty icon="user" title={translate('dig.none')}>
        <Button
          icon="report"
          onClick={() => {
            go('/reports')
          }}
        >
          {translate('nav.report')}
        </Button>
      </Empty>
    )
  return <Pages digest={digest} />
}

export default function Digest({ name }: { name: DigestName }) {
  const { translate, lang } = useWords()
  const { query } = useRoute()
  const { modules } = use(ask('results', lang))
  usePaperLook()
  const subject = digestOf(name, query) || (name === 'group' ? (moduleOf(modules, query)?.key ?? '') : '')
  useEffect(() => {
    if (!subject) document.title = `${translate(`dig.${name}`)} · ${translate('app')}`
  }, [subject, name, translate])
  return (
    <main className={`wrap digest digest-${name}`} id="page" data-own={name === 'student' ? '' : undefined} tabIndex={-1}>
      <i className="digest-top" aria-hidden="true" />
      <Quiet id="digest-bar">
        <DigestBar name={name} subject={subject} places={placesOf(name, modules)} />
      </Quiet>
      {subject ? (
        <Safe id="digest" icon="report" title={translate(`dig.${name}`)} shape={<DigestShape />}>
          <Body name={name} subject={subject} />
        </Safe>
      ) : (
        <Safe id="digest-people" icon="people" title={translate('dig.pick')}>
          <People modules={modules} />
        </Safe>
      )}
    </main>
  )
}
