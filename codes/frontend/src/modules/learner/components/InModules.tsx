// The same person's marks in every module they handed in, and in all of them together.
import { use } from 'react'
import { Strip } from '@/components/ui/strip'
import { ask } from '@/lib/api'
import type { Learner } from '@/lib/dto'
import { elsewhere, EVERY, overall } from '@/lib/joined'
import { projectName } from '@/lib/results'
import { moduleIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'

export function InModules({ learner }: { learner: Learner }) {
  const words = useWords()
  const { translate, num, lang } = words
  const turns = elsewhere(use(ask('results', lang)).modules, learner)
  const newest = turns.at(-1)
  if (!newest || turns.length < 2) return null
  const share = (percent: number) => <b>{num(percent)}%</b>
  const stops = turns.map(({ module, learner: one }) => ({
    key: one.id,
    href: `/learner/${one.id}`,
    icon: moduleIcon(module.key),
    testid: `learner-in-${module.key}`,
    text: (
      <>
        <span>
          {module.title}
          <small>{projectName(words, module, one.project)}</small>
        </span>
        {share(one.percent)}
      </>
    ),
  }))
  const all = {
    key: EVERY,
    href: `/results?module=${EVERY}&open=${newest.learner.id}`,
    icon: moduleIcon(EVERY),
    testid: 'learner-in-all',
    text: (
      <>
        <span>
          {translate('modules.all')}
          <small>{translate('average.short')}</small>
        </span>
        {share(overall(turns.map(turn => turn.learner)))}
      </>
    ),
  }
  return <Strip className="in-modules" label={translate('modules')} here={learner.id} stops={[...stops, all]} />
}
