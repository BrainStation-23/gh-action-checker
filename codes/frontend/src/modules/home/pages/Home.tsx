// The first page: what is checked in one picture, where everything is, and what to look at first.
import '@/styles/home.css'
import { use } from 'react'
import { BlockRing } from '@/components/charts/BlockRing'
import { PushesShape } from '@/components/shapes/tabs'
import { NoLearners } from '@/components/ui/no-learners'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { Safe } from '@/components/ui/safe'
import { ModulePick } from '@/components/ui/module-pick'
import { ask } from '@/lib/api'
import type { Module } from '@/lib/dto'
import { useTitle } from '@/lib/dom'
import { FINDER_KEYS, openFinder, warmsFinder } from '@/lib/finder'
import { categoryOf, itemIcon } from '@/lib/results'
import { useModule } from '@/lib/module'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Blockers, Pushes } from '@/modules/home/components/Latest'
import { Places } from '@/modules/home/components/Places'

/** What is checked and what each check is worth: the rules, and nobody's marks. */
function RuleRing({ module }: { module: Module }) {
  const { t, num, full, site } = useWords()
  const { items } = module.scoring
  const most = Math.max(1, ...items.map(item => item.marks))
  if (!items.length) return null
  const ranked = items.toSorted((one, two) => two.marks - one.marks)
  return (
    <>
      <BlockRing
        label={t('home.ring')}
        blocks={ranked.map(item => {
          const [icon, worth] = [itemIcon(site, item.key), t('marks.n', { n: item.marks })]
          return {
            key: item.key,
            label: `${item.title}: ${worth}`,
            icon,
            figure: num(item.marks),
            share: item.marks / most,
            href: `/how#item-${item.key}`,
            card: { title: item.title, value: worth, note: categoryOf(module, item.category).note ?? '', icon },
          }
        })}
      >
        <b className="figure">
          <Rolling text={full(items.reduce((sum, item) => sum + item.marks, 0))} counts />
        </b>
        <span>{t('home.sum', { n: items.length })}</span>
      </BlockRing>
      <ul className="ring-names" aria-label={t('home.ring')}>
        {ranked.map(item => (
          <li key={item.key}>
            <Link href={`/how#item-${item.key}`} data-testid={`home-rule-${item.key}`}>
              <Icon name={itemIcon(site, item.key)} />
              {item.title}
              <b>
                <Rolling text={num(item.marks)} />
              </b>
            </Link>
          </li>
        ))}
      </ul>
      <p className="ring-says-how">{t('home.ring.text')}</p>
    </>
  )
}

interface HeroProps {
  modules: readonly Module[]
  module: Module
  onModule: (key: string) => void
}
function Hero({ modules, module, onModule }: HeroProps) {
  const { t, ago, site } = useWords()
  return (
    <section className="hero">
      <div className="hero-says">
        <h1>{t('home.lead')}</h1>
        <p>{t('home.text')}</p>
        <button type="button" className="hero-find glass" data-testid="home-find" {...warmsFinder} onClick={openFinder}>
          <i className="rim" aria-hidden="true" />
          <Icon name="search" />
          <span>{t('home.find')}</span>
          <kbd aria-hidden="true">{FINDER_KEYS}</kbd>
        </button>
        <nav className="hero-goes" aria-label={t('home.quick')}>
          <Link className="btn solid" href={`/results?module=${module.key}`} data-testid="home-results-go">
            <Icon name="results" />
            <span>{t('home.go')}</span>
          </Link>
          <Link className="btn plain" href="/how" data-testid="home-how-go">
            <Icon name="route" />
            <span>{t('nav.route')}</span>
          </Link>
        </nav>
        <p className="hero-when">
          <Icon name="clock" />
          {t('home.checked', { ago: ago(site.updated) })}
        </p>
      </div>
      <div className="hero-ring">
        <ModulePick modules={modules} value={module.key} onPick={onModule} testid="home-module" />
        <Safe id="ring" icon="target" title={t('home.ring')} look="part">
          <RuleRing module={module} />
        </Safe>
      </div>
    </section>
  )
}

export default function Home() {
  const { t, lang, site } = useWords()
  const { modules } = use(ask('results', lang))
  const [module, onModule] = useModule(modules, { replace: true })
  useTitle(t('app'))
  if (!module)
    return (
      <main className="wrap" id="page">
        <NoLearners icon="results" />
      </main>
    )
  return (
    <main className="wrap home" id="page">
      <Hero modules={modules} module={module} onModule={onModule} />
      <Places module={module} />
      <div className="home-pair">
        <Blockers module={module} />
        {site.activity && (
          <Safe id="pushes" icon="commit" title={t('home.pushes')} shape={<PushesShape />}>
            <Pushes learners={module.learners} />
          </Safe>
        )}
      </div>
    </main>
  )
}
