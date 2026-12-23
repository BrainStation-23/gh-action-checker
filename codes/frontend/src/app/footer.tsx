// The bar that ends every page, of the same glass as the one that begins it. A wide window keeps it at its foot and lets it
// slide away while one reads (lib/scrolled.ts).
import { Button } from '@/components/ui/button'
import { Icon, Mark } from '@/components/ui/icon'
import { Strip } from '@/components/ui/strip'
import { useMinute } from '@/lib/clock'
import { FINDER_KEYS, openFinder, warmsFinder } from '@/lib/finder'
import { useAsked } from '@/lib/router'
import { useWords } from '@/lib/words'

function Checked() {
  const { translate, ago, site } = useWords()
  useMinute()
  if (!site.updated) return null
  return (
    <span className="foot-checked">
      <Icon name="timer" />
      {translate('foot.checked', { ago: ago(site.updated) })}
    </span>
  )
}

export function Footer() {
  const { translate, site } = useWords()
  const path = useAsked()
  const stops = site.footer.map(key => ({
    key: `/docs/${key}`,
    href: `/docs/${key}`,
    icon: 'file',
    text: translate(`doc.${key}`),
    testid: `foot-${key}`,
  }))
  if (site.api) stops.push({ key: '/endpoints', href: '/endpoints', icon: 'api', text: translate('nav.api'), testid: 'foot-api' })
  return (
    <footer className="foot glass">
      <i className="rim" aria-hidden="true" />
      <p data-tip={translate('foot.what')}>
        <Mark />
        <b>{translate('app')}</b>
        <Checked />
      </p>
      <Strip className="foot-goes" label={translate('foot.docs')} stops={stops} here={path} follows />
      <Button
        look="quiet"
        icon="search"
        className="foot-find"
        aria-label={translate('seek.open')}
        data-testid="foot-search"
        {...warmsFinder}
        onClick={openFinder}
      >
        <kbd>{FINDER_KEYS}</kbd>
      </Button>
    </footer>
  )
}
