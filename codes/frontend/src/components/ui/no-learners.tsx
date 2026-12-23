// Nobody has been checked yet, or no module has a paper: says so, and where to go meanwhile.
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

const NEXT = [
  ['/guide', 'sign'],
  ['/how', 'route'],
] as const
const ELSEWHERE = [
  ['/', 'home'],
  ['/how', 'route'],
] as const

export function NoLearners({ icon, title = 'empty.module' }: { icon: string; title?: 'empty.module' | 'empty.guide' }) {
  const { t } = useWords()
  const places = title === 'empty.guide' ? ELSEWHERE : NEXT
  return (
    <Empty icon={icon} title={t(title)}>
      {title === 'empty.module' && <p>{t('empty.module.text')}</p>}
      <nav className="places" aria-label={t(title)}>
        {places.map(([href, sign]) => (
          <Link key={href} className="btn plain" href={href} data-testid={`empty-${sign}`}>
            <Icon name={sign} />
            <span>{t(`nav.${sign}`)}</span>
          </Link>
        ))}
      </nav>
    </Empty>
  )
}
