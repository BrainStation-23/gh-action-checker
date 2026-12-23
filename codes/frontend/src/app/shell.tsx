import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { Dock } from '@/app/dock'
import { Finder } from '@/app/finder'
import { Footer } from '@/app/footer'
import { Menu, Pages } from '@/app/menu'
import { helpOf, isHere, PHONE_TABS, tabsOf, warm, type Place } from '@/app/routes'
import { Live } from '@/app/live'
import { Trail } from '@/app/trail'
import { Fresh } from '@/app/fresh'
import { Unread } from '@/app/unread'
import { Icon, Mark } from '@/components/ui/icon'
import { Lens } from '@/components/ui/lens'
import { Quiet } from '@/components/ui/safe'
import { Tip } from '@/components/ui/tip'
import { Toast } from '@/components/ui/toast'
import type { Lang } from '@/lib/enums.generated'
import { remember, useDismiss } from '@/lib/dom'
import { standOver } from '@/lib/over'
import { followPointer } from '@/lib/glint'
import { arrive, Link, useRoute } from '@/lib/router'
import { useKeptScope, useWayTo } from '@/lib/scope'
import { flipTheme } from '@/lib/theme'
import { useWords } from '@/lib/words'

/* A link the pointer or the keyboard reaches has its page fetched before the click. */
function useWarmLinks(lang: Lang) {
  useEffect(() => {
    const reach = (event: Event) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (link?.origin === location.origin && link.pathname !== location.pathname) warm(link, lang)
    }
    const stop = new AbortController()
    for (const name of ['pointerover', 'focusin']) document.addEventListener(name, reach, { passive: true, signal: stop.signal })
    return () => {
      stop.abort()
    }
  }, [lang])
}

/** The line under the window's edge while the next page is on its way. */
function Travel() {
  const { path } = useRoute()
  useLayoutEffect(arrive, [path])
  return <div className="travel" aria-hidden="true" />
}

function Tab({ href, icon, short = false }: Place & { short?: boolean }) {
  const { t, has } = useWords()
  const { path } = useRoute()
  const wayTo = useWayTo()
  return (
    <Link href={wayTo(href)} aria-current={isHere(href, path) ? 'page' : undefined} data-testid={`nav-${icon}`}>
      <Icon name={icon} />
      <span>{t(short && has(`nav.${icon}.short`) ? `nav.${icon}.short` : `nav.${icon}`)}</span>
    </Link>
  )
}

/** The pages that explain the site, under one word. */
function Help() {
  const { t, site } = useWords()
  const { path } = useRoute()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const places = helpOf(site)
  return (
    <div className="nav-help" ref={box}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-current={places.some(place => isHere(place.href, path)) || path.startsWith('/docs') ? 'page' : undefined}
        data-testid="nav-help"
        onClick={() => {
          setOpen(!open)
        }}
      >
        <Icon name="help" />
        <span>{t('nav.help')}</span>
        <Icon name="chevron" className="caret" />
      </button>
      {open && (
        <div ref={standOver} className="menu-box menu-pages">
          <Pages places={places} from="help" onGo={close} />
        </div>
      )}
    </div>
  )
}

function Nav() {
  const { t, site } = useWords()
  return (
    <nav className="nav" aria-label={t('nav.label')}>
      {tabsOf(site).map(place => (
        <Tab key={place.href} {...place} />
      ))}
      <Help />
    </nav>
  )
}

/** A phone's tabs, with the rest of the site behind the last one. */
function TabBar({ onMenu }: { onMenu: () => void }) {
  const { t, site } = useWords()
  const { path } = useRoute()
  const tabs = tabsOf(site).slice(0, PHONE_TABS)
  const elsewhere = !tabs.some(({ href }) => isHere(href, path))
  return (
    <nav className="tabbar glass" style={{ '--tabs': tabs.length + 1 }} aria-label={t('nav.label')}>
      <i className="rim" aria-hidden="true" />
      {tabs.map(place => (
        <Tab key={place.href} {...place} short />
      ))}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-current={elsewhere ? 'page' : undefined}
        data-testid="nav-menu-tab"
        onClick={onMenu}
      >
        <Icon name="menu" />
        <span>{t('menu')}</span>
      </button>
    </nav>
  )
}

interface SwitchesProps {
  other: Lang
  onLang: () => void
  /** with its words, inside the menu */
  named?: boolean
}
function Switches({ other, onLang, named = false }: SwitchesProps) {
  const { t } = useWords()
  const place = named ? 'menu' : 'nav'
  return (
    <>
      <button
        type="button"
        className="btn quiet switch"
        lang={other}
        aria-label={t('lang.switch')}
        data-testid={`${place}-lang`}
        onClick={onLang}
      >
        <Icon name="lang" />
        <span>{t('lang.other')}</span>
      </button>
      <button
        type="button"
        className={`btn quiet theme switch ${named ? '' : 'square'}`}
        aria-label={t('theme')}
        data-testid={`${place}-theme`}
        onClick={event => {
          flipTheme(event.currentTarget)
        }}
      >
        <Icon name="sun" />
        <Icon name="moon" />
        {named && <span>{t('theme')}</span>}
      </button>
    </>
  )
}

/** What helps and is missed by nobody when it breaks. */
const EXTRAS = [
  ['lens', Lens],
  ['toast', Toast],
  ['fresh', Fresh],
  ['tip', Tip],
] as const

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useWords()
  const [menu, setMenu] = useState(false)
  const closeMenu = useCallback(() => {
    setMenu(false)
  }, [])
  const openMenu = () => {
    setMenu(true)
  }
  useWarmLinks(lang)
  useKeptScope()
  useEffect(followPointer, [])
  const other = lang === 'en' ? 'bn' : 'en'
  const swap = () => {
    remember('gac-lang', other)
    setLang(other)
  }
  return (
    <>
      <a className="skip" href="#page">
        {t('skip')}
      </a>
      <header className="top glass">
        <i className="rim" aria-hidden="true" />
        <Link className="brand" href="/" aria-label={t('app')}>
          <Mark />
          <b>{t('app')}</b>
        </Link>
        <Nav />
        <div className="tools">
          <Finder
            onAct={(action, from) => {
              if (action === 'lang') swap()
              else flipTheme(from)
            }}
          />
          <Quiet id="live">
            <Live />
          </Quiet>
          <Switches other={other} onLang={swap} />
          <button
            type="button"
            className="btn quiet menu-open"
            aria-label={t('menu')}
            aria-haspopup="dialog"
            aria-expanded={menu}
            data-testid="nav-menu"
            onClick={openMenu}
          >
            <Icon name="menu" />
            <span>{t('menu')}</span>
          </button>
        </div>
      </header>
      <Quiet id="trail-row">
        <Trail />
      </Quiet>
      <Quiet id="unread">
        <Unread />
      </Quiet>
      {children}
      <Footer />
      <Menu open={menu} onClose={closeMenu}>
        <Switches other={other} onLang={swap} named />
      </Menu>
      <Dock />
      <TabBar onMenu={openMenu} />
      <Travel />
      {EXTRAS.map(([id, Extra]) => (
        <Quiet key={id} id={id}>
          <Extra />
        </Quiet>
      ))}
    </>
  )
}
