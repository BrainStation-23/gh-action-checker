// The API as a file for another tool, each made by the server from the same description as this page.
import { Icon } from '@/components/ui/icon'
import { Popover } from '@/components/ui/popover'
import type { Collection } from '@/lib/dto'
import type { CollectionName } from '@/lib/enums.generated'
import { useWords } from '@/lib/words'

const LOGO: Readonly<Record<CollectionName, string>> = {
  postman: '/logos/postman.svg',
  'postman-here': 'home',
  'postman-server': 'server',
  insomnia: '/logos/mono/insomnia.svg',
  bruno: '/logos/bruno.svg',
  http: 'terminal',
  'openapi-json': 'b-openapi',
  'openapi-yaml': 'b-openapi',
}

export function Downloads({ collections }: { collections: readonly Collection[] }) {
  const { translate, lang } = useWords()
  return (
    <Popover label={translate('api.take')} icon="download" testid="api-take" set={false} className="takes-box">
      {close => (
        <ul>
          {collections.map(one => (
            <li key={one.name}>
              <a href={`/api/collections/${one.name}?lang=${lang}`} download data-testid={`api-take-${one.name}`} onClick={close}>
                <span className="well">
                  <Icon name={LOGO[one.name]} />
                </span>
                <b>{one.title}</b>
                <small>{one.text}</small>
                <Icon name="download" className="get" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  )
}
