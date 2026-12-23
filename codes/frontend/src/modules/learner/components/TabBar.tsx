// The tabs on one bar of glass that stays while the page passes under it. Once it stays it also says whose page this is,
// and another learner is one press away.
import { learnerChoices } from '@/lib/results'
import { Select } from '@/components/ui/select'
import { Strip } from '@/components/ui/strip'
import { Turn, turnTo } from '@/components/ui/turn'
import { useStuck } from '@/lib/dom'
import type { Learner, Module } from '@/lib/dto'
import { nameParts } from '@/lib/results'
import { withQuery } from '@/lib/router'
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
  const { translate, site } = useWords()
  const bar = useStuck<HTMLDivElement>('.tabs')
  useKeptPlace(bar)
  const linkTo = (id: string) => withQuery(`/learner/${id}`, new URLSearchParams(), { tab })
  const places = learnerChoices(module, linkTo)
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
          label={translate('trail.change', { name })}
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
      <Strip
        className="tabs"
        label={translate('tabs')}
        here={tab}
        stops={tabsOf(site).map(([key, icon]) => ({
          key,
          icon,
          href: href({ tab: key }),
          text: <span>{translate(`tab.${key}`)}</span>,
          testid: `learner-tab-${key}`,
          onNear: () => {
            onNear(key)
          },
        }))}
      />
      <Options />
    </div>
  )
}
