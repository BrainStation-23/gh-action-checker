// Every address in a list that stays beside the chosen one, with a field that narrows it.
import { Icon } from '@/components/ui/icon'
import type { Endpoint } from '@/lib/dto'
import { API_PART } from '@/lib/enums.generated'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { PART_ICON } from '@/modules/api/lib/cases'
import { Method, Path } from '@/modules/api/components/Path'

interface Props {
  found: readonly Endpoint[]
  settings: number
  open: string
  find: string
  onFind: (find: string) => void
}
export function Addresses({ found, settings, open, find, onFind }: Props) {
  const { translate } = useWords()
  return (
    <aside className="addresses">
      <label className="field">
        <Icon name="search" />
        <input
          type="search"
          aria-label={translate('api.find')}
          placeholder={translate('api.find')}
          value={find}
          data-testid="api-find"
          onChange={event => {
            onFind(event.target.value)
          }}
        />
      </label>
      <nav className="slides" aria-label={translate('api.all')}>
        {API_PART.map(part => {
          const own = found.filter(one => one.tag === part)
          if (!own.length) return null
          return (
            <section key={part}>
              <h2>
                <Icon name={PART_ICON[part]} />
                {translate(`api.${part}`)}
              </h2>
              {own.map(one => (
                <Link
                  key={one.key}
                  href={`/endpoints?at=${one.key}`}
                  aria-current={one.key === open ? 'true' : undefined}
                  data-testid={`api-${one.key}`}
                >
                  <Method name={one.method} />
                  <Path path={one.path} />
                  <small>{one.title}</small>
                </Link>
              ))}
            </section>
          )
        })}
        {!found.length && !settings && <p className="none">{translate('api.find.none')}</p>}
        {find && settings > 0 && (
          <a href="#api-settings" className="to-settings">
            <Icon name="sliders" />
            {translate('api.find.settings', { n: settings })}
          </a>
        )}
      </nav>
    </aside>
  )
}
