// What a code scanner found, rule by rule: how bad it is, how often, and the first lines to look at.
import { useState } from 'react'
import { Icon } from '@/components/ui/icon'
import type { FoundRule } from '@/lib/dto'
import type { FindingLevel } from '@/lib/enums.generated'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

const ICON: Readonly<Record<FindingLevel, string>> = { error: 's-fail', warning: 's-missing', note: 'info' }
const FEW = 5

function Place({ at, codeLink }: { at: string; codeLink: (path: string, line?: string) => string }) {
  const found = /^(.+):(\d+)$/.exec(at)
  const path = found?.[1] ?? at
  return (
    <Link href={codeLink(path, found?.[2])}>
      <code>{at}</code>
    </Link>
  )
}

interface Props {
  rules: readonly FoundRule[]
  codeLink: (path: string, line?: string) => string
}
export function FoundRules({ rules, codeLink }: Props) {
  const { t, digits } = useWords()
  const [all, setAll] = useState(false)
  return (
    <div className="found" data-testid="learner-found-rules">
      <ul>
        {(all ? rules : rules.slice(0, FEW)).map(rule => (
          <li key={`${rule.rule}${rule.level}`} data-level={rule.level}>
            <Icon name={ICON[rule.level]} />
            <div>
              <b>{rule.name}</b>
              <small>
                {t(`found.${rule.level}`)}, {t('found.times', { n: rule.count })}
              </small>
              {rule.places.length > 0 && (
                <p className="found-places">
                  {rule.places.map(place => (
                    <Place key={place} at={place} codeLink={codeLink} />
                  ))}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!all && rules.length > FEW && (
        <button
          type="button"
          className="found-more"
          data-testid="learner-found-more"
          onClick={() => {
            setAll(true)
          }}
        >
          {t('more', { count: digits(rules.length - FEW) })}
        </button>
      )}
    </div>
  )
}
