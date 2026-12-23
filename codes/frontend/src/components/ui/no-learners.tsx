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
  const { translate } = useWords()
  const places = title === 'empty.guide' ? ELSEWHERE : NEXT
  return (
    <Empty icon={icon} title={translate(title)}>
      {title === 'empty.module' && <p>{translate('empty.module.text')}</p>}
      <nav className="places" aria-label={translate(title)}>
        {places.map(([href, sign]) => (
          <Link key={href} className="btn plain" href={href} data-testid={`empty-${sign}`}>
            <Icon name={sign} />
            <span>{translate(`nav.${sign}`)}</span>
          </Link>
        ))}
      </nav>
    </Empty>
  )
}
