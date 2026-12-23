// Says that a newer build of the pages is there. A page nobody looks at takes it by itself.
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { useOld } from '@/lib/build'
import { useWords } from '@/lib/words'

const reload = () => {
  location.reload()
}

export function Fresh() {
  const { t } = useWords()
  const old = useOld()
  useEffect(() => {
    if (!old) return
    if (document.hidden) reload()
    document.addEventListener('visibilitychange', reload)
    return () => {
      document.removeEventListener('visibilitychange', reload)
    }
  }, [old])
  if (!old) return null
  return (
    <div className="fresh glass" role="status">
      <i className="rim" aria-hidden="true" />
      <p>{t('fresh')}</p>
      <Button look="solid" icon="sync" data-testid="fresh-reload" onClick={reload}>
        {t('fresh.do')}
      </Button>
    </div>
  )
}
