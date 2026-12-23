// The choice of a module: side by side while there are a few, a menu with a search once there are more.
import { Joined } from '@/components/ui/joined'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { Select } from '@/components/ui/select'
import { moduleIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'

const SIDE_BY_SIDE = 4

interface ModulePickProps {
  modules: readonly { key: string; title: string; learners?: readonly unknown[] }[]
  value: string
  onPick: (key: string) => void
  testid: string
}
export function ModulePick({ modules, value, onPick, testid }: ModulePickProps) {
  const { translate } = useWords()
  const options = modules.map(one => ({
    value: one.key,
    label: one.title,
    icon: moduleIcon(one.key),
    ...(one.learners && { count: one.learners.length }),
  }))
  if (options.length <= SIDE_BY_SIDE)
    return <Segments label={translate('modules')} testid={testid} value={value} onPick={onPick} options={options} />
  return (
    <Select
      label={translate('modules')}
      icon="folder"
      testid={testid}
      value={[value]}
      options={options}
      searchFrom={SIDE_BY_SIDE + 1}
      onPick={([next]) => {
        if (next && next !== value) onPick(next)
      }}
    />
  )
}

/** The pick, or the name of the only module there is. */
export function ModuleName({ module, ...rest }: Omit<ModulePickProps, 'value'> & { module: { key: string; title: string; week: string } }) {
  if (rest.modules.length > 1)
    return (
      <Joined>
        <ModulePick value={module.key} {...rest} />
      </Joined>
    )
  return (
    <p className="with-icon which">
      <Icon name="layers" />
      <span>{[module.title, module.week].filter(Boolean).join(' · ')}</span>
    </p>
  )
}
