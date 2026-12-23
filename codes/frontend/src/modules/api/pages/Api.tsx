// The API's own page: how the server is now, every address with its answers and edges, and the settings it runs with.
import '@/styles/api.css'
import { use, useDeferredValue, useEffect, useState } from 'react'
import { Empty } from '@/components/ui/feedback'
import { PageHead } from '@/components/ui/page-head'
import { Quiet, Safe } from '@/components/ui/safe'
import { askApi } from '@/lib/api'
import { useTitle } from '@/lib/dom'
import { hasAll } from '@/lib/has-all'
import { API_PART } from '@/lib/enums.generated'
import { useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Addresses } from '@/modules/api/components/Addresses'
import { Downloads } from '@/modules/api/components/Downloads'
import { Now } from '@/modules/api/components/Now'
import { One } from '@/modules/api/components/One'
import { SettingsList } from '@/modules/api/components/SettingsList'

const PHONE = '(max-width: 860px)'

function Listed() {
  const { translate, lang } = useWords()
  const { query } = useRoute()
  const { endpoints, settings, headers, collections } = use(askApi(lang))
  const [find, setFind] = useState('')
  const wanted = useDeferredValue(find.trim())
  const chosen = query.get('at') ?? ''
  const open = endpoints.find(one => one.key === chosen) ?? endpoints.find(one => one.tag === API_PART[0])
  const found = endpoints.filter(one =>
    hasAll(
      wanted,
      one.method,
      one.path,
      one.title,
      one.text,
      ...one.params.map(param => param.name),
      ...one.cases.flatMap(each => [String(each.status), each.title]),
    ),
  )
  const set = settings.filter(one => hasAll(wanted, one.name, one.text))
  /* on a phone the chosen address takes the place of the list */
  useEffect(() => {
    if (chosen && matchMedia(PHONE).matches) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [chosen])
  return (
    <main className="wrap api" id="page" data-open={chosen ? '' : undefined}>
      <PageHead icon="api" title={translate('api.title')} lede={translate('api.lede')}>
        <Quiet id="api-take">
          <Downloads collections={collections} />
        </Quiet>
      </PageHead>
      <Safe id="api-now" icon="pulse" title={translate('api.now')} look="line">
        <Now />
      </Safe>
      <div className="api-grid">
        <Safe id="api-list" icon="list" title={translate('api.all')}>
          <Addresses found={found} settings={set.length} open={open?.key ?? ''} find={find} onFind={setFind} />
        </Safe>
        {open && (
          <Safe id="api-one" icon="api" title={open.title}>
            <One endpoint={open} says={query.get('says') ?? ''} heads={headers} />
          </Safe>
        )}
      </div>
      {set.length > 0 && (
        <Safe id="api-settings" icon="sliders" title={translate('api.settings')}>
          <SettingsList list={set} />
        </Safe>
      )}
    </main>
  )
}

export default function Api() {
  const { translate, site } = useWords()
  useTitle(`${translate('nav.api')} · ${translate('app')}`)
  if (site.api) return <Listed />
  return (
    <main className="wrap" id="page">
      <Empty icon="api" title={translate('api.off.page')} />
    </main>
  )
}
