// The whole site on one sheet of glass: every page with what it is for, in groups, the documents, and the switches.
import { useEffect, useRef, type ReactNode } from 'react'
import { helpOf, isHere, tabsOf } from '@/app/routes'
import { Icon } from '@/components/ui/icon'
import { pageHue, type Place } from '@/lib/pages'
import { Link, useRoute } from '@/lib/router'
import { useWayTo } from '@/lib/scope'
import { documentIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'

interface PagesProps {
  places: readonly Place[]
  /** where the list is, for the names of its links */
  from: string
  onGo: () => void
}
/** Pages one under another, each with what is in it. */
export function Pages({ places, from, onGo }: PagesProps) {
  const { translate } = useWords()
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
      <span className={`hue ${pageHue(icon)}`}>
        <Icon name={icon} />
      </span>
      <b>{translate(`nav.${icon}`)}</b>
      <small>{translate(`seek.page.${icon}`)}</small>
    </Link>
  ))
}

/** The documents the site is described in. */
export function Documents({ from, onGo }: Omit<PagesProps, 'places'>) {
  const { translate, site } = useWords()
  const { path } = useRoute()
  return (
    <nav className="menu-docs" aria-label={translate('foot.docs')}>
      <h2>
        <Icon name="book" />
        {translate('foot.docs')}
      </h2>
      {site.footer.map(key => (
        <Link
          key={key}
          href={`/docs/${key}`}
          aria-current={path === `/docs/${key}` ? 'page' : undefined}
          data-testid={`${from}-doc-${key}`}
          onClick={onGo}
        >
          <Icon name={documentIcon(key)} />
          {translate(`doc.${key}`)}
        </Link>
      ))}
    </nav>
  )
}

export function Menu({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const { translate, site } = useWords()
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
      aria-label={translate('menu')}
      data-testid="menu-sheet"
      onClose={onClose}
      onPointerDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <i className="rim" aria-hidden="true" />
      <div className="menu-in">
        <p className="menu-head">
          {translate('app')}
          <button type="button" className="btn quiet square" aria-label={translate('close')} data-testid="menu-close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </p>
        <nav className="menu-pages" aria-label={translate('nav.work')}>
          <h2>
            <Icon name="board" />
            {translate('nav.work')}
          </h2>
          <Pages places={tabsOf(site)} from="menu" onGo={onClose} />
        </nav>
        <nav className="menu-pages" aria-label={translate('nav.help')}>
          <h2>
            <Icon name="more" />
            {translate('nav.help')}
          </h2>
          <Pages places={helpOf(site)} from="menu" onGo={onClose} />
        </nav>
        <Documents from="menu" onGo={onClose} />
        <div className="menu-does">{children}</div>
      </div>
    </dialog>
  )
}
