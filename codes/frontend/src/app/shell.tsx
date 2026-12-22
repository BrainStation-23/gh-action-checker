import { NAV } from '@/app/routes'
import { useEffect, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'
import { calm } from '@/lib/dom'
import { Icon } from '@/components/ui/icon'
import { Sync } from '@/app/sync'
import { Tip } from '@/components/ui/tip'
import { Toast } from '@/components/ui/toast'

const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode: this page only */
  }
}

function flipTheme() {
  const root = document.documentElement
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  const set = () => {
    root.dataset.theme = next
  }
  remember('gac-theme', next)
  if (calm() || !('startViewTransition' in document)) set()
  else document.startViewTransition(set)
}

/* "/" goes to the page's search field, as on GitHub. */
function useSlash() {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== '/' || (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable]')))
        return
      const field = document.querySelector<HTMLInputElement>('[data-find]')
      if (!field) return
      event.preventDefault()
      field.focus()
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
    }
  }, [])
}

function Nav({ className }: { className: string }) {
  const { t, site } = useWords()
  const { path } = useRoute()
  const tabs = NAV.filter(({ href }) => site.activity || href !== '/activity')
  const here = (href: string) => (href === '/' ? path === '/' || path.startsWith('/learner') : path.startsWith(href))
  return (
    <nav className={className} style={{ '--tabs': tabs.length }} aria-label={t('nav.label')}>
      {tabs.map(({ href, icon }) => (
        <Link key={href} href={href} aria-current={here(href) ? 'page' : undefined} data-testid={`nav-${icon}`}>
          <Icon name={icon} />
          <span>{t(`nav.${icon}`)}</span>
        </Link>
      ))}
    </nav>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang, when, site } = useWords()
  useSlash()
  const other = lang === 'en' ? 'bn' : 'en'
  const swap = () => {
    remember('gac-lang', other)
    const change = () => {
      setLang(other)
    }
    if (calm()) change()
    else flushSync(change)
  }
  return (
    <>
      <a className="skip" href="#page">
        {t('skip')}
      </a>
      <header className="top glass">
        <Link className="brand" href="/" aria-label={t('app')}>
          <img src="/icon.svg" alt="" width="26" height="26" />
          <b>{t('app')}</b>
        </Link>
        <p className="updated">
          {t('updated', { when: when(site.updated) })}
          {site.run.startsWith('https://') && (
            <Link href={site.run} aria-label={t('run.open')}>
              {t('run')}
              <Icon name="out" />
            </Link>
          )}
        </p>
        <Nav className="nav" />
        <div className="tools">
          <Sync />
          <button type="button" className="btn quiet" lang={other} aria-label={t('lang.switch')} data-testid="nav-lang" onClick={swap}>
            <Icon name="lang" />
            <span>{t('lang.other')}</span>
          </button>
          <button type="button" className="btn quiet square theme" aria-label={t('theme')} data-testid="nav-theme" onClick={flipTheme}>
            <Icon name="sun" />
            <Icon name="moon" />
          </button>
        </div>
      </header>
      {children}
      <footer className="foot">
        <p>
          <b>{t('app')}</b>
          {t('foot.what')}
        </p>
        <nav aria-label={t('foot.docs')}>
          {site.footer.map(key => (
            <Link key={key} href={`/docs/${key}`}>
              <Icon name="file" />
              {t(`doc.${key}`)}
            </Link>
          ))}
        </nav>
      </footer>
      <Nav className="tabbar glass" />
      <Toast />
      <Tip />
    </>
  )
}
