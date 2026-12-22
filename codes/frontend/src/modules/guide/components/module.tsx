// Which module a page shows: the one in the address, else the one running now.
import { go } from '@/lib/router'
import type { GuideModule } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'

export function useModule(modules: GuideModule[], key: string | null): GuideModule {
  const found = modules.find(one => one.key === key) ?? modules.find(one => one.active) ?? modules[0]
  if (!found) throw new Error('no module has a guide yet')
  return found
}
export function ModulePick({
  modules,
  module,
  href,
  testid,
}: {
  modules: GuideModule[]
  module: GuideModule
  href: (key: string) => string
  testid: string
}) {
  const { t } = useWords()
  if (modules.length < 2)
    return (
      <p className="with-icon which">
        <Icon name="layers" />
        {module.title}
        {module.week && ` · ${module.week}`}
      </p>
    )
  return (
    <Segments
      label={t('module')}
      testid={testid}
      value={module.key}
      onPick={key => {
        go(href(key), { replace: true, keepScroll: true })
      }}
      options={modules.map(one => ({ value: one.key, label: one.title }))}
    />
  )
}
