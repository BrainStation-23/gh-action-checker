// The bar that ends every page, of the same glass as the one that begins it. A wide window keeps it at its foot and lets it
// slide away while one reads (lib/scrolled.ts).
import { Button } from '@/components/ui/button'
import { Icon, Mark } from '@/components/ui/icon'
import { useMinute } from '@/lib/clock'
import { FINDER_KEYS, openFinder, warmsFinder } from '@/lib/finder'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

function Checked() {
  const { t, ago, site } = useWords()
  useMinute()
  if (!site.updated) return null
  return (
    <span className="foot-checked">
      <Icon name="timer" />
      {t('foot.checked', { ago: ago(site.updated) })}
    </span>
  )
}

export function Footer() {
  const { t, site } = useWords()
  return (
    <footer className="foot glass">
      <i className="rim" aria-hidden="true" />
      <p data-tip={t('foot.what')}>
        <Mark />
        <b>{t('app')}</b>
        <Checked />
      </p>
      <nav aria-label={t('foot.docs')}>
        {site.footer.map(key => (
          <Link key={key} href={`/docs/${key}`} data-testid={`foot-${key}`}>
            <Icon name="file" />
            {t(`doc.${key}`)}
          </Link>
        ))}
        {site.api && (
          <Link href="/endpoints" data-testid="foot-api">
            <Icon name="api" />
            {t('nav.api')}
          </Link>
        )}
      </nav>
      <Button
        look="quiet"
        icon="search"
        className="foot-find"
        aria-label={t('seek.open')}
        data-testid="foot-search"
        {...warmsFinder}
        onClick={openFinder}
      >
        <kbd>{FINDER_KEYS}</kbd>
      </Button>
    </footer>
  )
}
