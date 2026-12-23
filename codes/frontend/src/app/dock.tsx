// The bar that floats at the foot of the window while one reads: the parts of the page or its name, what is going on in the
// checker, the way back to the top and the search. It folds into a round button in the corner, which is all a phone has
// room for, and opens again from there.
import { useCallback, useMemo, useRef, useState, type ComponentProps } from 'react'
import { Choose, Figures } from '@/app/dock-figures'
import { helpOf, isHere, tabsOf } from '@/app/routes'
import { Icon } from '@/components/ui/icon'
import { calm, scrollTo, useDismiss } from '@/lib/dom'
import { fold, useFolded, usePartsOfPage, type PageParts } from '@/lib/dock'
import { openFinder, warmsFinder } from '@/lib/finder'
import { standOver } from '@/lib/over'
import { useRoute } from '@/lib/router'
import { useScrolled } from '@/lib/scrolled'
import { useReached } from '@/lib/width'
import { useWords } from '@/lib/words'

/** how long the wash of what is read takes to fade at its end, in px (styles/dock.css) */
const SOFT_END = 64
/** where the round button is all there is (styles/dock.css) */
const SMALL = matchMedia('(max-width: 620px)')

const toTop = () => {
  window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' })
}

/** The page by the name and the icon the menu gives it. */
function Here() {
  const { translate, site } = useWords()
  const { path } = useRoute()
  const place = [...tabsOf(site), ...helpOf(site)].find(({ href }) => isHere(href, path))
  return (
    <p className="dock-here">
      <Icon name={place?.icon ?? 'file'} />
      <span>{translate(place ? `nav.${place.icon}` : 'foot.docs')}</span>
    </p>
  )
}

function Parts({ parts, onGo }: { parts: PageParts; onGo?: () => void }) {
  const { translate } = useWords()
  const ids = useMemo(() => parts.list.map(([id]) => id), [parts])
  const here = useReached(ids)
  return (
    <nav className="dock-parts" aria-label={translate('onpage')}>
      {parts.list.map(([id, icon, name = translate(`jump.${id}`)]) => (
        <button
          key={id}
          type="button"
          aria-current={id === here ? 'true' : undefined}
          aria-label={name}
          data-tip={name}
          data-testid={`${parts.page}-jump-${id}`}
          onClick={() => {
            scrollTo(id)
            onGo?.()
          }}
        >
          <Icon name={icon} />
          <span>{name}</span>
        </button>
      ))}
    </nav>
  )
}

interface ToolProps extends Pick<ComponentProps<'button'>, 'onClick' | 'onPointerEnter' | 'onFocus'> {
  icon: string
  label: string
  testid: string
  /** its words beside the icon, not only in its callout */
  named?: boolean
}
const Tool = ({ icon, label, testid, named = false, ...does }: ToolProps) => (
  <button
    type="button"
    className={`btn quiet ${named ? '' : 'square'}`}
    aria-label={label}
    data-tip={named ? undefined : label}
    data-testid={testid}
    {...does}
  >
    <Icon name={icon} />
    {named && <span>{label}</span>}
  </button>
)

/** The round button in the corner and the pane that opens from it. */
function Pocket({ parts, live, folded }: { parts: PageParts; live: boolean; folded: boolean }) {
  const { translate } = useWords()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  return (
    <div className="pocket" ref={box} data-live={live || undefined}>
      <button
        type="button"
        className="pocket-mark glass"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={translate(open ? 'close' : 'dock.open')}
        data-testid="dock-pocket"
        onClick={() => {
          setOpen(!open)
        }}
      >
        <i className="rim" aria-hidden="true" />
        <svg className="pocket-ring" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="21.5" pathLength="1" />
        </svg>
        <Icon name={open ? 'close' : 'gauge'} />
      </button>
      {open && (
        <div ref={standOver} className="menu-box pocket-pane" role="dialog" aria-label={translate('dock')}>
          <header>
            <Here />
            <Choose from="pocket" />
          </header>
          <Figures named />
          {parts.list.length > 0 && <Parts parts={parts} onGo={close} />}
          <div className="pocket-tools">
            <Tool
              named
              icon="up"
              label={translate('top')}
              testid="pocket-top"
              onClick={() => {
                close()
                toTop()
              }}
            />
            <Tool
              named
              icon="search"
              label={translate('seek.open')}
              testid="pocket-search"
              {...warmsFinder}
              onClick={() => {
                close()
                openFinder()
              }}
            />
            {folded && (
              <Tool
                named
                icon="unfold"
                label={translate('dock.unfold')}
                testid="pocket-unfold"
                onClick={() => {
                  close()
                  fold(false)
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function Dock() {
  const { translate } = useWords()
  const parts = usePartsOfPage()
  const folded = useFolded()
  const frame = useRef<HTMLDivElement>(null)
  /* The wash slides in and its colours slide back by as much: they stand still, and nothing is painted while one reads. */
  const read = useCallback(
    (share: number) => {
      const wash = frame.current?.querySelector<HTMLElement>('.dock-read i')
      const colours = wash?.querySelector('b')
      if (wash) wash.style.translate = `${(share - 1) * 100}%`
      if (colours) colours.style.translate = `calc(${1 - share} * (100% + ${SOFT_END}px))`
      if (!folded && !SMALL.matches) return
      const ring = frame.current?.querySelector<SVGElement>('.pocket-ring')
      if (ring) ring.style.strokeDashoffset = String(1 - share)
    },
    [folded],
  )
  const live = useScrolled(read) || parts.list.length > 0
  return (
    <div ref={frame} className="docks">
      <div className="dock glass" role="group" aria-label={translate('dock')} data-live={live || undefined}>
        <i className="rim" aria-hidden="true" />
        <span className="dock-read" aria-hidden="true">
          <i>
            <b />
          </i>
        </span>
        {parts.list.length > 0 ? <Parts parts={parts} /> : <Here />}
        {live && <Figures />}
        <div className="dock-tools">
          <Tool icon="up" label={translate('top')} testid="dock-top" onClick={toTop} />
          <Tool icon="search" label={translate('seek.open')} testid="dock-search" {...warmsFinder} onClick={openFinder} />
          <Choose from="dock" />
          <Tool
            icon="fold"
            label={translate('dock.fold')}
            testid="dock-fold"
            onClick={() => {
              fold(true)
            }}
          />
        </div>
      </div>
      <Pocket parts={parts} live={live} folded={folded} />
    </div>
  )
}
