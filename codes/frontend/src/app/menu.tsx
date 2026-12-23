// The whole site on one sheet of glass: every page with what it is for, in groups, the documents, and the switches.
import { useEffect, useRef, type ReactNode } from 'react'
import { helpOf, isHere, tabsOf, type Place } from '@/app/routes'
import { Icon } from '@/components/ui/icon'
import { pageHue } from '@/lib/pages'
import { Link, useRoute } from '@/lib/router'
import { useWayTo } from '@/lib/scope'
import { useWords } from '@/lib/words'

interface PagesProps {
  places: readonly Place[]
  /** where the list is, for the names of its links */
  from: string
  onGo: () => void
}
/** Pages one under another, each with what is in it. */
export function Pages({ places, from, onGo }: PagesProps) {
  const { t } = useWords()
  const { path } = useRoute()
  const wayTo = useWayTo()
  return places.map(({ href, icon }) => (
    <Link
      key={href}
      href={wayTo(href)}
      aria-current={isHere(href, path) ? 'page' : undefined}
      data-testid={`${from}-${icon}`}
      onClick={onGo}
    >
      <span className="hue" style={{ '--b': pageHue(icon) }}>
        <Icon name={icon} />
      </span>
      <b>{t(`nav.${icon}`)}</b>
      <small>{t(`seek.page.${icon}`)}</small>
    </Link>
  ))
}

export function Menu({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const { t, site } = useWords()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!open) node?.close()
    else if (!node?.open) node?.showModal()
  }, [open])
  return (
    <dialog
      ref={dialog}
      className="menu-sheet glass"
      aria-label={t('menu')}
      data-testid="menu-sheet"
      onClose={onClose}
      onPointerDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <i className="rim" aria-hidden="true" />
      <div className="menu-in">
        <p className="menu-head">
          {t('app')}
          <button type="button" className="btn quiet square" aria-label={t('close')} data-testid="menu-close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </p>
        <nav className="menu-pages" aria-label={t('nav.work')}>
          <h2>
            <Icon name="board" />
            {t('nav.work')}
          </h2>
          <Pages places={tabsOf(site)} from="menu" onGo={onClose} />
        </nav>
        <nav className="menu-pages" aria-label={t('nav.help')}>
          <h2>
            <Icon name="help" />
            {t('nav.help')}
          </h2>
          <Pages places={helpOf(site)} from="menu" onGo={onClose} />
        </nav>
        <nav className="menu-docs" aria-label={t('foot.docs')}>
          <h2>
            <Icon name="book" />
            {t('foot.docs')}
          </h2>
          {site.footer.map(key => (
            <Link key={key} href={`/docs/${key}`} data-testid={`menu-doc-${key}`} onClick={onClose}>
              <Icon name="file" />
              {t(`doc.${key}`)}
            </Link>
          ))}
        </nav>
        <div className="menu-does">{children}</div>
      </div>
    </dialog>
  )
}
