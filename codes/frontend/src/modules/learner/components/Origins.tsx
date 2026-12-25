// The lines the check named, by the commit that last wrote them: where to start mending.
import '@/styles/origins.css'
import { useState } from 'react'
import { Panel } from '@/components/charts/panel'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { DeepLook, NamedPlace, Origin, Origins as Found } from '@/lib/host'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Ago, useAsked, type TabProps } from '@/modules/learner/components/kit'

/** So many commits are shown at first. */
const FEW = 5

interface RowProps extends Pick<TabProps, 'href'> {
  origin: Origin
  /** the places of the first commit, which has the most */
  most: number
  first: boolean
}

function byRule(places: readonly NamedPlace[]): [rule: string, places: NamedPlace[]][] {
  const rules = new Map<string, NamedPlace[]>()
  for (const place of places) rules.set(place.rule, [...(rules.get(place.rule) ?? []), place])
  return [...rules]
}

function Row({ origin, most, first, href }: RowProps) {
  const { translate } = useWords()
  const { sha, title, at, name, places } = origin
  return (
    <details open={first}>
      <summary data-testid="origin">
        <Icon name="commit" />
        <span className="origin-says">
          <b data-tells="commit">{title}</b>
          <small>
            <span data-tells="person">{name}</span> <Ago time={at} />
          </small>
        </span>
        <span className="origin-bar" aria-hidden="true">
          <i {...measured({ v: places.length / most })} />
        </span>
        <em>{translate('origins.n', { n: places.length })}</em>
        <Icon name="chevron" className="caret" />
      </summary>
      <div className="origin-open">
        <ul>
          {byRule(places).map(([rule, found]) => (
            <li key={rule}>
              <b lang="en">{rule}</b>
              <p>
                {found.map(({ path, line, past }) => (
                  <Link key={`${path}:${line}`} href={href({ tab: 'code', path, line: String(line), ref: past ? sha : '' })}>
                    <code>
                      {path}:{line}
                    </code>
                    {past && <small>{translate('origins.past')}</small>}
                  </Link>
                ))}
              </p>
            </li>
          ))}
        </ul>
        <Link className="btn plain" href={href({ tab: 'commits', commit: sha })} data-testid="origin-commit">
          <Icon name="commit" />
          <span>{translate('origins.open')}</span>
        </Link>
      </div>
    </details>
  )
}

function List({ found, href }: Pick<TabProps, 'href'> & { found: Found }) {
  const { translate } = useWords()
  const [all, setAll] = useState(false)
  const { commits, named, lost } = found
  const most = commits[0]?.places.length ?? 1
  return (
    <Panel id="origins" icon="commit" title={translate('origins.title')} note={translate('origins.text', { n: named })} wide>
      <ol className="origins">
        {(all ? commits : commits.slice(0, FEW)).map((origin, place) => (
          <li key={origin.sha}>
            <Row origin={origin} most={most} first={place === 0} href={href} />
          </li>
        ))}
      </ol>
      {!all && commits.length > FEW && (
        <Button
          look="quiet"
          icon="down"
          data-testid="origins-all"
          onClick={() => {
            setAll(true)
          }}
        >
          {translate('origins.all', { n: commits.length })}
        </Button>
      )}
      {lost > 0 && <p className="note">{translate('origins.lost', { n: lost })}</p>}
    </Panel>
  )
}

/** Nothing when the check named no line, or while the server has no copy of the repo. */
export default function Origins({ learner, deep, href }: Pick<TabProps, 'learner' | 'href'> & { deep: DeepLook }) {
  const { data } = useAsked(`origins:${learner.id}`, deep.origins)
  return data?.commits.length ? <List found={data} href={href} /> : null
}
