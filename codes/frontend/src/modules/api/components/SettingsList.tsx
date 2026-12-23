// The settings the server runs with; what differs from the usual value stands out.
import { Icon } from '@/components/ui/icon'
import type { Setting } from '@/lib/dto'
import { useWords } from '@/lib/words'

export function SettingsList({ list }: { list: readonly Setting[] }) {
  const { translate, digits } = useWords()
  const said = (value: Setting['value']) => (typeof value === 'boolean' ? translate(value ? 'api.on' : 'api.off') : digits(value))
  return (
    <section className="api-part settings" id="api-settings">
      <h2 className="with-icon">
        <Icon name="sliders" />
        {translate('api.settings')}
      </h2>
      <p>{translate('api.settings.text')}</p>
      <dl>
        {list.map(one => (
          <div key={one.name} data-changed={one.value !== one.usual || undefined}>
            <dt>
              <code>{one.name}</code>
            </dt>
            <dd>{one.text}</dd>
            <dd className="now-set">
              <b>{said(one.value)}</b>
              {one.value !== one.usual && (
                <small>
                  {translate('api.usual')} {said(one.usual)}
                </small>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
