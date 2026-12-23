// The first page: what is checked in one picture, where everything is, and what to look at first.
import '@/styles/home.css'
import { use } from 'react'
import { BlockRing } from '@/components/charts/BlockRing'
import { PushesShape } from '@/components/shapes/tabs'
import { NoLearners } from '@/components/ui/no-learners'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { Safe } from '@/components/ui/safe'
import { Swell } from '@/components/ui/swell'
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
import { Orb } from '@/modules/home/components/Orb'
import { Places } from '@/modules/home/components/Places'

/** What is checked and what each check is worth: the rules, and nobody's marks. */
function RuleRing({ module }: { module: Module }) {
  const { translate, num, full, site } = useWords()
  const { items } = module.scoring
  const most = Math.max(1, ...items.map(item => item.marks))
  if (!items.length) return null
  const ranked = items.toSorted((one, two) => two.marks - one.marks)
  return (
    <>
      <BlockRing
        label={translate('home.ring')}
        blocks={ranked.map(item => {
          const [icon, worth] = [itemIcon(site, item.key), translate('marks.n', { n: item.marks })]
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
        <span>{translate('home.sum', { n: items.length })}</span>
      </BlockRing>
      <ul className="ring-names" aria-label={translate('home.ring')}>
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
      <p className="ring-says-how">{translate('home.ring.text')}</p>
    </>
  )
}

interface HeroProps {
  modules: readonly Module[]
  module: Module
  onModule: (key: string) => void
}
function Hero({ modules, module, onModule }: HeroProps) {
  const { translate, lang } = useWords()
  const lead = translate('home.lead')
  return (
    <section className="hero">
      <div className="hero-says">
        {/* Bangla letters join: they are never set one by one */}
        <Swell text={lead} lang={lang} />
        <p>{translate('home.text')}</p>
        <button type="button" className="hero-find glass" data-testid="home-find" {...warmsFinder} onClick={openFinder}>
          <i className="rim" aria-hidden="true" />
          <Icon name="search" />
          <span>{translate('home.find')}</span>
          <kbd aria-hidden="true">{FINDER_KEYS}</kbd>
        </button>
        <nav className="hero-goes" aria-label={translate('home.quick')}>
          <Link className="btn solid" href={`/results?module=${module.key}`} data-testid="home-results-go">
            <Icon name="results" />
            <span>{translate('home.go')}</span>
          </Link>
          <Link className="btn plain" href="/how" data-testid="home-how-go">
            <Icon name="route" />
            <span>{translate('nav.route')}</span>
          </Link>
        </nav>
        <Orb />
      </div>
      <div className="hero-ring">
        <ModulePick modules={modules} value={module.key} onPick={onModule} testid="home-module" />
        <Safe id="ring" icon="target" title={translate('home.ring')} look="part">
          <RuleRing module={module} />
        </Safe>
      </div>
    </section>
  )
}

export default function Home() {
  const { translate, lang, site } = useWords()
  const { modules } = use(ask('results', lang))
  const [module, onModule] = useModule(modules, { replace: true })
  useTitle(translate('app'))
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
          <Safe id="pushes" icon="commit" title={translate('home.pushes')} shape={<PushesShape />}>
            <Pushes learners={module.learners} />
          </Safe>
        )}
      </div>
    </main>
  )
}
