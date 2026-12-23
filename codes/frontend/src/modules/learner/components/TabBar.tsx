// The tabs on one bar of glass that stays while the page passes under it. Once it stays it also says whose page this is,
// and another learner is one press away.
import { Icon } from '@/components/ui/icon'
import { Select } from '@/components/ui/select'
import { Turn, turnTo } from '@/components/ui/turn'
import { useMiddle, useStuck } from '@/lib/dom'
import type { Learner, Module } from '@/lib/dto'
import { nameParts } from '@/lib/results'
import { Link, withQuery } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Options } from '@/modules/learner/components/Options'
import type { TabProps } from '@/modules/learner/components/kit'
import { keepPlace, useKeptPlace } from '@/modules/learner/lib/place'
import { tabsOf, type Tab } from '@/modules/learner/lib/tabs'

interface TabBarProps {
  module: Module
  learner: Learner
  tab: Tab
  href: TabProps['href']
  /** the pointer is over a tab: it may be opened next */
  onNear: (tab: Tab) => void
}

export function TabBar({ module, learner, tab, href, onNear }: TabBarProps) {
  const { t, site } = useWords()
  const bar = useStuck<HTMLDivElement>('.tabs')
  const track = useMiddle<HTMLElement>(tab)
  useKeptPlace(bar)
  const linkTo = (id: string) => withQuery(`/learner/${id}`, new URLSearchParams(), { tab })
  const places = module.learners.map(one => ({ value: linkTo(one.id), label: one.name, face: { name: one.name, repo: one.repo } }))
  const here = linkTo(learner.id)
  const { name } = nameParts(learner.name)
  const onGo = () => {
    keepPlace(bar.current)
  }
  return (
    <div className="tab-row glass" id="tabs" ref={bar}>
      <i className="rim" aria-hidden="true" />
      <div className="tab-who">
        <Select
          look="here"
          label={t('trail.change', { name })}
          text={name}
          icon="user"
          options={places}
          value={[here]}
          testid="bar-who"
          onPick={([next]) => {
            turnTo(next, { places, here, onGo, keepScroll: true })
          }}
        />
        <Turn places={places} here={here} testid="bar-turn" onGo={onGo} keepScroll />
      </div>
      <nav className="seg tabs" aria-label={t('tabs')} ref={track}>
        {tabsOf(site).map(([key, icon]) => (
          <Link
            key={key}
            href={href({ tab: key })}
            aria-current={key === tab ? 'page' : undefined}
            data-testid={`learner-tab-${key}`}
            onPointerEnter={() => {
              onNear(key)
            }}
          >
            <Icon name={icon} />
            <span>{t(`tab.${key}`)}</span>
          </Link>
        ))}
      </nav>
      <Options />
    </div>
  )
}
