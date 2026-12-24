import { useCallback, useEffect, useLayoutEffect, useRef, useState, use, type ReactNode } from 'react'
import { Dock } from '@/app/dock'
import { Finder } from '@/app/finder'
import { Footer } from '@/app/footer'
import { Documents, Menu, Pages } from '@/app/menu'
import { codeOf, helpOf, isHere, PHONE_TABS, ready, tabsOf, warm } from '@/app/routes'
import type { Place } from '@/lib/pages'
import { Live } from '@/app/live'
import { Settings, turnNames } from '@/app/settings'
import { Trail } from '@/app/trail'
import { Fresh } from '@/app/fresh'
import { Unread } from '@/app/unread'
import { Icon, Mark } from '@/components/ui/icon'
import { Lens } from '@/components/ui/lens'
import { Quiet } from '@/components/ui/safe'
import { Drop } from '@/components/ui/strip'
import { Tip } from '@/components/ui/tip'
import { Toast } from '@/components/ui/toast'
import { LANGUAGES, type Lang } from '@/lib/enums.generated'
import { nextLang } from '@/lib/lang'
import { ask } from '@/lib/api'
import { remember, useDismiss } from '@/lib/dom'
import { measured } from '@/lib/measured'
import { standOver } from '@/lib/over'
import { useGlass, type Glass } from '@/lib/glass'
import { shieldRush } from '@/lib/rush'
import { arrive, Link, readyBy, useAsked, useRoute } from '@/lib/router'
import { useKeptScope, useWayTo } from '@/lib/scope'
import { readySprings } from '@/lib/moves'
import { flipTheme } from '@/lib/theme'
import { useVeil } from '@/lib/veil'
import { useWords } from '@/lib/words'

const untilIdle = () =>
  new Promise<void>(done => {
    if ('requestIdleCallback' in window)
      requestIdleCallback(() => {
        done()
      })
    else setTimeout(done, 200)
  })
interface Connected {
  connection?: { saveData?: boolean }
}
/** The reader asked the browser to use little data. */
const isSparing = () => (navigator as Connected).connection?.saveData === true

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

const REST_MS = 1200
/* The pages of the menu are fetched one by one while nothing else goes on, so a press has nothing to wait for. */
function useReadyPages(lang: Lang) {
  const { site } = useWords()
  useEffect(() => {
    readyBy({ whole: () => ready(location, lang), code: () => codeOf(location.pathname) })
    let isHere = true
    const fetchAll = async () => {
      const places = tabsOf(site)
      /* the code of all of them first: with it a page can show its shape however late its data is */
      await Promise.allSettled(places.map(({ href }) => codeOf(href)))
      for (const { href } of places) {
        await untilIdle()
        if (!isHere) return
        await ready({ pathname: href, search: '' }, lang)
      }
    }
    const rest = window.setTimeout(() => {
      if (isSparing()) return
      void fetchAll()
      readySprings()
    }, REST_MS)
    return () => {
      isHere = false
      window.clearTimeout(rest)
    }
  }, [lang, site])
}

/** The line under the window's edge while the next page is on its way. */
function Travel() {
  /* the whole route and not its path: who goes back before the next page came is on the same path as before */
  const route = useRoute()
  useLayoutEffect(arrive, [route])
  return <div className="travel" aria-hidden="true" />
}

type Wears = { glass: Glass | null }

function Tab({ href, icon, glass, short = false }: Place & Wears & { short?: boolean }) {
  const { translate, has } = useWords()
  const path = useAsked()
  const wayTo = useWayTo()
  const isOn = isHere(href, path)
  return (
    <Link href={wayTo(href)} aria-current={isOn ? 'page' : undefined} data-glass-option="" data-testid={`nav-${icon}`}>
      <Drop glass={glass} isOn={isOn} />
      <Icon name={icon} />
      <span>{translate(short && has(`nav.${icon}.short`) ? `nav.${icon}.short` : `nav.${icon}`)}</span>
    </Link>
  )
}

/** The pages that explain the site, under one word. */
function Help({ glass }: Wears) {
  const { translate, site } = useWords()
  const path = useAsked()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const places = helpOf(site)
  const isOn = places.some(place => isHere(place.href, path)) || path.startsWith('/docs')
  return (
    <div className="nav-help" ref={box}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-current={isOn ? 'page' : undefined}
        data-glass-option=""
        data-testid="nav-help"
        onClick={() => {
          setOpen(!open)
        }}
      >
        <Drop glass={glass} isOn={isOn} />
        <Icon name="help" />
        <span>{translate('nav.help')}</span>
        <Icon name="chevron" className="caret" />
      </button>
      {open && (
        <div ref={standOver} className="menu-box">
          <div className="menu-pages">
            <Pages places={places} from="help" onGo={close} />
          </div>
          <Documents from="help" onGo={close} />
        </div>
      )}
    </div>
  )
}

function Nav() {
  const { translate, site } = useWords()
  const path = useAsked()
  const track = useRef<HTMLElement>(null)
  const glass = useGlass(track, true)
  return (
    <nav className="nav" aria-label={translate('nav.label')} ref={track} data-glass-host={glass ? '' : undefined}>
      {glass && <glass.Lens value={path} orientation="horizontal" />}
      {tabsOf(site).map(place => (
        <Tab key={place.href} {...place} glass={glass} />
      ))}
      <Help glass={glass} />
    </nav>
  )
}

/** A phone's tabs, with the rest of the site behind the last one. */
function TabBar({ open, onMenu }: { open: boolean; onMenu: () => void }) {
  const { translate, site } = useWords()
  const path = useAsked()
  const tabs = tabsOf(site).slice(0, PHONE_TABS)
  const elsewhere = !tabs.some(({ href }) => isHere(href, path))
  const track = useRef<HTMLElement>(null)
  const glass = useGlass(track, true)
  return (
    <nav
      className="tabbar glass"
      {...measured({ tabs: tabs.length + 1 })}
      aria-label={translate('nav.label')}
      ref={track}
      data-glass-host={glass ? '' : undefined}
    >
      <i className="rim" aria-hidden="true" />
      {glass && <glass.Lens value={path} orientation="horizontal" />}
      {tabs.map(place => (
        <Tab key={place.href} {...place} glass={glass} short />
      ))}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-current={elsewhere ? 'page' : undefined}
        data-testid="nav-menu-tab"
        onClick={onMenu}
      >
        <Drop glass={glass} isOn={elsewhere} />
        <Icon name="menu" />
        <span>{translate('menu')}</span>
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
  const { translate } = useWords()
  const from = named ? 'menu' : 'nav'
  return (
    <>
      <button
        type="button"
        className="btn quiet switch"
        lang={other}
        aria-label={LANGUAGES[other].switch}
        data-testid={`${from}-lang`}
        onClick={onLang}
      >
        <Icon name="lang" />
        <span>{LANGUAGES[other].name}</span>
      </button>
      <button
        type="button"
        className={`btn quiet theme switch ${named ? '' : 'square'}`}
        aria-label={translate('theme')}
        data-testid={`${from}-theme`}
        onClick={event => {
          flipTheme(event.currentTarget)
        }}
      >
        <Icon name="sun" />
        <Icon name="moon" />
        {named && <span>{translate('theme')}</span>}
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
  const { translate, lang, setLang } = useWords()
  useVeil(use(ask('lang', lang)))
  const [menu, setMenu] = useState(false)
  const closeMenu = useCallback(() => {
    setMenu(false)
  }, [])
  const openMenu = () => {
    setMenu(true)
  }
  useWarmLinks(lang)
  useReadyPages(lang)
  useKeptScope()
  useEffect(shieldRush, [])
  const other = nextLang(lang)
  const speak = (next: Lang) => {
    remember('gac-lang', next)
    setLang(next)
  }
  const swap = () => {
    speak(other)
  }
  return (
    <>
      <a className="skip" href="#page">
        {translate('skip')}
      </a>
      <header className="top glass">
        <i className="rim" aria-hidden="true" />
        <Link className="brand" href="/" aria-label={translate('app')}>
          <Mark />
          <b>{translate('app')}</b>
        </Link>
        <Nav />
        <div className="tools">
          <Finder
            onAct={(action, from) => {
              if (action === 'lang') swap()
              else if (action === 'names') turnNames(from)
              else flipTheme(from)
            }}
          />
          <Quiet id="live">
            <Live />
          </Quiet>
          <Switches other={other} onLang={swap} />
          <Quiet id="settings">
            <Settings onLang={speak} />
          </Quiet>
          <button
            type="button"
            className="btn quiet menu-open"
            aria-label={translate('menu')}
            aria-haspopup="dialog"
            aria-expanded={menu}
            data-testid="nav-menu"
            onClick={openMenu}
          >
            <Icon name="menu" />
            <span>{translate('menu')}</span>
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
      <TabBar open={menu} onMenu={openMenu} />
      <Travel />
      {EXTRAS.map(([id, Extra]) => (
        <Quiet key={id} id={id}>
          <Extra />
        </Quiet>
      ))}
    </>
  )
}
