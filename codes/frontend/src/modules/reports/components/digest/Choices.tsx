// The way into the two drawn reports: each is a sheet with its own picture on it, drawn from the group there is now.
import { use, type CSSProperties, type ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { ask } from '@/lib/api'
import type { Module } from '@/lib/dto'
import type { DigestName } from '@/lib/enums.generated'
import { bandsOf, itemIcon, meanOf, toneOf } from '@/lib/results'
import { moduleOf } from '@/lib/module'
import { Link, useRoute } from '@/lib/router'
import { warm } from '@/lib/warmth'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'
import { at, DIGEST_ICON, digestLink } from '@/modules/reports/lib/digest'
import { lanesOf } from '@/modules/reports/lib/lanes'

/** A face on the small scale, and how many of them it has room for. */
const FACE = 28
const MOST = 24

/** The people of a group over the bands their marks fall in. */
function GroupSheet({ module }: { module: Module }) {
  const [field, width] = useWidth<HTMLDivElement>()
  const bands = [...bandsOf(module)].reverse()
  const people = [...module.learners].sort((one, two) => one.percent - two.percent).slice(0, MOST)
  const lanes = lanesOf(
    people.map(({ percent }) => [(percent / 100) * width, (percent / 100) * width + FACE] as const),
    2,
  )
  return (
    <div className="sheet-scale" ref={field} style={{ '--rows': Math.max(1, ...lanes) }}>
      {bands.map((band, place) => (
        <i
          key={band.title}
          className={toneOf(band.tone)}
          style={{ left: at(band.min / 100), width: at(((bands[place + 1]?.min ?? 100) - band.min) / 100) }}
        />
      ))}
      {width > 0 &&
        people.map((one, place) => (
          <span key={one.id} style={{ left: at(one.percent / 100), '--row': lanes[place] ?? 0, '--i': place }}>
            <Avatar name={one.name} repo={one.repo} size="sm" />
          </span>
        ))}
      <b style={{ left: at(meanOf([...module.learners]) / 100) }} />
    </div>
  )
}

/** What each item is worth, as the stairs one person climbs to 100. */
function StudentSheet({ module }: { module: Module }) {
  const { site } = useWords()
  const { items } = module.scoring
  const all = items.reduce((sum, item) => sum + item.marks, 0) || 1
  const from = items.map((_, place) => items.slice(0, place).reduce((sum, item) => sum + item.marks, 0) / all)
  return (
    <ol className="sheet-stairs">
      {items.map((item, place) => (
        <li key={item.key} style={{ '--b': warm(from[place] ?? 0), '--i': place }}>
          <i style={{ left: at(from[place]), width: at(item.marks / all) }}>
            <Icon name={itemIcon(site, item.key)} />
          </i>
        </li>
      ))}
    </ol>
  )
}

function Choice({ name, hue, children }: { name: DigestName; hue: string; children: ReactNode }) {
  const { t } = useWords()
  const style: CSSProperties = { '--light': hue }
  return (
    <Link className="stage digest-choice" href={digestLink(name)} style={style} data-testid={`reports-${name}`}>
      <div className="choice-says">
        <span className="hue" style={{ '--b': hue }}>
          <Icon name={DIGEST_ICON[name]} />
        </span>
        <h2>{t(`dig.${name}`)}</h2>
        <p>{t(`dig.${name}.text`)}</p>
      </div>
      <div className="choice-sheet" aria-hidden="true">
        {children}
      </div>
    </Link>
  )
}

export function Choices() {
  const { t, lang } = useWords()
  const module = moduleOf(use(ask('results', lang)).modules, useRoute().query)
  if (!module?.learners.length) return null
  return (
    <nav className="digest-choices" aria-label={t('dig.kind')}>
      <Choice name="group" hue="var(--tile-sky)">
        <GroupSheet module={module} />
      </Choice>
      <Choice name="student" hue="var(--tile-peach)">
        <StudentSheet module={module} />
      </Choice>
    </nav>
  )
}
