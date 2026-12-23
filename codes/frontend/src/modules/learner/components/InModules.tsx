// The same person's marks in every module they handed in, and in all of them together.
import { use } from 'react'
import { Icon } from '@/components/ui/icon'
import { ask } from '@/lib/api'
import { useMiddle } from '@/lib/dom'
import type { Learner } from '@/lib/dto'
import { elsewhere, EVERY, overall } from '@/lib/joined'
import { Link } from '@/lib/router'
import { moduleIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'

export function InModules({ learner }: { learner: Learner }) {
  const { t, num, lang } = useWords()
  const turns = elsewhere(use(ask('results', lang)).modules, learner)
  const newest = turns.at(-1)
  const track = useMiddle<HTMLElement>(learner.id)
  if (!newest || turns.length < 2) return null
  return (
    <nav className="seg" ref={track} aria-label={t('average.modules')}>
      {turns.map(({ module, learner: one }) => (
        <Link
          key={module.key}
          href={`/learner/${one.id}`}
          aria-current={one.id === learner.id ? 'page' : undefined}
          data-testid={`learner-in-${module.key}`}
        >
          <Icon name={moduleIcon(module.key)} />
          <span>{module.title}</span>
          <b>{num(one.percent)}%</b>
        </Link>
      ))}
      <Link href={`/results?module=${EVERY}&open=${newest.learner.id}`} data-testid="learner-in-all">
        <Icon name={moduleIcon(EVERY)} />
        <span>{t('modules.all')}</span>
        <b>{num(overall(turns.map(turn => turn.learner)))}%</b>
      </Link>
    </nav>
  )
}
