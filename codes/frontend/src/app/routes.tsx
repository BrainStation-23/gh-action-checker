// The pages by the first part of the address. A new page is one entry here and one in NAV when it has a tab.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { Empty } from '@/components/ui/feedback'
import { useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'

/** A page gets what follows its name in the address: a learner's id, a document's key. */
export interface PageProps {
  id: string
}
type Page = LazyExoticComponent<ComponentType<PageProps>>

const PAGES: Readonly<Record<string, Page>> = {
  '': lazy(() => import('@/modules/results/pages/Results')),
  learner: lazy(() => import('@/modules/learner/pages/Learner')),
  activity: lazy(() => import('@/modules/activity/pages/Activity')),
  how: lazy(() => import('@/modules/how/pages/How')),
  guide: lazy(() => import('@/modules/guide/pages/Guide')),
  paper: lazy(() => import('@/modules/paper/pages/Paper')),
  docs: lazy(() => import('@/modules/docs/pages/Read')),
}

export const NAV = [
  { href: '/', icon: 'results' },
  { href: '/activity', icon: 'pulse' },
  { href: '/how', icon: 'route' },
  { href: '/guide', icon: 'sign' },
  { href: '/paper', icon: 'paper' },
] as const

function Missing() {
  const { t } = useWords()
  return (
    <main className="wrap" id="page">
      <Empty icon="map" title={t('missing.title')}>
        <p>{t('missing.text')}</p>
      </Empty>
    </main>
  )
}

export function Routed() {
  const { path } = useRoute()
  const [, name = '', ...rest] = path.split('/')
  const id = rest.join('/')
  const Page = PAGES[name]
  return Page ? <Page key={`${name}/${id}`} id={id} /> : <Missing />
}
